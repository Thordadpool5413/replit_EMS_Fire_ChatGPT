"""Rebuild and review measured coverage after the exact St Lucie identity correction."""
import json
import hashlib
from pathlib import Path
from subprocess import check_output
def read(p):return json.loads(Path(p).read_text())
def previous(p):return json.loads(check_output(["git","show","HEAD:"+p],text=True))
def main():
    old=previous("DATA_COVERAGE_REPORT.json");new=read("DATA_COVERAGE_REPORT.json")
    assert old["national"]["profiles"]==45580 and new["national"]["profiles"]==45579,"Unexpected national population change"
    assert set(old["states"])==set(new["states"]) and len(new["states"])==51
    assert all(new["states"][s]["profiles"]==old["states"][s]["profiles"]-(1 if s=="FL" else 0) for s in new["states"]),"Unreviewed state identity change"
    assert old["geography"]==new["geography"],"Unreviewed geographic population change"
    assert new["national"]["brief.equipment"]>=old["national"]["brief.equipment"]
    assert new["national"]["brief.funding"]>=old["national"]["brief.funding"]
    assert new["national"]["brief.procurement"]>=old["national"]["brief.procurement"]
    d=Path("artifacts/ems-territory-intelligence/dist/public/data/providers")
    g=read(d/"federal-afg-award-details.json");c=read(d/"federal-award-details.json")
    assert len(c["records"])==376 and len(g["records"])==8
    review=next(x for x in g["records"] if x["awardNumber"]=="EMW-2022-FG-03891")["reviewedPurchase"]
    assert review["opportunityDisposition"]=="exclude-grant-from-medical-pipeline" and review["status"]=="payment-reported"
    assert sum("transactionHistory" in x for x in c["records"])==75
    ledger=read(Path("generated-artifacts/provider-intelligence/source-destination-exception-summary.json"))
    report={"baseCommit":check_output(["git","rev-parse","HEAD"],text=True).strip(),"populationBefore":old["national"]["profiles"],"populationAfter":new["national"]["profiles"],"stateProfileDeltas":{s:new["states"][s]["profiles"]-old["states"][s]["profiles"] for s in new["states"] if old["states"][s]["profiles"]!=new["states"][s]["profiles"]},"nationalCoverageDifferences":{k:{"before":old["national"].get(k),"after":v} for k,v in new["national"].items() if old["national"].get(k)!=v},"changedStates":[s for s in new["states"] if old["states"][s]!=new["states"][s]],"heldSourceRecords":ledger["heldSourceRecords"],"heldByDataset":ledger["heldByDataset"],"definedPaths":ledger["definedPaths"],"observedPaths":ledger["observedPaths"],"contractDetails":len(c["records"]),"grantDetails":len(g["records"]),"validatedHistoricalPurchaseScope":review["scope"],"reports":{p:hashlib.sha256(Path(p).read_bytes()).hexdigest() for p in ("DATA_COVERAGE_REPORT.json","INTELLIGENCE_ELIGIBILITY_REPORT.json")}}
    Path("docs/federal-intelligence-coverage-reconciliation-2026-12-07.json").write_text(json.dumps(report,indent=2,sort_keys=True)+"\n")
    print(json.dumps(report,sort_keys=True))
if __name__=="__main__":main()
