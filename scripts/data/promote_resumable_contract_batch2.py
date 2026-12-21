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

RUN=48085185734
ARTIFACT=16178666837
HEAD="52c77a5d31ce26123fc210c6bd46e690418974fb"
ARTIFACT_DIGEST="sha256:5bb91aad4b00ef153cd0aae2c7aeed260c278681da0b63525dc04d311dc311d8"
HISTORY_DIGEST="5b3f60b15e0ee4ee1496a39d15d6c7d1c7efe52597acdd3b32f205096c22079f"
CHECKPOINT_DIGEST="9efc98b7c84833ea67ce0cd48ab6e7c0b5075d9d63f57e960218e433cbb059db"
ANNUAL=DATA/"federal-contract-annual-source.json"
BUILD=DATA.parent/"federalAwardDetails.ts"
TEST=DATA.parent/"federalAwardDetails.test.ts"
OLD_ANNUAL_SHA="080bb140cba0a51b5d75099d6781be17511454f384106b3e74332282d2425b63"
OLD_REST_SHA="568f5372cdfe621abc04404eb35acd820e83ae2d48838429a15a7cbdeeb86ff5"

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
    require(m["id"]==ARTIFACT and m["name"]=="next-resumable-contract-evidence" and m["expired"] is False and m["digest"]==ARTIFACT_DIGEST and m["workflow_run"]["id"]==RUN and m["workflow_run"]["head_sha"]==HEAD,"Acquisition artifact metadata differs")

