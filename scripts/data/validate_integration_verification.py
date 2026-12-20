"""Independently reconcile supplemental field delivery against shipped source shards."""
import json
from pathlib import Path
from collections import Counter, defaultdict

def read(path):
    return json.loads(path.read_text())

def leaves(value, path=""):
    if value is None or value=="":
        return
    if isinstance(value, list):
        for v in value:
            yield from leaves(v,path+"[]")
    elif isinstance(value,dict):
        for k,v in value.items():
            yield from leaves(v,path+"."+k if path else k)
    elif isinstance(value,(str,int,float,bool)):
        yield path

def empty():
    return {"profiles":0,"rows":Counter(),"mapped":0,"unmapped":0,"reviewPaths":Counter()}

def add(target,row):
    target["profiles"]+=1
    target["rows"].update(row["rows"])
    target["mapped"]+=row["mapped"]
    target["unmapped"]+=row["unmapped"]
    target["reviewPaths"].update(row["reviewPaths"])

def route(ref):
    return ref["source"]+"/"+ref["id"]

def native_key(ref):
    identifier=ref["id"]
    if ref["source"]=="registry":
        if identifier.startswith("usfa:"):return "FDID:"+identifier[5:]
        if identifier.startswith("nppes:"):return "NPI:"+identifier[6:]
    if ref["source"]=="neris":return "NERIS:"+identifier
    if ref["source"]=="state-ems":
        return "STATE-EMS:"+ref["state"]+":"+("license" if ref["state"] in ("FL","MA") else "agency-code")+":"+identifier
    return identifier

def verify_historical_delivery(ledger, provider_routes, measure_sites):
    """Reconcile both delivery paths at original source-row grain, without
    treating identity-only records as operational station details."""
    seen=set()
    measured=set()
    identity_only=0
    for row in ledger:
        source_id=row["id"]
        assert source_id not in seen,source_id
        seen.add(source_id)
        identity=row.get("stationIdentity")
        if row["status"] not in ("linked","geography_unresolved"):
            assert identity is None and source_id not in measure_sites,source_id
            continue
        state=row["sourceState"]
        assert source_id.startswith(state+"/") and source_id.split("/",1)[1].isdigit(),source_id
        assert identity and identity["basis"] and row.get("stationObservation"),source_id
        key=provider_routes[(state,identity["providerKey"])]
        assert row["routes"]==[{"state":state,"route":key}],source_id
        if identity["scope"]=="historical-site-identity-only":
            assert row["reason"].split(" · ")[0]=="no_historical_measure",source_id
            assert source_id not in measure_sites,source_id
            identity_only+=1
        else:
            assert identity["scope"]=="historical-site-measures",source_id
            actual_route,site=measure_sites[source_id]
            assert actual_route==key and site["identityBasis"]==identity["basis"],source_id
            assert site.get("stationId")==identity.get("stationId"),source_id
            assert site["name"]==row["stationObservation"]["name"],source_id
            assert site.get("phone") or site["figures"],source_id
            measured.add(source_id)
    assert measured==set(measure_sites),"Historical measures missing from verified ledger"
    return identity_only

