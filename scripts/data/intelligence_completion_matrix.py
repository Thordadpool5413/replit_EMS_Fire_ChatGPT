"""Population-wide extension of the existing coverage and delivery diagnostics.

No network access, private records, new assignments or claims of browser delivery.
Missing projection is a review item, not evidence that the source is unavailable.
"""
from collections import Counter, defaultdict
import json

FAMILIES={"official-enrollment":"official-enrollments","official-credential":"official-credentials",
    "wa-rates":"wa-rate-owner","wa-contractors":"wa-contractor","historical-stations":"historical-station-details",
    "nppes-practices":"secondary-practice-details"}
PUBLIC_FAMILIES={name:name for name in ("physician-annual","physician-procedures","physician-measures","physician-scores")}
ALL_EXACT_FAMILIES={**FAMILIES,**PUBLIC_FAMILIES}
STATUSES=("linked","geography_unresolved","identity_unresolved","ambiguous","identity_conflict","duplicate","excluded","review_required")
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

def index_source_ledger(dataset,ledger,national,exact,alternatives,physician_ids):
    assert ledger["dataset"]==dataset
    seen=set();statuses=Counter();associations=0;observations=0
    for row in ledger["records"]:
        source_id=row["id"]
        assert source_id not in seen;seen.add(source_id)
        status=row["status"];assert status in STATUSES
        statuses[status]+=1
        count=row.get("observations",1);assert type(count) is int and count>=0
        observations+=count
        routes={(r["state"],r["route"]) for r in row.get("routes",[])}
        assert bool(routes)==(status in ("linked","geography_unresolved"))
        associations+=len(routes)
        for key in routes:
            exact[key][dataset]+=1
            if alternate(dataset,row):alternatives[key][dataset]+=1
            if dataset in PUBLIC_FAMILIES:physician_ids[key][dataset].add(source_id)
    assert len(seen)==national["records"] and observations==national["observations"],dataset
    assert all(statuses[status]==national[status] for status in STATUSES),dataset
    return {"records":len(seen),"observations":observations,"statuses":dict(statuses),
            "linkedRecords":statuses["linked"]+statuses["geography_unresolved"],
            "verifiedRouteAssociations":associations,
            "projectionCheck":"independent_route_and_count" if dataset in FAMILIES else
                "independent_route_and_native_row_id" if dataset in PUBLIC_FAMILIES else
                "route_membership_only_projection_not_independently_checked"}

def verify_public_family_ids(expected,actual):
    assert isinstance(actual,list) and all(isinstance(x,str) and x for x in actual)
    assert len(actual)==len(set(actual)) and set(actual)==expected,("Physician native source row mismatch",sorted(expected),actual)
    return len(actual)