def verify(folder,metadata,apply=False):
    verify_metadata(metadata)
    summary=load(folder/"contract-archive-summary.json")
    checkpoint=load(folder/"contract-acquisition-checkpoint.json")
    candidate=load(folder/"contract-rest-history-candidate.json")
    require(digest(candidate)==HISTORY_DIGEST==summary["historyCandidateDigest"],"Exact REST candidate digest differs")
    require(digest(checkpoint)==CHECKPOINT_DIGEST==summary["checkpointDigest"],"Exact checkpoint digest differs")
    require(checkpoint["sourceDigest"]==digest(load(SNAPSHOT)),"Retained award population changed")
    require((summary["retainedContracts"],summary["openingCompleteHistories"],summary["pendingHistories"],summary["newRestCompleteHistories"],summary["csvTransactions"],summary["attemptedArchives"])==(377,91,286,8,16,4),"Acquisition result counts differ")
    originals,details,old,pending,groups=plan()
    previous=index(old["histories"],"awardId")
    proposed=index(candidate["histories"],"awardId")
    require(len(previous)==91 and all(v["status"]=="retrieved" for v in previous.values()),"Current retained history changed; rebase promotion")
    retain_existing(previous,proposed)
    new=set(proposed)-set(previous)
    attempts=load(folder/"contract-rest-attempts.json")
    require(len(new)==8 and {a["awardId"] for a in attempts if a["status"]=="retrieved"}==new,"New history receipts differ")
    require(all(a["rows"]==proposed[a["awardId"]]["transactionRows"] for a in attempts if a["status"]=="retrieved"),"History row counts differ")
    counts=validate_packs(load(CONTRACT),candidate,load(GRANT),load(SNAPSHOT),json.loads(gzip.decompress(FEMA.read_bytes())))
    require(counts["completeHistories"]==99 and counts["histories"]==99,"Expected 99 complete validated histories")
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
    require(len(observed)==16 and index(replayed,"nativeTransactionKey")==observed,"Original annual CSV replay differs")
    retained=load(ANNUAL)
    require(retained["schemaVersion"]==1 and retained["source"]==annual["source"],"Invalid retained annual pack")
    prior_csv=index(retained["records"],"nativeTransactionKey")
    require(len(prior_csv)==10,"Unexpected retained annual population")
    combined=dict(prior_csv)
    for key,r in observed.items():
        if key in combined:
            require(combined[key]["values"]==r["values"] and combined[key]["awardId"]==r["awardId"],"Conflicting native annual transaction")
        else:
            combined[key]=r
    retain_existing(prior_csv,combined)
    receipt={"workflowRun":RUN,"artifactId":ARTIFACT,"artifactDigest":ARTIFACT_DIGEST,"acquisitionHead":HEAD,"checkpointDigest":CHECKPOINT_DIGEST,"historyCandidateDigest":HISTORY_DIGEST,"openingCompleteHistories":91,"completeHistories":counts["completeHistories"],"newCompleteHistories":8,"nativeRestTransactions":counts["uniqueTransactions"],"annualCsvObservationsReplayed":len(observed),"newAnnualCsvObservations":len(combined)-len(prior_csv),"retainedAnnualCsvObservations":len(combined),"archiveReceipts":receipts,"newProviderRelationships":0,"newActiveOpportunities":0,"scope":"Verified historical native records only; no production or live opportunity certification."}
    combined_pack={**retained,"records":[combined[k] for k in sorted(combined)]}
    require(sha_file(ANNUAL)==OLD_ANNUAL_SHA,"Previously approved annual file differs")
    annual_bytes=(json.dumps(combined_pack,indent=2,sort_keys=True)+"\n").encode("utf-8")
    require(sha_file(HISTORY)==OLD_REST_SHA,"Previously approved REST file differs")
    new_annual_sha=hashlib.sha256(annual_bytes).hexdigest()
    require((counts["completeHistories"],len(combined),counts["uniqueTransactions"])==(99,26,212),"Independently replayed promotion counts changed")
    require(new_annual_sha=="07af26a1f621a708397c72bd8c6ff6254f3b8a2d660a8021fa1de574d22d3ae6","Independently replayed annual edition checksum differs")
    rest_bytes=(json.dumps(candidate,indent=2,sort_keys=True)+"\n").encode("utf-8")
    require(hashlib.sha256(rest_bytes).hexdigest()=="7bf9def38643bbb50577ec9312bd502e032d598ef4edd5c64db4e0b8c2714e4d","Independently replayed REST edition checksum differs")
    held_ids={r["id"] for r in load(DATA/"federal-award-geography-conflicts.json")["records"]}
    admitted_ids={r["id"] for r in load(CONTRACT)["records"]}
    require(not held_ids&admitted_ids and all(r["awardId"] in held_ids|admitted_ids for r in combined.values()),"Annual archive row has no exact retained award identity")
    receipt["heldAnnualObservations"]=sum(r["awardId"] in held_ids for r in combined.values())
    receipt["admittedAnnualObservations"]=len(combined)-receipt["heldAnnualObservations"]
    require(receipt["heldAnnualObservations"]>0,"Expected original held county conflict archive evidence")
    build=exact_replacement(BUILD.read_text(encoding="utf-8"),OLD_ANNUAL_SHA,new_annual_sha)
    test=exact_replacement(TEST.read_text(encoding="utf-8"),"assert.equal(all.length,10);",f"assert.equal(all.length,{len(combined)});")
    test=exact_replacement(test,"r.transactionHistory?.status==='retrieved').length,91);","r.transactionHistory?.status==='retrieved').length,99);")
    receipt["annualSourceSha256"]=new_annual_sha
    receipt["previousAnnualSourceSha256"]=OLD_ANNUAL_SHA
    if apply:
        atomic(HISTORY,candidate)
        atomic(ANNUAL,combined_pack)
        require(sha_file(ANNUAL)==new_annual_sha,"Written annual source differs")
        BUILD.write_text(build,encoding="utf-8")
        TEST.write_text(test,encoding="utf-8")
        receipt["restSourceSha256"]=sha_file(HISTORY)
        atomic(Path("docs/contract-resumable-promotion-batch2-20261208.json"),receipt)
    print(json.dumps(receipt,sort_keys=True))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--artifact",type=Path,required=True)
    p.add_argument("--metadata",type=Path,required=True)
    p.add_argument("--apply",action="store_true")
    a=p.parse_args()
    verify(a.artifact,load(a.metadata),a.apply)
