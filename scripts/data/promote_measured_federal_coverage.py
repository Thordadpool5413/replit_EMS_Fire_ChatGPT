"""Promote exact built reports from a retained artifact, not a passing-CI claim."""
import hashlib,json,sys,subprocess
from pathlib import Path
SOURCE="3c9663c7424832a10280cb441af68d25324ec509"
ALLOWED={
".github/workflows/federal-bulk-acquisition.yml",
".github/workflows/federal-intelligence-coverage-reconciliation.yml",
".github/workflows/federal-measured-coverage-report-promotion.yml",
"artifacts/ems-territory-intelligence/build/data/federal-award-geography-conflicts.json",
"artifacts/ems-territory-intelligence/build/federalAwardDetails.test.ts",
"artifacts/ems-territory-intelligence/build/federalAwardDetails.ts",
"artifacts/ems-territory-intelligence/src/components/RetainedFederalAwardDetail.tsx",
"artifacts/ems-territory-intelligence/src/services/retainedFederalAwardDetail.ts",
"docs/federal-bulk-acquisition-2026-12-07.md",
"scripts/data/acquire_federal_bulk_evidence.py",
"scripts/data/test_acquire_federal_bulk_evidence.py",
"scripts/data/validate_national_reconciliation.py",
"scripts/data/promote_measured_federal_coverage.py"}
FILES={"DATA_COVERAGE_REPORT.json":"19b7be0c2f02417ae83ea6b7a8f33e0aa29cd6698308e03bdc2ffc9712583bb1","INTELLIGENCE_ELIGIBILITY_REPORT.json":"f8cad9ff0b489c465092ea111c2f935b5e3f4e75b42828f8698c85b556264656"}
def main(folder):
    changed=set(subprocess.check_output(["git","diff","--name-only",SOURCE,"HEAD"],text=True).splitlines())
    assert changed<=ALLOWED,("Source population changed; rebuild instead",sorted(changed-ALLOWED))
    raw={name:(folder/name).read_bytes() for name in FILES}
    assert all(hashlib.sha256(raw[n]).hexdigest()==h for n,h in FILES.items()),"Original artifact digest differs"
    c=json.loads(raw["DATA_COVERAGE_REPORT.json"]);e=json.loads(raw["INTELLIGENCE_ELIGIBILITY_REPORT.json"])
    old=json.loads(Path("DATA_COVERAGE_REPORT.json").read_text())
    assert old["national"]["profiles"]==45580 and c["national"]["profiles"]==45579
    assert set(old["states"])==set(c["states"]) and len(c["states"])==51
    assert all(c["states"][s]["profiles"]==old["states"][s]["profiles"]-(1 if s=="FL" else 0) for s in c["states"])
    assert old["geography"]==c["geography"]
    assert c["national"]["profiles"]==e["national"]["profiles"] and e["coverageSha256"]==FILES["DATA_COVERAGE_REPORT.json"]
    assert e["sourceRouteCount"]==70553
    changes={k:{"before":old["national"].get(k),"after":v} for k,v in c["national"].items() if old["national"].get(k)!=v}
    for n,content in raw.items():Path(n).write_bytes(content)
    receipt={"sourceBuildCommit":SOURCE,"artifactId":16090327102,"workflowRun":47887091251,"sourceReportDigests":FILES,"reviewedSourceChanges":sorted(changed),"nationalMeasuredDifferences":changes,"sourceRoutes":e["sourceRouteCount"],"fullApplicationVerified":False,"nationalExceptionRecountVerified":False,"productionVerified":False,"scope":"Exact generated reports retained. Original build reached source validation but failed its older FEMA assertion. Subsequent validator correction requires full exact-revision CI. No gate disabled."}
    Path("docs/federal-measured-coverage-promotion-2026-12-07.json").write_text(json.dumps(receipt,indent=2,sort_keys=True)+"\n")
    print(json.dumps(receipt,sort_keys=True))
if __name__=="__main__":main(Path(sys.argv[1]))
