"""Independently replay the exact resumable acquisition artifact before promotion.

REST histories and annual CSV actions remain separate native grains. The workflow
binds this replay to the original GitHub artifact metadata and exact acquisition
revision. The retained data is never replaced by a smaller or inferred pack.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
from acquire_contract_annual_archive import plan, archive_label
from acquire_federal_bulk_evidence import select_rows, filename, safe_url
from acquire_fema_award_identity import atomic, digest
from promote_federal_acquisition import CONTRACT,HISTORY,GRANT,SNAPSHOT,FEMA,DATA,load,index,retain_existing,validate_packs,require

RUN=48083300485
ARTIFACT=16178596126
HEAD="b78f8b9ba6f1a0a24c1d8ab64bbad7e91f1ea073"
ARTIFACT_DIGEST="sha256:1022f3df3d7b9fb3a6f85315d99e5f4014da46976abc346f74a39bd6c048659b"
HISTORY_DIGEST="f9366089be3fc8d37f18b55ffe25f317586e79a692c03db193c10e55188c1cef"
CHECKPOINT_DIGEST="0b5f1cbb0b2eae74ce4ec6597278b866bd4af338c2fde8f5e9866dd80cd959c4"
ANNUAL=DATA/"federal-contract-annual-source.json"
BUILD=DATA.parent/"federalAwardDetails.ts"
TEST=DATA.parent/"federalAwardDetails.test.ts"
OLD_ANNUAL_SHA="f225dcffd48637a89e986d61e6e9194b2ea378266fb2194ca3b1a2a109bcac05"
NEW_ANNUAL_SHA="080bb140cba0a51b5d75099d6781be17511454f384106b3e74332282d2425b63"

def exact_replacement(text, old, new):
    require(text.count(old)==1,"Expected exactly one previous edition assertion: "+old)
    return text.replace(old,new,1)


def sha_file(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda:f.read(1024*1024),b""):
            h.update(block)
    return h.hexdigest()

def verify_metadata(m):
    require(m["id"]==ARTIFACT and m["name"]=="resumable-contract-evidence" and m["expired"] is False and m["digest"]==ARTIFACT_DIGEST and m["workflow_run"]["id"]==RUN and m["workflow_run"]["head_sha"]==HEAD,"Acquisition artifact metadata differs")

def verify(folder,metadata,apply=False):
    verify_metadata(metadata)
    summary=load(folder/"contract-archive-summary.json")
    checkpoint=load(folder/"contract-acquisition-checkpoint.json")
    candidate=load(folder/"contract-rest-history-candidate.json")
    require(digest(candidate)==HISTORY_DIGEST==summary["historyCandidateDigest"],"Exact REST candidate digest differs")
    require(digest(checkpoint)==CHECKPOINT_DIGEST==summary["checkpointDigest"],"Exact checkpoint digest differs")
    require(checkpoint["sourceDigest"]==digest(load(SNAPSHOT)),"Retained award population changed")
    require((summary["retainedContracts"],summary["openingCompleteHistories"],summary["pendingHistories"],summary["newRestCompleteHistories"],summary["csvTransactions"],summary["attemptedArchives"])==(377,83,294,8,8,4),"Acquisition result counts differ")
    originals,details,old,pending,groups=plan()
    previous=index(old["histories"],"awardId")
    proposed=index(candidate["histories"],"awardId")
    require(len(previous)==83 and all(v["status"]=="retrieved" for v in previous.values()),"Current retained history changed; rebase promotion")
    retain_existing(previous,proposed)
    new=set(proposed)-set(previous)
    attempts=load(folder/"contract-rest-attempts.json")
    require(len(new)==8 and {a["awardId"] for a in attempts if a["status"]=="retrieved"}==new,"New history receipts differ")
    require(all(a["rows"]==proposed[a["awardId"]]["transactionRows"] for a in attempts if a["status"]=="retrieved"),"History row counts differ")
    counts=validate_packs(load(CONTRACT),candidate,load(GRANT),load(SNAPSHOT),json.loads(gzip.decompress(FEMA.read_bytes())))
    require(counts["completeHistories"]==91 and counts["histories"]==91,"Expected 91 complete validated histories")
    group_by_label={archive_label(g):g for g in groups}
    receipts=load(folder/"contract-archive-receipts.json")
    require(len(receipts)==4 and len({a["label"] for a in receipts})==4,"Archive receipts differ")
    replayed=[]
    for a in receipts:
        if a["status"]!="downloaded":
            continue
        group=group_by_label[a["label"]]
        code,name,year=group
        m=a["officialArchiveMetadata"]
        path=folder/filename(a["archive"])
        require(path.stat().st_size==a["archiveBytes"] and sha_file(path)==a["archiveSha256"],"Original ZIP checksum differs")
        require(safe_url(m["url"])==a["fileUrl"] and m["fiscal_year"]==year and m["agency_name"]==name and m["type"]=="contracts","Official archive metadata differs")
        manifest=load(folder/(a["label"]+"-manifest.json"))
        require(m in manifest["response"]["monthly_files"] and manifest["agency"]["toptier_code"]==code,"Official archive manifest differs")
        targets={k:{"piid":k.split("_")[2],"recipient":originals[k]["recipient"]} for k in groups[group]}
        rows,recount=select_rows(path,"contracts",targets,a)
        require(recount==a["csvCounts"],"Original ZIP scan counts differ")
        replayed.extend({"fiscalYear":year,"agencyCode":code,**r} for r in rows)
    annual=load(folder/"contract-annual-observations.json")
    require(annual["schemaVersion"]==1 and annual["source"]=="USAspending official CSV","Invalid annual candidate")
    observed=index(annual["records"],"nativeTransactionKey")
    require(len(observed)==8 and index(replayed,"nativeTransactionKey")==observed,"Original annual CSV replay differs")
    retained=load(ANNUAL)
    require(retained["schemaVersion"]==1 and retained["source"]==annual["source"],"Invalid retained annual pack")
    prior_csv=index(retained["records"],"nativeTransactionKey")
    combined=dict(prior_csv)
    for key,r in observed.items():
        if key in combined:
            require(combined[key]["values"]==r["values"] and combined[key]["awardId"]==r["awardId"],"Conflicting native annual transaction")
        else:
            combined[key]=r
    retain_existing(prior_csv,combined)
    receipt={"workflowRun":RUN,"artifactId":ARTIFACT,"artifactDigest":ARTIFACT_DIGEST,"acquisitionHead":HEAD,"checkpointDigest":CHECKPOINT_DIGEST,"historyCandidateDigest":HISTORY_DIGEST,"openingCompleteHistories":83,"completeHistories":counts["completeHistories"],"newCompleteHistories":8,"nativeRestTransactions":counts["uniqueTransactions"],"annualCsvObservationsReplayed":len(observed),"newAnnualCsvObservations":len(combined)-len(prior_csv),"retainedAnnualCsvObservations":len(combined),"archiveReceipts":receipts,"newProviderRelationships":0,"newActiveOpportunities":0,"scope":"Verified historical native records only; no production or live opportunity certification."}
    combined_pack={**retained,"records":[combined[k] for k in sorted(combined)]}
    require(sha_file(ANNUAL)==OLD_ANNUAL_SHA,"Previously approved annual file differs")
    annual_bytes=(json.dumps(combined_pack,indent=2,sort_keys=True)+"\n").encode("utf-8")
    require(hashlib.sha256(annual_bytes).hexdigest()==NEW_ANNUAL_SHA,"Independently replayed annual edition checksum differs")
    require((counts["completeHistories"],len(combined),counts["uniqueTransactions"])==(91,10,202),"Verified promotion counts changed")
    build=exact_replacement(BUILD.read_text(encoding="utf-8"),OLD_ANNUAL_SHA,NEW_ANNUAL_SHA)
    test=exact_replacement(TEST.read_text(encoding="utf-8"),"assert.equal(all.length,2);","assert.equal(all.length,10);")
    test=exact_replacement(test,"r.transactionHistory?.status==='retrieved').length,83);","r.transactionHistory?.status==='retrieved').length,91);")
    receipt["annualSourceSha256"]=NEW_ANNUAL_SHA
    receipt["previousAnnualSourceSha256"]=OLD_ANNUAL_SHA
    if apply:
        atomic(HISTORY,candidate)
        atomic(ANNUAL,combined_pack)
        require(sha_file(ANNUAL)==NEW_ANNUAL_SHA,"Written annual source differs")
        BUILD.write_text(build,encoding="utf-8")
        TEST.write_text(test,encoding="utf-8")
        receipt["restSourceSha256"]=sha_file(HISTORY)
        atomic(Path("docs/contract-resumable-promotion-20261208.json"),receipt)
    print(json.dumps(receipt,sort_keys=True))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--artifact",type=Path,required=True)
    p.add_argument("--metadata",type=Path,required=True)
    p.add_argument("--apply",action="store_true")
    a=p.parse_args()
    verify(a.artifact,load(a.metadata),a.apply)
