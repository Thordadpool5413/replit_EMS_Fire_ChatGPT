"""Promote the pinned national acquisition artifact, never infer new provider links."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
from promote_federal_acquisition import CONTRACT,HISTORY,GRANT,SNAPSHOT,FEMA,load,validate_packs,index,retain_existing,require
from acquire_fema_award_identity import atomic,digest
FILES={"afg-attempts.json":"ccb2644def0c416d131526f0873238ed5ebb0b9d3c641620c9a23cdb1defa618","afg-detail-candidate.json":"41d2ca98f1cfa3c99eafd0c5cd222c9ad945b7919078768c172686e7f4f56b53","contract-attempts.json":"c271917caa3adb0cee52f364a47efe0bc0647cf85f2a6f4358bebb4a849b070a","contract-detail-candidate.json":"a60e59c2abd1e6de9bae7a789cab3c8a6ec84b23990be7e0365191d6f9d25943","contract-transaction-candidate.json":"491d32df2a745117cd66e3f1f9dff53828857e48056e603f2fe6045713409664","national-acquisition-receipt.json":"90374f7e424d6b4cc9d64e7634b00740711f7fe6ac302874dd68454502f30a2b","transaction-attempts.json":"3210c90d842bb191faa6b40ea75e44aaed7033d398ea7bd7d6f389f7b9c75269"}
def promote(folder,apply=False):
    for name,expected in FILES.items():require(hashlib.sha256((folder/name).read_bytes()).hexdigest()==expected,"Pinned national artifact file checksum differs: "+name)
    c=load(folder/"contract-detail-candidate.json");h=load(folder/"contract-transaction-candidate.json");g=load(folder/"afg-detail-candidate.json");receipt=load(folder/"national-acquisition-receipt.json")
    require((digest(c),digest(h),digest(g))==(receipt["contractDigest"],receipt["historyDigest"],receipt["grantDigest"]),"National acquisition receipt differs")
    for path,new,field,key in [(CONTRACT,c,"records","id"),(HISTORY,h,"histories","awardId"),(GRANT,g,"records","sourceId")]:
        retain_existing(index(load(path)[field],key),index(new[field],key))
    closing=validate_packs(c,h,g,load(SNAPSHOT),json.loads(gzip.decompress(FEMA.read_bytes())))
    require(closing==receipt["closing"] and (closing["contractRecords"],closing["completeHistories"],closing["uniqueTransactions"],closing["grantRecords"])==(376,75,185,8),"National promotion counts differ")
    out={"workflowRun":47886203494,"artifactId":16091055107,"originalZipSha256":"ffa058754172aa0d3006d7436047ae49761540c9ccd69be842e526a5332421c2","receipt":receipt,"attempts":{name:load(folder/(name+"-attempts.json")) for name in ("contract","transaction","afg")},"sourceFilesSha256":FILES}
    if apply:
        for path,pack in [(CONTRACT,c),(HISTORY,h),(GRANT,g)]:atomic(path,pack)
        atomic(Path("docs/national-federal-source-promotion-2026-12-07.json"),out)
    print(json.dumps(closing,sort_keys=True))
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--artifact",type=Path,required=True);p.add_argument("--apply",action="store_true")
    a=p.parse_args();promote(a.artifact,a.apply)