def build_completion_matrix(root,out,contract,reconciliation,inventory):
    target=out/"completion-matrix";target.mkdir(parents=True,exist_ok=True)
    groups={g["id"]:g for g in contract["fullStackLineage"]["groups"]}
    destination_by_group={g:d['id'] for d in contract['sourceContextDelivery']['functionalDestinations'] for g in d['groups']}
    assert set(destination_by_group)==set(groups)
    def add_destinations(target,values):
        for dest,(rows,fields) in values.items():
            count=target.setdefault(dest,[0,0]);count[0]+=rows;count[1]+=fields
    categories=defaultdict(list)
    for g in groups.values():categories[g["category"]].append(g["id"])
    assert set(FAMILIES.values())|{'historical-station-identity-only'}==set(contract["integrationVerification"]["sourceFamilies"])

    assert set(PUBLIC_FAMILIES)==set(contract["integrationVerification"]["populationCompletionMatrix"]["independentPublicFamilies"])
    assert set(ALL_EXACT_FAMILIES.values())<=groups.keys()
    states=sorted(reconciliation["states"]);assert len(states)==51
    datasets=set(reconciliation["datasets"])
    assert datasets==set(reconciliation["national"])==set(contract["relationshipDestinations"]["datasets"])
    assert set(ALL_EXACT_FAMILIES)<=datasets
    # Reconstruct all registered ledger relationships. Source record counts and
    # provider associations are distinct: one physician can serve several providers.
    exact=defaultdict(Counter);alternatives=defaultdict(Counter)
    physician_ids=defaultdict(lambda:defaultdict(set));ledger_coverage={}
    for dataset in sorted(datasets):
        ledger=read(root/("reconciliation-source-"+dataset+".json"))
        ledger_coverage[dataset]=index_source_ledger(dataset,ledger,reconciliation["national"][dataset],exact,alternatives,physician_ids)
    def area():return {c:Counter() for c in categories}
    def add(dest,values):
        for c,status in values.items():dest[c][status]+=1
    national=area();state_results={};county_results={};geo={};totals=defaultdict(Counter);functional_national={}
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
        state=area();counties={f:area() for f in index["counties"]};county_profiles=Counter();functional_state={};functional_counties={f:{} for f in counties}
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
                functional={};add_destinations(functional,pr['functionalDestinations']);add_destinations(functional,sr['functionalDestinations'])
                expected_destination_rows=Counter()
                for group,num in rows.items():expected_destination_rows[destination_by_group[group]]+=num
                assert {k:v[0] for k,v in functional.items()}==dict(expected_destination_rows),(st,route,'destination group conservation')
                assert sum(v[1] for v in functional.values())==mapped,(st,route,'destination field conservation')
                add_destinations(functional_state,functional);add_destinations(functional_national,functional)
                for f in places:add_destinations(functional_counties[f],functional)
                fields+=mapped;unmapped+=unknown;profiles+=1
                status={c:classify_group(ids,rows) for c,ids in categories.items()}
                linked=index["providers"][route];expected=exact.pop((st,route),Counter());other=alternatives.pop((st,route),Counter())
                assert linked==dict(expected),(st,route,"Ledger-to-route membership mismatch",linked,dict(expected))
                ids=physician_ids.pop((st,route),{})
                receipt_ids=pr.get("physicianSourceIds",{})
                assert set(receipt_ids)<=PUBLIC_FAMILIES.keys(),(st,route,"Unexpected public source ID family")
                checks={}
                for dataset,group in ALL_EXACT_FAMILIES.items():
                    actual=rows.get(group,0)
                    if dataset in PUBLIC_FAMILIES:
                        assert actual==verify_public_family_ids(ids.get(dataset,set()),receipt_ids.get(group,[])),(st,route,dataset)
                    else:
                        assert actual==sr["groupRows"].get(group,0),(st,route,dataset)
                    if dataset=='historical-stations':
                        assert rows.get('historical-station-identity-only',0)==other[dataset],(st,route,'historical identity-only functional delivery')
                    checks[dataset]=verify_family(expected[dataset],actual,other[dataset])
                    totals[dataset].update(checks[dataset])
                add(national,status);add(state,status)
                for f in places:add(counties[f],status);county_profiles[f]+=1
                review.update(c for c,v in status.items() if v=="projection_not_observed")
                stream.write(json.dumps({"route":route,"nativeKey":e["nativeKey"],"counties":e["counties"],"eligibility":e["scope"],
                    "presentMetrics":e["presentMetrics"],"linkedSourceRecords":linked,"projectionGroups":rows,"categories":status,
                    "independentlyCheckedFamilyDelivery":checks,"functionalDestinationCounts":functional,"registeredFieldOccurrences":mapped,"unmappedFieldOccurrences":unknown,
                    "preparationItems":pr["counts"]["preparationItems"]+sr["counts"]["preparationItems"],
                    "presentation":"not_verified_per_route","commercialUtilization":"not_verified_per_route","production":"unverified"},sort_keys=True,separators=(",",":"))+"\n")
        state_results[st]={"profiles":len(directory),"categories":state,"functionalDestinationCounts":functional_state}
        assert all(sum(v.values())==len(directory) for v in state.values())
        for f,c in counties.items():
            assert f not in county_results and all(sum(v.values())==county_profiles[f] for v in c.values())
            county_results[f]={"state":st,"profiles":county_profiles[f],"categories":c,"functionalDestinationCounts":functional_counties[f]}
    assert not exact and not alternatives and not physician_ids,"Original source routes missing from canonical directory"
    assert profiles==reconciliation["profiles"] and len(county_results)==reconciliation["countyCount"]
    assert all(sum(v.values())==profiles for v in national.values())
    assert set(totals)==set(ALL_EXACT_FAMILIES)
    for dataset,c in totals.items():
        coverage=ledger_coverage[dataset]
        assert c["linked"]==coverage["verifiedRouteAssociations"],dataset
        # The original supplemental sources have exactly one verified route per linked row.
        if dataset in FAMILIES:assert c["linked"]==coverage["linkedRecords"],dataset
    files=Counter(item["status"] for item in inventory["datasets"])
    write(target/"source-inventory-review.json",{"scope":"Build reads, catalog module loads and static references remain separate. No browser delivery claim.","counts":files,"items":[{"path":i["path"],"inventoryKind":i["inventoryKind"],"status":i["status"],"disposition":i.get("disposition","unresolved_consumer_or_source_disposition"),"sourceDispositionContract":i.get("sourceDispositionContract"),"consumers":i["consumers"],"catalogModuleLoaded":i.get("catalogModuleLoaded"),"directBuildReadReceipt":i.get("directBuildReadReceipt"),"indexedSourceContract":i.get("indexedSourceContract"),"buildLoaderReceipt":i.get("buildLoaderReceipt",{"status":"not_collected"}),"nextAction":i.get("sourceDispositionContract",{}).get("remainingVerification","Verify runtime delivery or document intentional retention/nonconsumer scope.")} for i in inventory["datasets"]]})
    result={"schemaVersion":1,"inventoryRevision":inventory["provenance"]["gitHead"],"profiles":profiles,"states":len(states),
        "countyEquivalents":len(county_results),"registeredFieldOccurrences":fields,"unmappedFieldOccurrences":unmapped,
        "categoryCounts":national,"functionalDestinationCounts":functional_national,"functionalDestinationMeasure":"Primary public and saved section delivery contract, counts are [projected rows, registered fields]. Includes labeled summaries and source metadata; not unique records, browser or commercial calculation certification.","independentFamilyDelivery":totals,"retainedLedgerCoverage":ledger_coverage,"categoriesWithoutObservedProjection":review,
        "sourceInventoryFileCount":len(inventory["datasets"]),"sourceInventoryStaticClassifications":files,"buildLoaderReceipt":inventory.get("buildLoaderReceipt",{"status":"not_collected"}),
        "limitations":["Build projection only, not per-route browser or commercial certification.","All registered ledgers reconcile source-to-route membership. Independent projection checks cover seven supplemental projection groups across six source families and four physician row families only; other families require separate projection/functional verification.","A source row may have multiple verified provider associations; route totals are not unique source records.","Missing projection does not establish source absence or negative provider fact.","Eligibility is per metric, not blanket category exclusion.","County provider associations overlap; independent geographic records are separate.","Municipal population, private runtime and production remain unverified."]}
    write(target/"national.json",{**result,"categoryGroups":categories,"stateResults":state_results,"countyResults":county_results})
    write(target/"geographic-source-scope.json",geo)
    print("Population completion matrix "+json.dumps(result,sort_keys=True))
    return result
