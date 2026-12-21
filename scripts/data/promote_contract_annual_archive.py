"""Independently promote exact original REST and annual contract acquisition receipts."""
import csv, gzip, hashlib, io, json, sys, zipfile
from pathlib import Path
from promote_federal_acquisition import CONTRACT,HISTORY,GRANT,SNAPSHOT,FEMA,DATA,load,index,retain_existing,validate_packs,require
from acquire_fema_award_identity import atomic,digest
HASHES={"contract-rest-history-candidate.json":"0f45022d542a14b7102499d8b6800b92394cf8bd74b99dbbed754328935822c3","contract-annual-observations.json":"f225dcffd48637a89e986d61e6e9194b2ea378266fb2194ca3b1a2a109bcac05","contract-archive-receipts.json":"1b16826adab1b4d62d6c2b88ddcaacf07d2d5053fb43fc89798f379275f156e0","contract-archive-summary.json":"0f7b07a6e55d75fb42ec359aa8b38171e43fe3e6571c3950a9666fea192651c2","contract-rest-attempts.json":"4b3dbcf2ca842e6b13f5e11ab79efd7a1509e853228b64f003ac5979e1d72cfa"}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main(folder):
    for n,h in HASHES.items():require(sha(folder/n)==h,"Pinned candidate differs: "+n)
    history=load(folder/"contract-rest-history-candidate.json")
    previous=load(HISTORY);retain_existing(index(previous["histories"],"awardId"),index(history["histories"],"awardId"))
    counts=validate_packs(load(CONTRACT),history,load(GRANT),load(SNAPSHOT),json.loads(gzip.decompress(FEMA.read_bytes())))
    require(counts["completeHistories"]==83 and counts["uniqueTransactions"]==193,"Unexpected exact history population")
    summary=load(folder/"contract-archive-summary.json");require(digest(history)==summary["historyCandidateDigest"],"REST history receipt differs")
    pack=load(folder/"contract-annual-observations.json")
    require(pack["schemaVersion"]==1 and pack["source"]=="USAspending official CSV" and len(pack["records"])==2,"Archive candidate differs")
    receipts=load(folder/"contract-archive-receipts.json")
    archives={x["archiveSha256"]:x for x in receipts};require(len(archives)==4,"Archive count differs")
    for a in archives.values():require(sha(folder/a["archive"])==a["archiveSha256"],"Original archive changed")
    originals=index(load(CONTRACT)["records"],"id");seen=set()
    for r in pack["records"]:
        s=r["source"];v=r["values"];a=archives[s["archiveSha256"]];o=originals[r["awardId"]]["payload"]
        require(r["nativeTransactionKey"] not in seen and r["nativeTransactionKey"]==v["contract_transaction_unique_key"] and r["awardId"]==v["contract_award_unique_key"] and o["awarding_agency"]["toptier_agency"]["code"]==r["agencyCode"] and s["fileUrl"]==a["fileUrl"] and r["fiscalYear"]==a["officialArchiveMetadata"]["fiscal_year"],"Archive context differs")
        with zipfile.ZipFile(folder/a["archive"]) as z,z.open(s["member"]) as raw:
            rows=csv.DictReader(io.TextIOWrapper(raw,encoding="utf-8-sig",newline=""))
            original=next((row for line,row in enumerate(rows,2) if line==s["csvLine"]),None)
            require(original and all(original[k]==value for k,value in v.items()),"Original CSV row differs")
        seen.add(r["nativeTransactionKey"])
    HISTORY.write_bytes((folder/"contract-rest-history-candidate.json").read_bytes())
    (DATA/"federal-contract-annual-source.json").write_bytes((folder/"contract-annual-observations.json").read_bytes())
    atomic(Path("docs/contract-annual-source-promotion-20261207.json"),{"workflowRun":47990819840,"artifactId":16135789778,"originalArtifactSha256":"af43d81f1d23a20cbab1eeb51a17a481e5dbd6f2d02856c2a5d4fa8a5a98e393","sourceFileHashes":HASHES,"archiveReceipts":receipts,"completeHistories":83,"nativeRestTransactions":193,"annualCsvObservations":2,"newCompleteHistories":8,"providerRelationshipsClosed":0,"activeOpportunitiesQualified":0})
    print(json.dumps(counts,sort_keys=True))
if __name__=="__main__":main(Path(sys.argv[1]))
