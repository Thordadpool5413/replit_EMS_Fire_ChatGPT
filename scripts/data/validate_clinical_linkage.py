"""Validate actual per-profile clinical linkage and geographic rollups against retained evidence."""
import argparse
import json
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
    census=read(Path("scripts/fixtures/census-2026-county-identities.json"))
    counties={x["GEOID"]:x["USPS"] for x in census["counties"]}
    summary=read(d/"clinical-coverage-national.json")
    states=summary["states"]
    assert len(states)==51
    national=Counter()
    unique_directors=set()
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
            assert len(categories)==len(set(categories)) and set(categories)<=set(state_totals)-{'profiles','unassigned'},(state,route)
            assert all((k in categories)==v for k,v in flags.items()),(state,route)
            for k,v in {'organizationBillingIdentity':bool(f['billingNpis']),'officialEnrollment':f.get('officialEnrollmentRows',0)>0,'officialMoCredential':f.get('officialMoCredentialRows',0)>0,'waRates':f.get('waAmbulanceRateRows',0)>0,'waContractor':f.get('waContractorRows',0)>0}.items():
                assert (k in categories)==v,(state,route,k)
            places={p["county"] for p in row.get("otherPlaces",[])}
            if row["county"]:places.add(row["county"])
            assert places<=expected_counties
            for area in places|{state}:
                totals[area]["profiles"]+=1
                for k in categories:totals[area][k]+=1
                if not places:totals[area]['unassigned']+=1
        for area,counts in totals.items():
            assert all(counts[k]==coverage[area][k] for k in coverage[area] if k!='unassigned'),(state,area)
        assert all(state_totals[k]==totals[state][k] for k in state_totals if k!='unassigned'),state
        national.update(totals[state])
    assert county_count==3144
    assert all(national[k]==summary["national"][k] for k in summary['national'] if k!='unassigned')
    result={"national":dict(national),"states":len(states),"counties":county_count,"distinctLinkedPhysicianNpis":len(unique_directors),
            "linkedNpisWithCmsRecord":len(unique_directors&set(cms)),"physicianCmsYear":first["year"],
            "limitations":"Evidence presence only. No inference of physician-specific agency claims or outcomes, and no live production verification."}
    if args.output:
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print(json.dumps(result,indent=2))
if __name__=="__main__":
    main()
