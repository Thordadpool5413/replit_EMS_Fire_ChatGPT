"""Verify the retained Washington rate edition against actual built profile and geographic associations."""
import argparse
import json
from collections import Counter
from pathlib import Path

def read(p):
    return json.loads(p.read_text(encoding="utf-8"))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--ledger-dir",type=Path,required=True)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    root=Path("artifacts/ems-territory-intelligence/dist/public/data/providers")
    original=read(Path("research/financial-intelligence/wa-ground-ambulance-locally-set-rates-2026-12-02.json"))
    shard=read(root/"wa-ambulance-rates.json")
    audit=read(root/"wa-ambulance-rate-reconciliation.json")
    facts=read(root/"eligibility-facts-WA.json")
    ledger=read(args.ledger_dir/"WA.json")
    report=read(Path("INTELLIGENCE_ELIGIBILITY_REPORT.json"))
    directory=read(root/"WA.json")
    census=read(Path("scripts/fixtures/census-2026-county-identities.json"))
    known_counties={x["GEOID"] for x in census["counties"] if x["USPS"]=="WA"}
    key=lambda r:r["ref"]["source"]+"/"+r["ref"]["id"]
    routes={key(r):r for r in directory}
    assert len(routes)==len(directory)
    assert original["count"]==len(original["rows"])==audit["sourceRows"]==len(audit["audit"])==643
    assert shard["sourceUrl"]==original["sourceUrl"]
    assert shard["observedOn"]==original["observedOn"]
    by_source={}
    index={}
    for route,f in facts.items():
        for npi in f["billingNpis"]:
            index.setdefault(npi,set()).add(route)
    county_counts=Counter()
    county_profiles=Counter()
    rate_types=Counter()
    metric="waLocallySetAmbulanceRates"
    for route,rows in shard["byProfile"].items():
        assert route in routes and route in facts and rows
        row=routes[route]
        assert row["ref"]["state"]=="WA"
        counties={row["county"]} if row["county"] else set()
        counties.update(x["county"] for x in row.get("otherPlaces",[]))
        assert counties<=known_counties
        for county in counties:
            county_profiles[county]+=1
            county_counts[county]+=len(rows)
        assert facts[route]["waAmbulanceRateRows"]==len(rows)
        for rate in rows:
            ordinal=rate["sourceRow"]
            assert 1<=ordinal<=643 and ordinal not in by_source
            assert {k:v for k,v in rate.items() if k!="sourceRow"}==original["rows"][ordinal-1]
            assert index[rate["gaso_npi"]]=={route},(ordinal,route)
            by_source[ordinal]=route
            rate_types[rate["rate_type"]]+=1
    counts=Counter()
    seen=set()
    for item in audit["audit"]:
        ordinal=item["sourceRow"]
        assert 1<=ordinal<=643 and ordinal not in seen
        seen.add(ordinal)
        assert item["npi"]==original["rows"][ordinal-1]["gaso_npi"]
        status=item["disposition"]
        assert status in {"mapped_exact_gaso_npi","hold_invalid_npi","hold_multiple_routes","hold_no_exact_gaso_npi"}
        counts[status]+=1
        if status=="mapped_exact_gaso_npi":
            assert item["candidates"]==[by_source[ordinal]]
        else:
            assert ordinal not in by_source
    assert len(by_source)==counts["mapped_exact_gaso_npi"] and by_source
    assert seen==set(range(1,644))
    def total(m):
        return sum(m[k] for k in ("presentDocumented","presentProvisional","presentUnknown","presentConflict","presentOutside"))
    assert total(report["national"]["metrics"][metric])==total(report["states"]["WA"]["metrics"][metric])==len(shard["byProfile"])
    cols=report["countyColumns"]
    indices=[cols.index(metric+"."+c) for c in ("presentDocumented","presentProvisional","presentUnknown","presentConflict","presentOutside")]
    for county,row in report["counties"].items():
        assert sum(row[i] for i in indices)==county_profiles[county]
    for state,area in report["states"].items():
        if state!="WA":assert total(area["metrics"][metric])==0
    assert sum(metric in e["presentMetrics"] for e in ledger.values())==len(shard["byProfile"])
    result={"sourceRows":643,"mappedRows":len(by_source),"mappedProfiles":len(shard["byProfile"]),"dispositions":dict(counts),
            "mappedRateTypes":dict(rate_types),"directoryCountyAssociations":dict(county_profiles),"countyRowCountsNonadditive":dict(county_counts),
            "limitations":"Rates remain source-reported local/contracted amounts, not payments or independently verified contract operator identities. Built source-to-profile reconciliation only; live deployment not established."}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n",encoding="utf-8")
    print(json.dumps(result,indent=2))
if __name__=="__main__":
    main()
