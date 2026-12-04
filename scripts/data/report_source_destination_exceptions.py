"""Create the next actionable exception worklist from existing verified build artifacts.

No database, network fetch, new source acquisition or automatic identity assignment.
Use source-native ids and canonical routes; do not publish private data or payload values.
"""
from collections import Counter, defaultdict
from pathlib import Path
import json

HELD = {
    "identity_unresolved": "Find exact retained native identifier or corroborated operating identity",
    "identity_conflict": "Resolve contradictory source identity; do not override without corroboration",
    "ambiguous": "Resolve competing canonical candidates with source-native evidence",
    "geography_unresolved": "Retain verified provider relationship; resolve source geography independently",
    "review_required": "Review source eligibility, transformation and destination before attaching",
}
ROOT=Path("artifacts/ems-territory-intelligence/dist/public/data/providers")
OUT=Path("generated-artifacts/provider-intelligence")

def read(path):
    return json.loads(path.read_text())

def write(path,value):
    path.write_text(json.dumps(value,indent=2,sort_keys=True)+"\n")

def report(root,out,contract):
    out.mkdir(parents=True,exist_ok=True)
    field=read(root/"field-lineage-national.json")
    supplemental=read(out/"integration-verification.json")
    reconciliation=read(root/"reconciliation-national.json")
    inventory=read(out/"full-stack-inventory.json")
    states=sorted(reconciliation["states"])
    assert set(states)==set(field["states"]) and len(states)==51
    assert field["national"]["profiles"]==supplemental["profiles"]==reconciliation["profiles"]
    declared={}
    for g in contract["fullStackLineage"]["groups"]:
        for f in g["fields"]:
            key=g["id"]+":"+f
            assert key not in declared,key
            declared[key]={"group":g["id"],"field":f,"source":g["storage"],"consumer":g["consumer"],"route":g["route"]}
    mapped=Counter(field["national"]["mapped"])
    mapped.update(supplemental["mappedPaths"])
    assert set(mapped)<=set(declared)
    assert sum(supplemental["mappedPaths"].values())==supplemental["mapped"]
    unknown=Counter(field["national"]["unmapped"])
    unknown.update(supplemental["reviewPaths"])
    observed_groups=Counter(declared[k]["group"] for k,n in mapped.items() if n)
    fields=[dict(v,key=k,occurrences=mapped[k],status="observed_mapped" if mapped[k] else "declared_not_observed",
                 projectionClassification="observed" if mapped[k] else "field_not_observed_in_populated_group" if observed_groups[v["group"]] else "group_not_observed",
                 rawSourceAvailability="not_determined_by_projection" if not mapped[k] else "projected_value_observed",
                 presentationVerification="not_established_by_field_counts") for k,v in sorted(declared.items())]
    write(out/"unobserved-field-investigation.json",{
        "scope":"All declared unobserved paths; projection status only, not proof of raw-source absence.",
        "counts":dict(Counter(v["projectionClassification"] for v in fields if not v["occurrences"])),
        "paths":[dict(v,action="Trace original source and transformation; determine conditional availability and actual consumer before declaring a defect.") for v in fields if not v["occurrences"]]
    })
    write(out/"source-destination-field-report.json",{
        "scope":"Built public projection including supplemental sources. Occurrences may repeat original observations; not raw-source or browser completeness.",
        "definedPaths":len(declared),"observedPaths":sum(bool(mapped[k]) for k in declared),
        "declaredNotObserved":sum(not mapped[k] for k in declared),
        "mappedOccurrences":sum(mapped.values()),"reviewOccurrences":sum(unknown.values()),
        "fields":fields,"unknownPaths":dict(unknown)})
    observed_unknown=Counter()
    provider_count=0
    with (out/"source-destination-provider-field-exceptions.jsonl").open("w") as target:
        for state in states:
            brief=read(root/("field-lineage-"+state+".json"))["providers"]
            extra=read(root/("integration-verification-"+state+".json"))["providers"]
            assert set(brief)==set(extra)
            provider_count+=len(brief)
            for route in sorted(brief):
                counts=Counter(brief[route]["unmapped"])
                counts.update(extra[route]["reviewPaths"])
                observed_unknown.update(counts)
                for path,n in sorted(counts.items()):
                    target.write(json.dumps({"state":state,"route":route,"fieldPath":path,"occurrences":n,"action":"Map and validate actual source field, or explicitly classify its intentional nonpublication"})+"\n")
    assert observed_unknown==unknown and provider_count==reconciliation["profiles"]
    counts=defaultdict(Counter)
    scopes=defaultdict(Counter)
    state_set=set(states)
    county_state={}
    for state in states:
        for county in read(root/("reconciliation-"+state+".json"))["counties"]:
            assert county not in county_state
            county_state[county]=state
    with (out/"source-destination-record-exceptions.jsonl").open("w") as target:
        for dataset,meta in sorted(reconciliation["datasets"].items()):
            ledger=read(root/("reconciliation-source-"+dataset+".json"))
            assert ledger["dataset"]==dataset
            assert len({r["id"] for r in ledger["records"]})==len(ledger["records"])
            for row in ledger["records"]:
                status=row["status"]
                if status not in HELD:
                    continue
                counts[dataset][status]+=1
                source_state=row.get("sourceState")
                source_county=row.get("sourceCounty")
                verified_routes=row.get("routes",[])
                # Scope associations are evidence of routing, not proof of
                # actual browser rendering or provider ownership.
                has_state=source_state in state_set or source_county in county_state
                has_county=source_county in county_state
                has_provider=bool(verified_routes)
                scope_key=("provider" if has_provider else "no_provider")+("_county" if has_county else "_state" if has_state else "_no_source_geography")
                scopes[dataset][scope_key]+=1
                target.write(json.dumps({
                    "dataset":dataset,"sourceId":row["id"],"source":meta["source"],
                    "grain":meta["grain"],"status":status,"reason":row["reason"],
                    "sourceState":row.get("sourceState"),"sourceCounty":row.get("sourceCounty"),"sourceCountyReported":row.get("sourceCountyReported"),"sourceCountyBasis":row.get("sourceCountyBasis"),
                    "verifiedRoutes":row.get("routes",[]),"candidateRoutes":row.get("candidates",[]),
                    "destination":meta.get("destination"),"action":HELD[status],
                    "independentDelivery":{"sourceStateSupported":has_state,"sourceCountySupported":has_county,
                        "verifiedProviderSupported":has_provider,"scopeClassification":scope_key,
                        "associatedCounties":row.get("counties",[]),
                        "providerRouteStates":sorted({route["state"] for route in verified_routes}),
                        "deliveryStage":"reconciliation_projection_only","renderedVerified":False},
                },sort_keys=True)+"\n")
            for status in HELD:
                assert counts[dataset][status]==reconciliation["national"][dataset][status],(dataset,status)
    held=sum(sum(v.values()) for v in counts.values())
    for dataset,totals in counts.items():
        assert sum(scopes[dataset].values())==sum(totals.values()),dataset
    scope_totals=Counter()
    for values in scopes.values():scope_totals.update(values)
    assert sum(scope_totals.values())==held
    write(out/"independent-delivery-scope-summary.json",{
        "schemaVersion":1,"heldRecords":held,"totals":dict(scope_totals),"byDataset":{k:dict(v) for k,v in scopes.items()},
        "scope":"Non-overlapping classification of held source records by independently supported source geography and verified provider routes; not actual rendered delivery."
    })
    summary={
        "schemaVersion":1,"profiles":provider_count,"states":len(states),"counties":reconciliation["countyCount"],
        "definedPaths":len(declared),"observedPaths":sum(bool(mapped[k]) for k in declared),
        "mappedOccurrences":sum(mapped.values()),"reviewOccurrences":sum(unknown.values()),
        "heldSourceRecords":held,"heldByDataset":{k:dict(v) for k,v in counts.items()},"heldIndependentScopes":dict(scope_totals),
        "retainedDatasetInventory":len(inventory["datasets"]),"declaredDatabaseTables":len(inventory["tables"]),
        "staticEndpointDeclarations":len(inventory["endpoints"]),"dynamicDeclarations":len(inventory["dynamic"]),
        "stages":{"public_catalog":"verified by preceding build checks","public_field_projection":"accounted; unknowns explicitly reported",
                  "retained_relationships":"held rows individually queued",
                  "external_upstream_runtime":"not verified by this report",
                  "private_database_runtime":"not verified by this report",
                  "business_calculations":"not fully verified by this report",
                  "deployed_browser":"not verified by this report"},
    }
    write(out/"source-destination-exception-summary.json",summary)
    print("Source destination exceptions "+json.dumps({k:v for k,v in summary.items() if k!="heldByDataset"}))
    return summary

if __name__=="__main__":
    report(ROOT,OUT,read(Path("DATA_DISPLAY_MAPPING.json")))
