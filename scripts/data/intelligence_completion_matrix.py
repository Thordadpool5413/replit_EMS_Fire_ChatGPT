"""Population-wide extension of the existing coverage and delivery diagnostics.

No network access, private records, new assignments or claims of browser delivery.
Missing projection is a review item, not evidence that the source is unavailable.
"""
from collections import Counter, defaultdict
import json

FAMILIES={"official-enrollment":"official-enrollments","official-credential":"official-credentials",
    "wa-rates":"wa-rate-owner","wa-contractors":"wa-contractor","historical-stations":"historical-station-details",
    "nppes-practices":"secondary-practice-details"}
METADATA={"brief-status","evidence-identity","payment-identity","award-edition","public-assistance-edition","state-ems-edition"}
def read(path):return json.loads(path.read_text(encoding="utf-8"))
def write(path,value):path.write_text(json.dumps(value,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")

def alternate(dataset,row):
    if dataset=="wa-contractors" and row["reason"]=="same_rate_setting_profile":return True
    return dataset=="historical-stations" and (row.get("stationIdentity") or {}).get("scope")=="historical-site-identity-only"

def classify_group(ids,rows):
    original=sum(rows.get(g,0) for g in ids if g not in METADATA and not g.startswith("fact-"))
    summary=sum(rows.get(g,0) for g in ids if g.startswith("fact-"))
    metadata=sum(rows.get(g,0) for g in ids if g in METADATA)
    return "observation_projection_present" if original else "summary_only" if summary else "metadata_only" if metadata else "projection_not_observed"

def verify_family(expected,actual,other):
    assert all(type(v) is int and v>=0 for v in (expected,actual,other))
    assert expected==actual+other,("Source-to-route delivery mismatch",expected,actual,other)
    return {"linked":expected,"projected":actual,"alternate":other}

def build_completion_matrix(root,out,contract,reconciliation,inventory):
    target=out/"completion-matrix";target.mkdir(parents=True,exist_ok=True)
    groups={g["id"]:g for g in contract["fullStackLineage"]["groups"]}
    categories=defaultdict(list)
    for g in groups.values():categories[g["category"]].append(g["id"])
    assert set(FAMILIES.values())==set(contract["integrationVerification"]["sourceFamilies"])
    states=sorted(reconciliation["states"]);assert len(states)==51
    # Independently reconstruct route membership from the retained source ledger.
    exact=defaultdict(Counter);alternatives=defaultdict(Counter)
    for dataset in FAMILIES:
        ledger=read(root/("reconciliation-source-"+dataset+".json"));assert ledger["dataset"]==dataset
        seen=set()
        for row in ledger["records"]:
            assert row["id"] not in seen;seen.add(row["id"])
            routes={(r["state"],r["route"]) for r in row.get("routes",[])}
            assert bool(routes)==(row["status"] in ("linked","geography_unresolved"))
            for k in routes:
                exact[k][dataset]+=1
                if alternate(dataset,row):alternatives[k][dataset]+=1
    def area():return {c:Counter() for c in categories}
    def add(dest,values):
        for c,status in values.items():dest[c][status]+=1
    national=area();state_results={};county_results={};geo={};totals=defaultdict(Counter)
    profiles=fields=unmapped=0;review=Counter()
    for st in states:
        index=read(root/("reconciliation-"+st+".json"));assert index["state"]==st
        public=read(root/("source-delivery-public-"+st+".json"))["providers"]
        supplemental=read(root/("source-delivery-supplemental-"+st+".json"))["providers"]
        elig=read(out/"ledger"/(st+".json"))
        eligibility={e["route"]:dict(e,nativeKey=k) for k,e in elig.items()}
        directory=read(root/(st+".json"))
        by_route={r["ref"]["source"]+"/"+r["ref"]["id"]:r for r in directory}
        assert len(by_route)==len(directory)==len(eligibility)==len(elig)
        assert set(by_route)==set(public)==set(supplemental)==set(index["providers"])==set(eligibility)
        state=area();counties={f:area() for f in index["counties"]};county_profiles=Counter()
        geo[st]={"sourceCounts":index["counts"],"scopeCounts":index["geographyScope"]["state"],
            "counties":{f:{"sourceCounts":c,"scopeCounts":index["geographyScope"]["counties"][f]} for f,c in index["counties"].items()},
            "presentation":"not_established_by_build_index","production":"unverified"}
        with (target/(st+".jsonl")).open("w",encoding="utf-8") as stream:
            for route,row in sorted(by_route.items()):
                assert row["ref"]["state"]==st
                e=eligibility[route]
                places={p["county"] for p in row.get("otherPlaces",[])}
                if row.get("county"):places.add(row["county"])
                assert sorted(places)==e["counties"] and places<=counties.keys()
                pr,sr=public[route],supplemental[route]
                assert not set(pr["groupRows"])&set(sr["groupRows"])
                rows={**pr["groupRows"],**sr["groupRows"]}
                assert set(rows)<=groups.keys()
                assert all(type(n) is int and n>=0 for n in rows.values())
                assert sum(rows.values())==pr["counts"]["projectionRows"]+sr["counts"]["projectionRows"]
                mapped=pr["counts"]["registeredFields"]+sr["counts"]["registeredFields"]
                unknown=pr["counts"]["unmappedFields"]+sr["counts"]["unmappedFields"]
                fields+=mapped;unmapped+=unknown;profiles+=1
                status={c:classify_group(ids,rows) for c,ids in categories.items()}
                linked=index["providers"][route];expected=exact.pop((st,route),Counter());other=alternatives.pop((st,route),Counter())
                checks={}
                for dataset,group in FAMILIES.items():
                    assert linked.get(dataset,0)==expected[dataset],(st,route,dataset)
                    checks[dataset]=verify_family(expected[dataset],sr["groupRows"].get(group,0),other[dataset])
                    totals[dataset].update(checks[dataset])
                add(national,status);add(state,status)
                for f in places:add(counties[f],status);county_profiles[f]+=1
                review.update(c for c,v in status.items() if v=="projection_not_observed")
                stream.write(json.dumps({"route":route,"nativeKey":e["nativeKey"],"counties":e["counties"],"eligibility":e["scope"],
                    "presentMetrics":e["presentMetrics"],"linkedSourceRecords":linked,"projectionGroups":rows,"categories":status,
                    "independentlyCheckedFamilyDelivery":checks,"registeredFieldOccurrences":mapped,"unmappedFieldOccurrences":unknown,
                    "preparationItems":pr["counts"]["preparationItems"]+sr["counts"]["preparationItems"],
                    "presentation":"not_verified_per_route","commercialUtilization":"not_verified_per_route","production":"unverified"},sort_keys=True,separators=(",",":"))+"\n")
        state_results[st]={"profiles":len(directory),"categories":state}
        assert all(sum(v.values())==len(directory) for v in state.values())
        for f,c in counties.items():
            assert f not in county_results and all(sum(v.values())==county_profiles[f] for v in c.values())
            county_results[f]={"state":st,"profiles":county_profiles[f],"categories":c}
    assert not exact and not alternatives,"Original source routes missing from canonical directory"
    assert profiles==reconciliation["profiles"] and len(county_results)==reconciliation["countyCount"]
    assert all(sum(v.values())==profiles for v in national.values())
    for dataset,c in totals.items():
        n=reconciliation["national"][dataset]
        assert c["linked"]==n["linked"]+n["geography_unresolved"],dataset
    files=Counter(item["status"] for item in inventory["datasets"])
    write(target/"source-inventory-review.json",{"scope":"Static classification, not completed runtime disposition.","counts":files,"items":[{"path":i["path"],"inventoryKind":i["inventoryKind"],"status":i["status"],"consumers":i["consumers"],"nextAction":"Verify runtime delivery or document intentional retention/nonconsumer scope."} for i in inventory["datasets"]]})
    result={"schemaVersion":1,"inventoryRevision":inventory["provenance"]["gitHead"],"profiles":profiles,"states":len(states),
        "countyEquivalents":len(county_results),"registeredFieldOccurrences":fields,"unmappedFieldOccurrences":unmapped,
        "categoryCounts":national,"independentFamilyDelivery":totals,"categoriesWithoutObservedProjection":review,
        "sourceInventoryFileCount":len(inventory["datasets"]),"sourceInventoryStaticClassifications":files,
        "limitations":["Build projection only, not per-route browser or commercial certification.","Missing projection does not establish source absence or negative provider fact.","Eligibility is per metric, not blanket category exclusion.","County provider associations overlap; independent geographic records are separate.","Municipal population, private runtime and production remain unverified."]}
    write(target/"national.json",{**result,"categoryGroups":categories,"stateResults":state_results,"countyResults":county_results})
    write(target/"geographic-source-scope.json",geo)
    print("Population completion matrix "+json.dumps(result,sort_keys=True))
    return result
