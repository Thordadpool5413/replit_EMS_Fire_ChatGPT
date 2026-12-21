"""Validate actual per-profile clinical linkage and geographic rollups against retained evidence."""
import argparse
import json
import gzip
import unicodedata
from collections import Counter
from pathlib import Path

FIELDS=("medicalDirection","directorNpi","physicianAnnual","physicianProcedures","physicianQuality","agencyOutcomes","agencyClinicalProcess")

def read(path):
    return json.loads(path.read_text())

def valid_npi(npi):
    if not isinstance(npi,str) or len(npi)!=10 or not npi.isascii() or not npi.isdigit():
        return False
    digits=[int(v) for v in "80840"+npi]
    total=sum((2*d-9 if 2*d>9 else 2*d) if i%2 else d for i,d in enumerate(digits))
    return total%10==0

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path)
    args=parser.parse_args()
    app=Path("artifacts/ems-territory-intelligence")
    d=app/"dist/public/data/providers"
    first=read(app/"src/data/providerPhysicianCmsSnapshot.json")
    second=read(app/"src/data/providerSupplementalPhysicianCmsSnapshot.json")
    assert first["year"]==second["year"] and first["sources"]==second["sources"]
    cms=first["physicians"].copy()
    for npi,record in second["physicians"].items():
        assert npi not in cms or cms[npi]==record
        cms[npi]=record
    from physician_api_edition import reviewed_physician_api
    api_records=reviewed_physician_api(app/"src/data",first)
    assert not set(api_records)&set(cms)
    cms.update(api_records)
    retained_claims={}
    medicare_identity={}
    def claim_record(npi):
        return retained_claims.setdefault(npi,{"medicareRows":0,"medicaidYears":0})
    for digit in range(10):
        with gzip.open(app/"build/data"/("medicare-2024-"+str(digit)+".json.gz"),"rt") as stream:
            edition=json.load(stream)
        for npi,provider in edition["providers"].items():
            assert npi not in medicare_identity
            medicare_identity[npi]={"name":provider[0],"city":provider[1],"state":provider[2],"groundEmergency2024":provider[3]=="Ambulance Service Provider" and any(r[0] in {"A0427","A0429","A0433"} and (r[3] or 0)>0 for r in provider[4])}
            claim_record(npi)["medicareRows"]=len(provider[4])
    for prefix in range(10,20):
        for npi,years in read(app/"public/data/medicaid"/(str(prefix)+".json")).items():
            claim_record(npi)["medicaidYears"]=len(years)
    claim_routes={}
    census=read(Path("scripts/fixtures/census-2026-county-identities.json"))
    counties={x["GEOID"]:x["USPS"] for x in census["counties"]}
    summary=read(d/"clinical-coverage-national.json")
    # Independently read the existing portfolio asset, not the coverage reducer.
    portfolio=read(d/"equipment-evidence-priority.json")
    equipment_key=lambda p:(p["ref"]["state"],p["ref"]["source"]+"/"+p["ref"]["id"])
    documentary={equipment_key(p):set(p.get("documentReferenceFamilies",[])) for p in portfolio["population"]}
    equipment={equipment_key(p):p["equipment"] for p in portfolio["providers"]}
    assert len(documentary)==len(portfolio["population"])
    assert len(equipment)==len(portfolio["providers"]) and equipment.keys()<=documentary.keys()
    equipment_seen=set()
    api_edition=read(app/"src/data/providerReviewedPhysicianCmsApi.json")
    query_fields=("datasetId","datasetVersion","reportingYear","queryUrl","matchedRows","publicationDate","reportingPeriod")
    receipts=[{"npi":npi,"kind":kind,"observedOn":api_edition["observedOn"],**{k:q[k] for k in query_fields}} for npi,queries in sorted(api_edition["providers"].items()) for kind in ("annual","procedures") for q in [queries[kind]]]
    assert summary["physicianApiQueries"]==receipts
    assert len(receipts)==8 and sum(q["matchedRows"]==0 for q in receipts)==2
    print("Retained physician API query receipts: "+json.dumps({"queries":len(receipts),"noPublishedRows":sum(q["matchedRows"]==0 for q in receipts)}))
    # Compare original roster rows independently of the TypeScript builder.
    roster_root=Path("research/clinical-intelligence")
    audit=read(Path("docs/clinical-intelligence/2026-12-02-second-pass-reconciliation-audit.json"))
    mo=read(roster_root/"mo-medical-direction-2026-12-02.json")
    oh=read(roster_root/"ohiohealth-medical-direction-2026-12-02.json")
    assert audit["observedOn"]==mo["observedOn"]==oh["observedOn"]
    held=[r for r in audit["rows"] if r["secondPassStatus"].startswith("hold")]
    import hashlib
    resolved=summary["resolvedClinicalRoster"]
    published=summary["heldClinicalRoster"]+resolved
    assert len(held)==len(published)==audit["remainingSourceRows"]
    assert len({r["id"] for r in published})==len(published)
    published_by_id={p["id"]:p for p in published}
    reviewed_links=read(app/"src/data/providerReviewedMoRosterLinks.json")["records"]
    reviewed_by_key={(r["rosterScope"],r["credential"],r["person"],r["sourceUrl"]):r for r in reviewed_links}
    assert len(reviewed_by_key)==len(reviewed_links)==len(resolved)
    resolved_ids={r["id"] for r in resolved}
    expected_resolved=set()
    review_roles={}
    import re
    def normalize_county(s):
        return re.sub(r"\s+"," ",s.strip().lower())
    county_index={}
    for c in census["counties"]:
        if c["GEOID"] not in counties:continue
        name=normalize_county(c["NAME"])
        for label in {name,re.sub(r" (county|parish|city|borough|census area|municipality|planning region)$","",name)}:
            county_index.setdefault((c["USPS"],label),set()).add(c["GEOID"])
    held_delivery=Counter()
    for index,r in enumerate(audit["rows"]):
        if not r["secondPassStatus"].startswith("hold"):continue
        native=[audit["observedOn"],index,r["state"],r["source"],r.get("credential"),r["agency"],r["person"]]
        source_id=hashlib.sha256(json.dumps(native,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
        p=published_by_id[source_id]
        expected={"state":r["state"],"agency":r["agency"],"person":r["person"],"sourceUrl":r["source"],"observedOn":audit["observedOn"],"disposition":r["secondPassStatus"]}
        if r["state"]=="MO":
            found=[v for src in mo["sources"] if src["scope"]==r.get("rosterScope") and src["url"]==r["source"] for v in src["rows"] if v["service_name"]==r["agency"] and v["user_full_name"]==r["person"] and v.get("service_license_number",v.get("certification_number"))==r.get("credential")]
            assert len(found)==1,r
            original=found[0]
            expected["role"]=original["service_user_position"]
            if "rosterScope" in r:expected["rosterScope"]=r["rosterScope"]
            if "service_license_number" in original or "certification_number" in original:expected["credential"]=original.get("service_license_number",original.get("certification_number"))
            for dest,src in {"classification":"service_classification","street":"service_street_1","city":"service_city","zip":"service_postal_code","reportedState":"service_state","reportedCounty":"service_county"}.items():
                if src in original:expected[dest]=original[src]
            if original.get("service_state")=="MO" and original.get("service_county"):
                candidates=county_index.get(("MO",normalize_county(original["service_county"])),set())
                if len(candidates)==1:expected["sourceCounty"]=next(iter(candidates))
        else:
            assert r["state"]=="OH"
            found=[v for v in oh["rows"] if all(v.get(k)==r.get(k) for k in ("state","agency","person","source","city","role"))]
            assert len(found)==1,r
            expected.update(role=found[0]["role"],city=found[0]["city"])
        review=reviewed_by_key.get((r.get("rosterScope"),r.get("credential"),r["person"],r["source"]))
        if review:
            assert r["state"]=="MO" and r["rosterScope"]=="ground"
            assert r["candidates"]==[review["registryKey"]]
            assert review["agency"]==r["agency"] and review["sourceObservedOn"]==audit["observedOn"]
            assert review["sourceLocation"]=={"street":original["service_street_1"],"city":original["service_city"],"state":original["service_state"],"zip":original["service_postal_code"],"county":original["service_county"]}
            n=review["nppes"]
            assert valid_npi(n["npi"]) and review["registryKey"]=="NPI:"+n["npi"]
            assert n["status"]=="A" and n["enumerationType"]=="organization" and n["taxonomy"].startswith("3416")
            assert n["practiceState"]=="MO" and n["practiceZip"][:5]==original["service_postal_code"]
            assert n["sourceUrl"]=="https://npiregistry.cms.hhs.gov/provider-view/"+n["npi"]
            def tokens(value,kind):
                words={"DIST":"DISTRICT"} if kind=="org" else {"ST":"SAINT"} if kind=="city" else {"NORTH":"N","SOUTH":"S","EAST":"E","WEST":"W","STREET":"ST","AVENUE":"AVE","ROAD":"RD","DRIVE":"DR","BOULEVARD":"BLVD","PLACE":"PL","FIFTH":"5TH","SAINT":"ST"}
                return [words.get(w,w) for w in re.findall(r"[A-Z0-9]+",value.upper().replace("'","").replace("’",""))]
            assert tokens(review["agency"],"org")==tokens(n["organizationName"],"org")
            assert tokens(original["service_city"],"city")==tokens(n["practiceCity"],"city")
            a,b=tokens(original["service_street_1"],"street"),tokens(n["practiceStreet"],"street")
            suffix={"ST","AVE","RD","DR","BLVD","PL"}
            assert len(a)>=2 and len(b)>=2 and a[0].isdigit() and b[0].isdigit()
            assert a==b or (a[-1] in suffix and b[-1] not in suffix and a[:-1]==b) or (b[-1] in suffix and a[-1] not in suffix and a==b[:-1])
            ref={"state":"MO","source":"registry","id":"nppes:"+n["npi"]}
            role_id="reviewed-mo-roster:ground:"+r["credential"]+":"+n["npi"]
            expected.update(providerRef=ref,roleId=role_id,reviewBasis="reviewed_organization_npi_name_city_zip_street")
            expected_resolved.add(source_id)
            review_roles[role_id]=(ref,r,n)
        assert {k:v for k,v in p.items() if k!="id"}==expected,(r,p,expected)
        held_delivery[r["state"]]+=1
        if p.get("sourceCounty"):held_delivery["sourceCounty"]+=1
    assert expected_resolved==resolved_ids
    assert len(resolved)==9 and len(summary["heldClinicalRoster"])==229
    print("Retained medical roster reconciliation: "+json.dumps({"sourceRows":len(published),"resolved":len(resolved),"held":len(summary["heldClinicalRoster"]),"sourceGeography":dict(held_delivery)}))
    states=summary["states"]
    assert len(states)==51
    clinical_profiles={}
    for item in summary["clinicalProfiles"]:
        ref=item["ref"]
        key=(ref["state"],ref["source"]+"/"+ref["id"])
        assert key not in clinical_profiles,key
        assert item["roles"] or item["quality"],key
        clinical_profiles[key]=item
    for role_id,(ref,r,n) in review_roles.items():
        matches=[(p,role) for p in clinical_profiles.values() for role in p["roles"] if role["id"]==role_id]
        assert len(matches)==1,role_id
        p,role=matches[0]
        assert p["ref"]==ref and role["person"]["name"]==r["person"] and not role["person"].get("npi")
        assert role["source"]["url"]==r["source"] and any(src["url"]==n["sourceUrl"] for src in role["corroboration"])
    clinical_seen=set()
    clinical_delivery=Counter()
    national=Counter()
    unique_directors=set()
    cms_routes={}
    def row_counts(record):
        return {"annual":int(record.get("annual") is not None),"procedures":len(record.get("procedures",[])),
                "measures":len(record.get("measures",[])),"scores":len(record.get("scores",[]))}
    county_count=0
    for state,state_totals in sorted(states.items()):
        rows=read(d/(state+".json"))
        links=read(d/("clinical-linkage-"+state+".json"))
        facts=read(d/("eligibility-facts-"+state+".json"))
        coverage=read(d/("coverage-"+state+".json"))
        expected_counties={k for k,v in counties.items() if v==state}
        assert set(coverage)==expected_counties|{state},state
        county_count+=len(expected_counties)
        totals={key:Counter() for key in coverage}
        routes={r["ref"]["source"]+"/"+r["ref"]["id"] for r in rows}
        assert len(routes)==len(rows) and routes==set(links)==set(facts),state
        for row in rows:
            route=row["ref"]["source"]+"/"+row["ref"]["id"]
            assert row["ref"]["state"]==state
            entry=links[route]
            f=facts[route]
            roles=entry["roles"]
            assert len(roles)==f["namedMedicalRoles"]
            assert all(r["id"] and r["sourceUrl"].startswith("https://") or r["id"] and r["sourceUrl"].startswith("http://") for r in roles)
            assert sum(bool(r["npi"]) for r in roles)==f["resolvedMedicalRoles"]
            npis={r["npi"] for r in roles if valid_npi(r["npi"])}
            unique_directors.update(npis)
            records=[cms.get(n,{}) for n in npis]
            measures=entry["agencyMeasures"]
            assert measures==[{"id":m["id"],"kind":m["kind"]} for m in f["structuredClinicalMeasures"]]
            assert entry["organizationBillingNpis"]==f["billingNpis"]
            flags={"medicalDirection":bool(roles),"directorNpi":bool(npis),
                   "physicianAnnual":any(r.get("annual") is not None for r in records),
                   "physicianProcedures":any(r.get("procedures") for r in records),
                   "physicianQuality":any(r.get("measures") or r.get("scores") for r in records),
                   "agencyOutcomes":any(m["kind"]=="outcome" for m in measures),
                   "agencyClinicalProcess":any(m["kind"]=="process" for m in measures)}
            assert flags==entry["flags"],(state,route)
            categories=entry['evidenceCategories']
            equipment_route=(state,route)
            assert equipment_route in documentary and equipment_route not in equipment_seen,equipment_route
            equipment_seen.add(equipment_route)
            observations=equipment.get(equipment_route,[])
            for family,category in (("aed","aedReference"),("monitor","monitorReference"),("cpr","cprReference"),("ventilator","ventilatorReference")):
                assert (category in categories)==(family in documentary[equipment_route]),(equipment_route,category)
            lifecycle={
                "acquisitionEvidence": any(r.get("acquiredOn") or r.get("lastPurchasedOn") for r in observations),
                "warrantyEvidence": any(r.get("warrantyEnds") for r in observations),
                "serviceEvidence": any(r.get("serviceEnds") for r in observations),
                "replacementEvidence": any(e["kind"] in {"replacement-proposed","replacement-authorized","replacement-reported"} for r in observations for e in r.get("assetContext",{}).get("events",[])),
            }
            for category,expected_flag in lifecycle.items():
                assert (category in categories)==expected_flag,(equipment_route,category)
            assert len(categories)==len(set(categories)) and set(categories)<=set(state_totals)-{'profiles','unassigned'},(state,route)
            assert all((k in categories)==v for k,v in flags.items()),(state,route)
            for k,v in {'organizationBillingIdentity':bool(f['billingNpis']),'officialEnrollment':f.get('officialEnrollmentRows',0)>0,'officialMoCredential':f.get('officialMoCredentialRows',0)>0,'waRates':f.get('waAmbulanceRateRows',0)>0,'waContractor':f.get('waContractorRows',0)>0}.items():
                assert (k in categories)==v,(state,route,k)
            places={p["county"] for p in row.get("otherPlaces",[])}
            if row["county"]:places.add(row["county"])
            assert places<=expected_counties
            assert entry["counties"]==sorted(places),(state,route)
            key=(state,route)
            expected_clinical=bool(roles) or "quality" in categories
            assert (key in clinical_profiles)==expected_clinical,key
            if expected_clinical:
                item=clinical_profiles[key]
                clinical_seen.add(key)
                assert item["ref"]==row["ref"] and item["name"]==row["name"] and item["counties"]==sorted(places),key
                assert [{"id":r["id"],"npi":r["person"].get("npi"),"sourceUrl":r["source"]["url"]} for r in item["roles"]]==roles,key
                assert bool(item["quality"])==("quality" in categories),key
                structured=[]
                for q in item["quality"]:
                    assert isinstance(q["value"],(int,float)) and q["label"] and q["source"]["url"] and q["source"]["date"],key
                    o=q.get("clinicalObservation")
                    if o and o["scope"]=="provider":
                        structured.append({"id":o["measureId"],"kind":o["kind"],"numerator":o["numerator"],"denominator":o["denominator"],"reportingPeriod":q.get("reportingPeriod"),"cohort":o["cohort"],"sourceDate":q["source"]["date"],"sourceUrl":q["source"]["url"]})
                assert structured==f["structuredClinicalMeasures"],key
                clinical_delivery["profiles"]+=1
                clinical_delivery["roleObservations"]+=len(item["roles"])
                clinical_delivery["qualityObservations"]+=len(item["quality"])
                clinical_delivery["structuredObservations"]+=len(structured)
                if not roles and item["quality"]:clinical_delivery["qualityProfilesWithoutOversight"]+=1
                if roles and not npis:clinical_delivery["oversightProfilesWithoutNpi"]+=1
                if not places:clinical_delivery["profilesWithoutCounty"]+=1
            assert entry["sourceKeys"]==[source["key"] for source in f["sources"]],(state,route)
            assert entry["factCounts"].get("identity",0)>0 and all(isinstance(v,int) and v>0 for v in entry["factCounts"].values()),(state,route)
            expected_physicians={n:row_counts(cms[n]) for n in npis if n in cms}
            assert entry["physicianCms"]==expected_physicians,(state,route)
            for n in expected_physicians:
                cms_routes.setdefault(n,[]).append({"state":state,"route":route,"counties":sorted(places)})
            claims=entry["organizationClaims"]
            assert [c["npi"] for c in claims]==f["billingNpis"],(state,route)
            assert all(isinstance(c[k],int) and c[k]>=0 for c in claims for k in ("medicareRows","medicaidYears")),(state,route)
            assert {c["npi"] for c in claims if c["medicaidYears"]>0}==set(f["medicaidPublishedNpis"]),(state,route)
            assert set(f["medicareTransportNpis"])<={c["npi"] for c in claims if c["medicareRows"]>0},(state,route)
            for claim in claims:
                n=claim["npi"]
                actual={k:claim[k] for k in ("medicareRows","medicaidYears")}
                assert actual==retained_claims.get(n,{"medicareRows":0,"medicaidYears":0}),(state,route,n)
                if n in retained_claims:
                    claim_routes.setdefault(n,[]).append({"state":state,"route":route,"counties":sorted(places)})
            for area in places|{state}:
                totals[area]["profiles"]+=1
                for k in categories:totals[area][k]+=1
                if not places:totals[area]['unassigned']+=1
        for area,counts in totals.items():
            assert all(counts[k]==coverage[area][k] for k in coverage[area] if k!='unassigned'),(state,area)
        assert all(state_totals[k]==totals[state][k] for k in state_totals if k!='unassigned'),state
        national.update(totals[state])
    assert equipment_seen==set(documentary)
    assert clinical_seen==set(clinical_profiles)
    assert county_count==3144
    assert all(national[k]==summary["national"][k] for k in summary['national'] if k!='unassigned')
    reconciliation=summary["physicianReconciliation"]
    assert set(reconciliation["byNpi"])==set(cms)
    assert reconciliation["retainedNpis"]==len(cms)
    assert reconciliation["linkedNpis"]==len(cms_routes)
    assert reconciliation["unlinkedNpis"]==len(cms)-len(cms_routes)
    for npi,record in cms.items():
        entry=reconciliation["byNpi"][npi]
        routes=cms_routes.get(npi,[])
        sort_key=lambda r:(r["state"],r["route"])
        assert sorted(entry["routes"],key=sort_key)==sorted(routes,key=sort_key),npi
        assert entry["rows"]==row_counts(record),npi
        assert entry["status"]==("linked" if routes else "retained_without_verified_provider_route"),npi
    billing=read(d/"billing-reconciliation-national.json")
    assert billing["schemaVersion"]==1 and set(billing["byNpi"])==set(retained_claims)
    billing_summary={"retainedNpis":len(retained_claims),"linkedNpis":len(claim_routes),"unlinkedNpis":len(retained_claims)-len(claim_routes)}
    assert summary["organizationReconciliation"]==billing_summary
    assert all(billing[k]==v for k,v in billing_summary.items())
    for npi,record in retained_claims.items():
        entry=billing["byNpi"][npi]
        routes=claim_routes.get(npi,[])
        assert sorted(entry["routes"],key=sort_key)==sorted(routes,key=sort_key),npi
        assert entry["rows"]==record,npi
        assert entry["sourceIdentity"]==medicare_identity.get(npi),npi
        assert entry["status"]==("linked" if routes else "retained_without_verified_provider_route"),npi
    cohort=billing["groundEmergency2024"]
    by_state={}
    for state in summary["states"]:
        npis=[n for n,v in medicare_identity.items() if v["state"]==state and v["groundEmergency2024"]]
        linked=sum(bool(claim_routes.get(n)) for n in npis)
        by_state[state]={"retained":len(npis),"linked":linked,"unresolved":len(npis)-linked}
    assert cohort["byState"]==by_state
    assert cohort["retained"]==sum(v["retained"] for v in by_state.values())
    assert cohort["linked"]==sum(v["linked"] for v in by_state.values())
    retained_practices={row["sourceKey"]:row for prefix in range(10,20) for row in read(app/"public/registry/nppes-secondary"/(str(prefix)+".json"))}
    practice=read(d/"practice-reconciliation-national.json")
    assert practice["schemaVersion"]==1 and practice["sourceRows"]==len(retained_practices)==len(practice["rows"])
    assert {row["sourceKey"] for row in practice["rows"]}==set(retained_practices)
    practice_by_key={row["sourceKey"]:row for row in practice["rows"]}
    locality_counts=Counter()
    with gzip.open(app/"build/data/provider-locality-counties.json.gz", "rt", encoding="utf-8") as f:
        locality_index=json.load(f)["zipLocalities"]
    published_practices={}
    practice_route_cache={}
    for state in states:
        for county,records in read(d/("practices-"+state+".json")).items():
            assert counties[county]==state
            for record in records:
                key=record["key"]
                assert key not in published_practices
                published_practices[key]=(county,record)
    for key,entry in practice_by_key.items():
        source=retained_practices[key]
        assert entry["npi"]==source["parentNpi"] and entry["addressState"]==source["address"]["state"]
        assert entry["status"] in {"linked_operating_identity","linked_billing_identity","ambiguous_billing_identity","no_verified_provider_route"}
        if entry.get("ref"):
            ref=entry["ref"]
            route=ref["source"]+"/"+ref["id"]
            links=read(d/("clinical-linkage-"+ref["state"]+".json")) if ref["state"] not in practice_route_cache else practice_route_cache[ref["state"]]
            practice_route_cache[ref["state"]]=links
            assert route in links,(key,route)
            if entry["status"]=="linked_billing_identity":
                assert entry["npi"] in links[route]["organizationBillingNpis"],key
        if entry.get("county"):
            county,record=published_practices[key]
            assert county==entry["county"] and counties[county]==source["address"]["state"]
            assert record["record"]==entry["ref"] and record["npi"]==entry["npi"]
            assert (record.get("relationship")=="billing-identity")== (entry["status"]=="linked_billing_identity")
            if record.get("countyBasis")=="USGS and Census locality match":
                address=source["address"]
                city="".join(c for c in unicodedata.normalize("NFKD",address["city"]).lower() if c in "abcdefghijklmnopqrstuvwxyz0123456789")
                assert locality_index[address["state"]+":"+city+":"+address["zip"][:5]]==county
                locality_counts[entry["status"]]+=1
        else:
            assert key not in published_practices
    practice_counts=dict(Counter(row["status"] for row in practice["rows"]))
    result={"national":dict(national),"practiceReconciliation":practice_counts,"practiceLocalityCountyRecovery":dict(locality_counts),"organizationReconciliation":billing_summary,"states":len(states),"counties":county_count,"distinctLinkedPhysicianNpis":len(unique_directors),
            "linkedNpisWithCmsRecord":len(unique_directors&set(cms)),"retainedCmsNpis":len(cms),"unlinkedRetainedCmsNpis":len(cms)-len(cms_routes),"physicianCmsYear":first["year"],"clinicalValueDelivery":dict(clinical_delivery),"clinicalRosterRecovery":{"resolved":len(resolved),"held":len(summary["heldClinicalRoster"])},
            "limitations":"Evidence presence only. No inference of physician-specific agency claims or outcomes, and no live production verification."}
    if args.output:
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print(json.dumps(result,indent=2))
if __name__=="__main__":
    main()
