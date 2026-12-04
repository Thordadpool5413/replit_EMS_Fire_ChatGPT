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

def validate(root):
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
        by_route[(ref["state"],route(ref))].append(dict(row,relationship=link["status"],county=link.get("county"),sourceUrl=index["sourceUrl"]))
    total=empty()
    mapped_paths=Counter()
    visited=set()
    assert len(national["states"])==51
    rates=read(root/"wa-ambulance-rates.json")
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
                "secondary-practice-details":by_route.get((state,key),[]),
            }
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
    for group,dataset in {"official-enrollments":"official-enrollment","official-credentials":"official-credential","wa-rate-owner":"wa-rates","wa-contractor":"wa-contractors","historical-station-details":"historical-stations","secondary-practice-details":"nppes-practices"}.items():
        assert total["rows"][group]==reconciliation[dataset]["linked"]+reconciliation[dataset]["geography_unresolved"],group
    assert sum(mapped_paths.values())==total['mapped']
    return dict(total,mappedPaths=dict(mapped_paths))

if __name__=="__main__":
    root=Path("artifacts/ems-territory-intelligence/dist/public/data/providers")
    report=validate(root)
    out=Path("generated-artifacts/provider-intelligence/integration-verification.json")
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(report,indent=2)+"\n")
    print("Independent supplemental integration verification "+json.dumps(report))