def validate(root,receipt_check=None):
    national=read(root/"integration-verification-national.json")
    contract=read(Path("DATA_DISPLAY_MAPPING.json"))
    allowed={g["id"]:set(g["fields"]) for g in contract["fullStackLineage"]["groups"] if g["root"].startswith("supplemental.")}
    assert set(allowed)==set(contract["integrationVerification"]["sourceFamilies"])
    source=root.parent.parent/"registry"/"nppes-secondary"
    index=read(source/"index.json")
    raw={r["sourceKey"]:r for c in index["chunks"] for r in read(source/c["file"])}
    practice=read(root/"practice-reconciliation-national.json")
    assert len(raw)==len(practice["rows"])==practice["sourceRows"]
    by_route=defaultdict(list)
    for link in practice["rows"]:
        row=raw[link["sourceKey"]]
        assert row["parentNpi"]==link["npi"] and row["address"]["state"]==link["addressState"]
        if link["status"] not in ("linked_operating_identity","linked_billing_identity"):continue
        ref=link["ref"]
        by_route[(ref["state"],route(ref))].append(dict(row,relationship=link["status"],county=link.get("county"),sourceUrl=index["sourceUrl"],**({"countyEvidence":link["sourceCountyEvidence"]} if "sourceCountyEvidence" in link else {})))
    total=empty()
    mapped_paths=Counter()
    visited=set()
    assert len(national["states"])==51
    rates=read(root/"wa-ambulance-rates.json")
    historical_provider_routes={}
    historical_measure_sites={}
    historical_ledger=read(root/"reconciliation-source-historical-stations.json")["records"]
    identities=defaultdict(list)
    for row in historical_ledger:
        identity=row.get('stationIdentity') or {}
        if row['status']!='linked' or identity.get('scope')!='historical-site-identity-only':continue
        assert len(row['routes'])==1
        target=row['routes'][0];o=row['stationObservation'];sid=row['id']
        assert sid.startswith(target['state']+'/') and o['state']==target['state']==row['sourceState']
        assert o['sourceUrl']=='https://services.arcgis.com/XG15cJAlne2vxtgt/ArcGIS/rest/services/Critical_Infrastructure_Map_Service/FeatureServer/12/'+sid.split('/',1)[1]
        record=dict(sourceId=sid,scope=identity['scope'],providerKey=identity['providerKey'],identityBasis=identity['basis'],stationId=identity.get('stationId'),date=o['archiveCollectionDate'],sourceUrl=o['sourceUrl'],name=o['name'],street=o['street'],city=o['city'],state=o['state'],zip=o['zip'],reportedFdid=o['reportedFdid'],contactDateAsReported=o['contactDateAsReported'],contactDateReported=o['contactDateAsReported'] is not None,measurements=o['measurements'],missingMeasurements=sorted(k for k,v in o['measurements'].items() if v is None),sourceCounty=row.get('sourceCounty'),sourceCountyReported=row.get('sourceCountyReported'),sourceCountyBasis=row.get('sourceCountyBasis'))
        identities[(target['state'],target['route'])].append(record)
    for state,summary in national["states"].items():
        shard=read(root/("integration-verification-"+state+".json"))
        directory=read(root/(state+".json"))
        links=read(root/("clinical-linkage-"+state+".json"))
        official=read(root/("official-eligibility-"+state+".json"))
        stations=read(root/("stations-"+state+".json"))
        assert set(shard["providers"])==set(links)=={route(r["ref"]) for r in directory}
        state_total=empty()
        counties=defaultdict(empty)
        for provider in directory:
            ref=provider["ref"]
            key=route(ref)
            eligible=official["byProfile"].get(key,{})
            values={
                "official-enrollments":[dict(r,extractDate=official["enrollmentExtractDate"],sourceUrl=official["enrollmentSourceUrl"]) for r in eligible.get("enrollments",[])],
                "official-credentials":[dict(r,observedOn=official["credentialObservedOn"]) for r in eligible.get("credentials",[])],
                "wa-rate-owner":[dict(r,observedOn=rates["observedOn"],sourceUrl=rates["sourceUrl"]) for r in rates["byProfile"].get(key,[])] if state=="WA" else [],
                "wa-contractor":[dict(r,observedOn=rates["observedOn"],sourceUrl=rates["sourceUrl"]) for r in rates["byContractorProfile"].get(key,[])] if state=="WA" else [],
                "historical-station-details":[dict(r,sourceUrl="https://services.arcgis.com/XG15cJAlne2vxtgt/ArcGIS/rest/services/Critical_Infrastructure_Map_Service/FeatureServer/12") for r in stations.get(native_key(ref),[])],
                "historical-station-identity-only":identities.get((state,key),[]),
                "secondary-practice-details":by_route.get((state,key),[]),
            }
            native=(state,native_key(ref))
            assert native not in historical_provider_routes,native
            historical_provider_routes[native]=key
            for site in values["historical-station-details"]:
                source_id=state+"/"+str(site["sourceId"])
                assert source_id not in historical_measure_sites,source_id
                historical_measure_sites[source_id]=(key,site)
            if receipt_check is not None:receipt_check(state,key,values,allowed)
            visited.add((state,key))
            expected={"rows":{k:len(v) for k,v in values.items() if v},"mapped":0,"unmapped":0,"reviewPaths":Counter()}
            for group,rows in values.items():
                for row in rows:
                    for path in leaves(row):
                        if path in allowed[group]:
                            expected["mapped"]+=1
                            mapped_paths[group+":"+path]+=1
                        else:
                            expected["unmapped"]+=1
                            expected["reviewPaths"][group+":"+path]+=1
            assert shard["providers"][key]==expected,(state,key,shard["providers"][key],expected)
            add(state_total,expected)
            for county in set(links[key]["counties"]):add(counties[county],expected)
        assert state_total==summary==shard["summary"],state
        assert dict(counties)==shard["counties"],state
        total["profiles"]+=state_total["profiles"]
        for k in ("mapped","unmapped"):total[k]+=state_total[k]
        for k in ("rows","reviewPaths"):total[k].update(state_total[k])
    assert set(by_route)<=visited
    assert total==national["national"]
    reconciliation=read(root/"reconciliation-national.json")["national"]
    owner_rows={(route,row["sourceRow"]):row for route,rows in rates["byProfile"].items() for row in rows}
    contractor_rows={(route,item["row"]["sourceRow"]) for route,rows in rates["byContractorProfile"].items() for item in rows}
    contractor_ledger=read(root/"reconciliation-source-wa-contractors.json")["records"]
    audit={str(row["sourceRow"]):row for row in read(root/"wa-ambulance-rate-reconciliation.json")["contractorAudit"]}
    same_profile=0
    for row in contractor_ledger:
        if row["reason"]!="same_rate_setting_profile":continue
        entry=audit[row["id"]]
        assert entry["disposition"]==row["reason"] and len(entry["candidates"])==1
        key=entry["candidates"][0]
        assert entry["rateSettingProfile"]==key and row["status"]=="linked" and row["routes"]==[{"state":"WA","route":key}]
        source_key=(key,int(row["id"]))
        assert owner_rows[source_key]["rate_type"]=="contract1" and owner_rows[source_key]["contracted_ambulance_provider"]==entry["npi"]
        assert source_key not in contractor_rows
        same_profile+=1
    assert same_profile==sum(row["disposition"]=="same_rate_setting_profile" for row in audit.values())
    historical_identity_only=verify_historical_delivery(historical_ledger,historical_provider_routes,historical_measure_sites)
    assert len(historical_measure_sites)==total["rows"]["historical-station-details"]
    assert set(identities)<=visited
    assert total["rows"].get("historical-station-identity-only",0)==historical_identity_only
    for group,dataset in {"official-enrollments":"official-enrollment","official-credentials":"official-credential","wa-rate-owner":"wa-rates","wa-contractor":"wa-contractors","historical-station-details":"historical-stations","secondary-practice-details":"nppes-practices"}.items():
        covered=same_profile if group=="wa-contractor" else historical_identity_only if group=="historical-station-details" else 0
        assert total["rows"][group]+covered==reconciliation[dataset]["linked"]+reconciliation[dataset]["geography_unresolved"],group
    assert sum(mapped_paths.values())==total['mapped']
    assert national["mappedPaths"]==dict(mapped_paths), "Supplemental field counts differ from independent reconstruction"
    return dict(total,mappedPaths=dict(mapped_paths),sameProfileContractorRolesDeliveredInOwnerRows=same_profile,historicalIdentityOnlyRowsDeliveredInSourceLedger=historical_identity_only,historicalIdentityOnlyRowsDeliveredInSharedContext=historical_identity_only)

if __name__=="__main__":
    root=Path("artifacts/ems-territory-intelligence/dist/public/data/providers")
    report=validate(root)
    out=Path("generated-artifacts/provider-intelligence/integration-verification.json")
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(report,indent=2)+"\n")
    print("Independent supplemental integration verification "+json.dumps(report))
