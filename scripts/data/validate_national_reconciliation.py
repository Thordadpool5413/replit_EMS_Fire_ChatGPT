"""Independently check national reconciliation publication against built source shards."""
import argparse
from collections import Counter, defaultdict
import json
import re
from pathlib import Path

STATUS=("linked","geography_unresolved","identity_unresolved","ambiguous","identity_conflict","duplicate","excluded","review_required")
def read(path):
    return json.loads(path.read_text())
def new_counts():
    return Counter(dict.fromkeys(("records","observations",*STATUS),0))
def add(c,row):
    c["records"]+=1
    c["observations"]+=row.get("observations",1)
    c[row["status"]]+=1

def validate(d):
    index=read(d/"reconciliation-national.json")
    assert index["schemaVersion"]==1
    states=index["states"]
    assert len(states)==51 and "DC" in states
    profiles={}
    county_state={}
    state_shards={}
    expected=Counter()
    station_bases=Counter()
    pa_recovered=0
    station_routes={}
    funding_geography={}
    county_names=defaultdict(set)
    county_fixture=read(Path('scripts/fixtures/census-2026-county-identities.json'))['counties']
    def county_label(value):return ' '.join(value.strip().lower().split())
    for item in county_fixture:
        if item['USPS'] not in states:continue
        full=county_label(item['NAME'])
        bare=re.sub(r' (county|parish|city|borough|census area|municipality|planning region)    for st in states:
        rows=read(d/(st+".json"))
        state_shards[st]=read(d/("reconciliation-"+st+".json"))
        shard=state_shards[st]
        assert shard["state"]==st
        for c in shard["counties"]:
            assert c not in county_state
            county_state[c]=st
        for row in rows:
            ref=row["ref"]
            route=ref["source"]+"/"+ref["id"]
            key=(st,route)
            assert key not in profiles
            places={p["county"] for p in row.get("otherPlaces",[])}
            if row["county"]:places.add(row["county"])
            assert places<=set(shard["counties"])
            profiles[key]=places
        assert set(shard["providers"])=={r for s,r in profiles if s==st}
        links=read(d/("clinical-linkage-"+st+".json"))
        expected["provider-identities"]+=sum(len(v["sourceKeys"]) for v in links.values())
        expected["provider-facts"]+=sum(len(v["factCounts"]) for v in links.values())
        f=read(d/("funding-reconciliation-"+st+".json"))
        for a,b in {"afg":"funding-afg","publicAssistance":"funding-pa","other":"funding-other","stateEms":"funding-state-ems"}.items():
            expected[b]+=len(f["sources"][a])
            for i,row in enumerate(f["sources"][a]):
                label=row.get("sourceCounty")
                matches=county_names[(st,county_label(label))] if label else set()
                county=next(iter(matches)) if len(matches)==1 else None
                funding_geography[(b,f"{st}/{i}/{row['sourceId']}")]=(label,county)
        ops=read(d/("operations-reconciliation-"+st+".json"))
        expected["historical-stations"]+=len(ops["stationDispositions"])
        historical=read(d/("stations-"+st+".json"))
        native_routes={key:route for route,entry in links.items() for key in entry["sourceKeys"]}
        emitted={}
        for provider,sites in historical.items():
            assert provider in native_routes,(st,provider)
            for site in sites:
                assert site["sourceId"] not in emitted
                emitted[site["sourceId"]]=(provider,site)
        dispositions=ops["stationDispositions"]
        assert len({v["sourceId"] for v in dispositions})==len(dispositions)
        assert set(emitted)=={v["sourceId"] for v in dispositions if v["status"]=="linked"}
        for entry in dispositions:
            if entry["status"]!="linked":continue
            provider,site=emitted[entry["sourceId"]]
            assert provider==entry["providerKey"]
            assert site["identityBasis"]==entry["basis"]
            assert site.get("stationId")==entry.get("stationId")
            assert site["name"]==entry["sourceName"] and site["address"]==entry["sourceAddress"]
            if entry["basis"] in ("native_fdid_and_confirmed_alias","native_fdid_and_station_name_address"):
                assert entry["claimedKey"]==provider
                assert provider in entry["candidateKeys"]
                assert set(entry["candidateKeys"])=={provider}
            if entry["basis"]=="native_station_name_address_parent_retired_key":
                assert entry["claimedKey"]!=provider and entry["claimedKey"] not in native_routes
                assert set(entry["candidateKeys"])=={provider} and site.get("stationId")
            station_bases[entry["basis"]]+=1
            station_routes[st+"/"+str(entry["sourceId"])]=(st,native_routes[provider])
        pa_recovered+=sum(row.get("reason")=="same_applicant_id_jurisdiction_and_exact_name_candidate" and row["status"]=="linked" for row in f["sources"]["publicAssistance"])
        expected["nfirs-incidents"]+=len(read(d/("nfirs-"+st+".json")))
    assert len(profiles)==index["profiles"]
    assert len(county_state)==index["countyCount"]==3144
    expected["provider-geography"]=len(profiles)
    physician_ledger=read(d/"clinical-coverage-national.json")["physicianReconciliation"]["byNpi"]
    expected["physician-cms"]=len(physician_ledger)
    raw_dir=Path("artifacts/ems-territory-intelligence/src/data")
    original=read(raw_dir/"providerPhysicianCmsSnapshot.json")
    extra=read(raw_dir/"providerSupplementalPhysicianCmsSnapshot.json")
    assert original["sources"]==extra["sources"]
    raw_physicians=dict(original["physicians"])
    for npi,value in extra["physicians"].items():
        assert npi not in raw_physicians or raw_physicians[npi]==value
        raw_physicians[npi]=value
    assert set(raw_physicians)==set(physician_ledger)
    physician_expected={}
    for kind in ("annual","procedures","measures","scores"):
        dataset="physician-"+kind
        expected_rows={}
        for npi,record in raw_physicians.items():
            data=record.get(kind)
            rows=data if isinstance(data,list) else [data] if data is not None else []
            for i,row in enumerate(rows,1):
                expected_rows[f"{npi}/{kind}/{i}"]={(r["state"],r["route"]) for r in physician_ledger[npi]["routes"]}
        expected[dataset]=len(expected_rows)
        physician_expected[dataset]=expected_rows
    contract=read(Path("DATA_DISPLAY_MAPPING.json"))["relationshipDestinations"]["datasets"]
    assert set(contract)==set(index["datasets"])
    assert all(index["datasets"][k]["destination"]==v for k,v in contract.items())
    expected["organization-billing"]=len(read(d/"billing-reconciliation-national.json")["byNpi"])
    expected["nppes-practices"]=read(d/"practice-reconciliation-national.json")["sourceRows"]
    funding=read(d/"funding-reconciliation-national.json")
    expected["funding-afg"]+=len(funding["outsideDirectory"]["afg"])
    expected["funding-pa"]+=len(funding["outsideDirectory"]["publicAssistance"])
    ops=read(d/"operations-reconciliation-national.json")
    expected["historical-stations"]+=len(ops["outsideStationRows"])
    expected["archive-contacts"]=ops["archiveContacts"]["eligibleRecords"]
    official=read(d/"official-eligibility-reconciliation.json")
    expected["official-enrollment"]=official["sourceRows"]
    expected["official-credential"]=official["credentialRows"]
    wa=read(d/"wa-ambulance-rate-reconciliation.json")
    expected["wa-rates"]=len(wa["audit"])
    expected["wa-contractors"]=len(wa["contractorAudit"])
    root=d.parent.parent/"registry"
    for dataset,folder,field in [("neris-incidents","neris-incidents","departments"),("neris-departments","neris-department-facts","sourceRows")]:
        expected[dataset]=sum(s[field] for s in read(root/folder/"index.json")["states"].values())
    assert set(expected)==set(index["datasets"])==set(index["national"])
    provider_counts=defaultdict(Counter)
    for dataset,expected_count in expected.items():
        ledger=read(d/("reconciliation-source-"+dataset+".json"))
        assert ledger["dataset"]==dataset and ledger["schemaVersion"]==1
        rows=ledger["records"]
        # NFIRS may include records from outside state/DC; retain those rows as well.
        if dataset=="nfirs-incidents":assert len(rows)>=expected_count
        else:assert len(rows)==expected_count,(dataset,len(rows),expected_count)
        assert len({row["id"] for row in rows})==len(rows)
        if dataset in physician_expected:
            actual={r["id"]:{(t["state"],t["route"]) for t in r.get("routes",[])} for r in rows}
            assert actual==physician_expected[dataset],dataset
        if dataset=="historical-stations":
            actual={r["id"]:(r["routes"][0]["state"],r["routes"][0]["route"]) for r in rows if r["status"]=="linked"}
            assert actual==station_routes
        totals=new_counts()
        state_totals=defaultdict(new_counts)
        county_totals=defaultdict(new_counts)
        for row in rows:
            assert row["status"] in STATUS and row["reason"]
            if (dataset,row["id"]) in funding_geography:
                reported,county=funding_geography[(dataset,row["id"])]
                assert row.get("sourceCountyReported")==reported,(dataset,row["id"])
                assert row.get("sourceCounty")==county,(dataset,row["id"],county)
                if county:
                    assert row.get("sourceCountyBasis")=="Exact reported jurisdiction / Census county equivalent"
                    funding_scope_counts[dataset]+=1
                    if row["status"] in ("identity_unresolved","ambiguous","review_required","identity_conflict"):funding_scope_counts[dataset+":held"]+=1
            targets={(r["state"],r["route"]) for r in row.get("routes",[])}
            candidates={(r["state"],r["route"]) for r in row.get("candidates",[])}
            assert targets|candidates<=profiles.keys()
            assert bool(targets)==(row["status"] in ("linked","geography_unresolved"))
            add(totals,row)
            state_set={s for s,r in targets}
            if row.get("sourceState") in states:state_set.add(row["sourceState"])
            county_set=set().union(*(profiles[r] for r in targets))
            if row.get("sourceCounty") in county_state:
                county_set.add(row["sourceCounty"])
                state_set.add(county_state[row["sourceCounty"]])
            assert sorted(county_set)==row["counties"]
            for st in state_set:add(state_totals[st],row)
            for c in county_set:add(county_totals[c],row)
            for target in targets:provider_counts[target][dataset]+=1
        assert dict(totals)==index["national"][dataset],dataset
        for st,shard in state_shards.items():
            assert shard["counts"].get(dataset,{})==states[st].get(dataset,{})
            assert dict(state_totals[st])==shard["counts"].get(dataset,dict(new_counts())),(st,dataset)
            for county,counts in shard["counties"].items():
                assert dict(county_totals[county])==counts.get(dataset,dict(new_counts())),(county,dataset)
    for (st,route) in profiles:
        assert dict(provider_counts[(st,route)])==state_shards[st]["providers"][route],(st,route)
    print("Retained funding county delivery: "+json.dumps(dict(funding_scope_counts)))
    print("Retained relationship recovery: "+json.dumps({"historicalStationIdentityBases":dict(station_bases),"femaApplicantAnchorRows":pa_recovered}))
    return {"schemaVersion":1,"profiles":len(profiles),"counties":len(county_state),"datasets":len(expected),"national":index["national"],"scope":index["scope"]}
if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path)
    args=parser.parse_args()
    result=validate(Path("artifacts/ems-territory-intelligence/dist/public/data/providers"))
    if args.output:
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,indent=2))
,'',full)
        for label in {full,bare}:county_names[(item['USPS'],label)].add(item['GEOID'])
    funding_scope_counts=Counter()
    for st in states:
        rows=read(d/(st+".json"))
        state_shards[st]=read(d/("reconciliation-"+st+".json"))
        shard=state_shards[st]
        assert shard["state"]==st
        for c in shard["counties"]:
            assert c not in county_state
            county_state[c]=st
        for row in rows:
            ref=row["ref"]
            route=ref["source"]+"/"+ref["id"]
            key=(st,route)
            assert key not in profiles
            places={p["county"] for p in row.get("otherPlaces",[])}
            if row["county"]:places.add(row["county"])
            assert places<=set(shard["counties"])
            profiles[key]=places
        assert set(shard["providers"])=={r for s,r in profiles if s==st}
        links=read(d/("clinical-linkage-"+st+".json"))
        expected["provider-identities"]+=sum(len(v["sourceKeys"]) for v in links.values())
        expected["provider-facts"]+=sum(len(v["factCounts"]) for v in links.values())
        f=read(d/("funding-reconciliation-"+st+".json"))
        for a,b in {"afg":"funding-afg","publicAssistance":"funding-pa","other":"funding-other","stateEms":"funding-state-ems"}.items():
            expected[b]+=len(f["sources"][a])
        ops=read(d/("operations-reconciliation-"+st+".json"))
        expected["historical-stations"]+=len(ops["stationDispositions"])
        historical=read(d/("stations-"+st+".json"))
        native_routes={key:route for route,entry in links.items() for key in entry["sourceKeys"]}
        emitted={}
        for provider,sites in historical.items():
            assert provider in native_routes,(st,provider)
            for site in sites:
                assert site["sourceId"] not in emitted
                emitted[site["sourceId"]]=(provider,site)
        dispositions=ops["stationDispositions"]
        assert len({v["sourceId"] for v in dispositions})==len(dispositions)
        assert set(emitted)=={v["sourceId"] for v in dispositions if v["status"]=="linked"}
        for entry in dispositions:
            if entry["status"]!="linked":continue
            provider,site=emitted[entry["sourceId"]]
            assert provider==entry["providerKey"]
            assert site["identityBasis"]==entry["basis"]
            assert site.get("stationId")==entry.get("stationId")
            assert site["name"]==entry["sourceName"] and site["address"]==entry["sourceAddress"]
            if entry["basis"] in ("native_fdid_and_confirmed_alias","native_fdid_and_station_name_address"):
                assert entry["claimedKey"]==provider
                assert provider in entry["candidateKeys"]
                assert set(entry["candidateKeys"])=={provider}
            if entry["basis"]=="native_station_name_address_parent_retired_key":
                assert entry["claimedKey"]!=provider and entry["claimedKey"] not in native_routes
                assert set(entry["candidateKeys"])=={provider} and site.get("stationId")
            station_bases[entry["basis"]]+=1
            station_routes[st+"/"+str(entry["sourceId"])]=(st,native_routes[provider])
        pa_recovered+=sum(row.get("reason")=="same_applicant_id_jurisdiction_and_exact_name_candidate" and row["status"]=="linked" for row in f["sources"]["publicAssistance"])
        expected["nfirs-incidents"]+=len(read(d/("nfirs-"+st+".json")))
    assert len(profiles)==index["profiles"]
    assert len(county_state)==index["countyCount"]==3144
    expected["provider-geography"]=len(profiles)
    physician_ledger=read(d/"clinical-coverage-national.json")["physicianReconciliation"]["byNpi"]
    expected["physician-cms"]=len(physician_ledger)
    raw_dir=Path("artifacts/ems-territory-intelligence/src/data")
    original=read(raw_dir/"providerPhysicianCmsSnapshot.json")
    extra=read(raw_dir/"providerSupplementalPhysicianCmsSnapshot.json")
    assert original["sources"]==extra["sources"]
    raw_physicians=dict(original["physicians"])
    for npi,value in extra["physicians"].items():
        assert npi not in raw_physicians or raw_physicians[npi]==value
        raw_physicians[npi]=value
    assert set(raw_physicians)==set(physician_ledger)
    physician_expected={}
    for kind in ("annual","procedures","measures","scores"):
        dataset="physician-"+kind
        expected_rows={}
        for npi,record in raw_physicians.items():
            data=record.get(kind)
            rows=data if isinstance(data,list) else [data] if data is not None else []
            for i,row in enumerate(rows,1):
                expected_rows[f"{npi}/{kind}/{i}"]={(r["state"],r["route"]) for r in physician_ledger[npi]["routes"]}
        expected[dataset]=len(expected_rows)
        physician_expected[dataset]=expected_rows
    contract=read(Path("DATA_DISPLAY_MAPPING.json"))["relationshipDestinations"]["datasets"]
    assert set(contract)==set(index["datasets"])
    assert all(index["datasets"][k]["destination"]==v for k,v in contract.items())
    expected["organization-billing"]=len(read(d/"billing-reconciliation-national.json")["byNpi"])
    expected["nppes-practices"]=read(d/"practice-reconciliation-national.json")["sourceRows"]
    funding=read(d/"funding-reconciliation-national.json")
    expected["funding-afg"]+=len(funding["outsideDirectory"]["afg"])
    expected["funding-pa"]+=len(funding["outsideDirectory"]["publicAssistance"])
    ops=read(d/"operations-reconciliation-national.json")
    expected["historical-stations"]+=len(ops["outsideStationRows"])
    expected["archive-contacts"]=ops["archiveContacts"]["eligibleRecords"]
    official=read(d/"official-eligibility-reconciliation.json")
    expected["official-enrollment"]=official["sourceRows"]
    expected["official-credential"]=official["credentialRows"]
    wa=read(d/"wa-ambulance-rate-reconciliation.json")
    expected["wa-rates"]=len(wa["audit"])
    expected["wa-contractors"]=len(wa["contractorAudit"])
    root=d.parent.parent/"registry"
    for dataset,folder,field in [("neris-incidents","neris-incidents","departments"),("neris-departments","neris-department-facts","sourceRows")]:
        expected[dataset]=sum(s[field] for s in read(root/folder/"index.json")["states"].values())
    assert set(expected)==set(index["datasets"])==set(index["national"])
    provider_counts=defaultdict(Counter)
    for dataset,expected_count in expected.items():
        ledger=read(d/("reconciliation-source-"+dataset+".json"))
        assert ledger["dataset"]==dataset and ledger["schemaVersion"]==1
        rows=ledger["records"]
        # NFIRS may include records from outside state/DC; retain those rows as well.
        if dataset=="nfirs-incidents":assert len(rows)>=expected_count
        else:assert len(rows)==expected_count,(dataset,len(rows),expected_count)
        assert len({row["id"] for row in rows})==len(rows)
        if dataset in physician_expected:
            actual={r["id"]:{(t["state"],t["route"]) for t in r.get("routes",[])} for r in rows}
            assert actual==physician_expected[dataset],dataset
        if dataset=="historical-stations":
            actual={r["id"]:(r["routes"][0]["state"],r["routes"][0]["route"]) for r in rows if r["status"]=="linked"}
            assert actual==station_routes
        totals=new_counts()
        state_totals=defaultdict(new_counts)
        county_totals=defaultdict(new_counts)
        for row in rows:
            assert row["status"] in STATUS and row["reason"]
            targets={(r["state"],r["route"]) for r in row.get("routes",[])}
            candidates={(r["state"],r["route"]) for r in row.get("candidates",[])}
            assert targets|candidates<=profiles.keys()
            assert bool(targets)==(row["status"] in ("linked","geography_unresolved"))
            add(totals,row)
            state_set={s for s,r in targets}
            if row.get("sourceState") in states:state_set.add(row["sourceState"])
            county_set=set().union(*(profiles[r] for r in targets))
            if row.get("sourceCounty") in county_state:
                county_set.add(row["sourceCounty"])
                state_set.add(county_state[row["sourceCounty"]])
            assert sorted(county_set)==row["counties"]
            for st in state_set:add(state_totals[st],row)
            for c in county_set:add(county_totals[c],row)
            for target in targets:provider_counts[target][dataset]+=1
        assert dict(totals)==index["national"][dataset],dataset
        for st,shard in state_shards.items():
            assert shard["counts"].get(dataset,{})==states[st].get(dataset,{})
            assert dict(state_totals[st])==shard["counts"].get(dataset,dict(new_counts())),(st,dataset)
            for county,counts in shard["counties"].items():
                assert dict(county_totals[county])==counts.get(dataset,dict(new_counts())),(county,dataset)
    for (st,route) in profiles:
        assert dict(provider_counts[(st,route)])==state_shards[st]["providers"][route],(st,route)
    print("Retained relationship recovery: "+json.dumps({"historicalStationIdentityBases":dict(station_bases),"femaApplicantAnchorRows":pa_recovered}))
    return {"schemaVersion":1,"profiles":len(profiles),"counties":len(county_state),"datasets":len(expected),"national":index["national"],"scope":index["scope"]}
if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path)
    args=parser.parse_args()
    result=validate(Path("artifacts/ems-territory-intelligence/dist/public/data/providers"))
    if args.output:
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(result,indent=2)+"\n")
    print(json.dumps(result,indent=2))
