"""Independently reconcile both source roles against exact built provider identities."""
import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

def valid_npi(value):
    if not isinstance(value,str) or len(value)!=10 or not value.isascii() or not value.isdigit():
        return False
    digits=[int(v) for v in "80840"+value]
    return sum((2*d-9 if 2*d>9 else 2*d) if i%2 else d for i,d in enumerate(digits))%10==0

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    directory=Path("artifacts/ems-territory-intelligence/dist/public/data/providers")
    source=read(Path("research/financial-intelligence/wa-ground-ambulance-locally-set-rates-2026-12-02.json"))
    shard=read(directory/"wa-ambulance-rates.json")
    audit=read(directory/"wa-ambulance-rate-reconciliation.json")
    facts=read(directory/"eligibility-facts-WA.json")
    routes={r["ref"]["source"]+"/"+r["ref"]["id"]:r for r in read(directory/"WA.json")}
    index=defaultdict(set)
    for route,f in facts.items():
        assert route in routes and routes[route]["ref"]["state"]=="WA"
        for npi in f["billingNpis"]:
            if valid_npi(npi):index[npi].add(route)
    assert shard["schemaVersion"]==2 and source["count"]==643
    assert shard["sourceUrl"]==source["sourceUrl"] and shard["observedOn"]==source["observedOn"]
    owner_expected=defaultdict(list)
    contractor_expected=defaultdict(list)
    dispositions=Counter()
    expected_audit=[]
    for i,row in enumerate(source["rows"],1):
        owner_candidates=sorted(index.get(row["gaso_npi"],set()))
        owner=owner_candidates[0] if valid_npi(row["gaso_npi"]) and len(owner_candidates)==1 else None
        record={**row,"sourceRow":i}
        if owner:owner_expected[owner].append(record)
        if row["rate_type"]!="contract1":continue
        npi=row.get("contracted_ambulance_provider")
        candidates=sorted(index.get(npi,set()))
        if not valid_npi(npi):status="hold_invalid_contractor_npi"
        elif len(candidates)>1:status="hold_multiple_contractor_routes"
        elif not candidates:status="hold_no_exact_contractor_npi"
        elif candidates[0]==owner:status="same_rate_setting_profile"
        else:
            status="mapped_exact_contractor_npi"
            entry={"row":record}
            if owner:entry["rateSettingProfile"]=owner
            contractor_expected[candidates[0]].append(entry)
        item={"sourceRow":i,"npi":npi,"disposition":status,"candidates":candidates}
        if owner:item["rateSettingProfile"]=owner
        expected_audit.append(item)
        dispositions[status]+=1
    assert len(expected_audit)==101 and audit["contractorAudit"]==expected_audit
    assert shard["byProfile"]==dict(owner_expected),"Existing rate ownership changed"
    assert shard["byContractorProfile"]==dict(contractor_expected)
    assert sum(len(x) for x in owner_expected.values())==337
    assert len(owner_expected)==114
    assert contractor_expected
    county_counts=Counter()
    for route,row in routes.items():
        count=len(contractor_expected.get(route,[]))
        assert facts[route]["waContractorRows"]==count
        if not count:continue
        counties={p["county"] for p in row.get("otherPlaces",[])}
        if row["county"]:counties.add(row["county"])
        county_counts.update(counties)
    coverage=read(directory/"coverage-WA.json")
    assert coverage["WA"]["waContractor"]==len(contractor_expected)
    for county,count in coverage.items():
        if county!="WA":assert count["waContractor"]==county_counts[county]
    national=read(directory/"clinical-coverage-national.json")
    assert national["national"]["waContractor"]==national["states"]["WA"]["waContractor"]==len(contractor_expected)
    assert all(s["waContractor"]==0 for st,s in national["states"].items() if st!="WA")
    result={"sourceRows":643,"contractRows":101,"unchangedOwnerRecords":337,"unchangedOwnerProfiles":114,
            "contractorRecords":sum(len(v) for v in contractor_expected.values()),"contractorProfiles":len(contractor_expected),
            "contractorDispositions":dict(dispositions),"directoryCountyAssociations":dict(county_counts),
            "limitations":"Source-reported contractor roles, not current contracts, own rates, paid claims or verified service areas."}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n",encoding="utf-8")
    print(json.dumps(result,indent=2))
if __name__=="__main__":
    main()
