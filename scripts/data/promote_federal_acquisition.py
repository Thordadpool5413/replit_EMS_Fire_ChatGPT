"""Validate and promote acquired federal source packs without changing identities."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
from acquire_fema_award_identity import atomic, digest
from acquire_federal_award_details import worklist,check_detail,native_url,TRANSACTIONS
from acquire_federal_afg_details import validate_direct

APP=Path("artifacts/ems-territory-intelligence")
DATA=APP/"build/data"
CONTRACT=DATA/"federal-award-detail-source.json"
HISTORY=DATA/"federal-award-transaction-source.json"
GRANT=DATA/"federal-afg-award-detail-source.json"
SNAPSHOT=APP/"public/data/national-aed-procurement.json"
FEMA=DATA/"department-awards.json.gz"
FILES={"contract-detail-candidate.json":"9d7f7a3b4ddfb604c57aeeab87ef1aeb943f3a0f6a9fae8b7daa72844c4b4c70","contract-transaction-candidate.json":"c113eb880da6ebfa4e1225436c7d35de11cdbef7a294c3573b5adf30eb3f071b","afg-detail-candidate.json":"41d2ca98f1cfa3c99eafd0c5cd222c9ad945b7919078768c172686e7f4f56b53","contract-detail-receipt.json":"f38ea0949cb93f58b909f0c53afb863f3ab55689699aa0bcea65217c6e293c88","afg-detail-receipt.json":"8bbbc997c4aabb8df505bd3d66d6d2c940e2ad7dc929812f8dca3f6462af901a"}
def load(path):return json.loads(path.read_text(encoding="utf-8"))
def require(ok,message):
    if not ok:raise ValueError(message)
def index(rows,key):
    result={}
    for row in rows:
        k=row[key]
        require(isinstance(k,str) and k and k not in result,"Duplicate or invalid "+key)
        result[k]=row
    return result
def retain_existing(old,new):
    require(all(k in new and digest(v)==digest(new[k]) for k,v in old.items()),"Previously retained record changed or missing")
def validate_packs(contract,history,grant,snapshot,fema):
    for pack in (contract,history,grant):require(pack.get("schemaVersion")==1 and pack.get("source")=="USAspending","Invalid source edition")
    originals=worklist(snapshot)
    contracts=index(contract["records"],"id")
    for k,v in contracts.items():
        require(k in originals and v["sourceUrl"]==native_url(k),"Unbound contract")
        check_detail(v["payload"],originals[k])
    histories=index(history["histories"],"awardId");tx_ids=set()
    for k,v in histories.items():
        require(k in contracts and v["endpoint"]==TRANSACTIONS and v["status"] in ("retrieved","partial_page_cap"),"Unbound history")
        pages=v["pages"]
        require(1<=len(pages)<=20 and digest(pages)==v["payloadSha256"],"History checksum or page limit")
        n=0
        for i,page in enumerate(pages,1):
            meta=page["page_metadata"];rows=page["results"]
            require(meta["page"]==i and type(meta["hasNext"]) is bool and meta["hasNext"]==(i<len(pages) or v["status"]=="partial_page_cap") and len(rows)<=100,"Invalid history page")
            for tx in rows:
                tid=tx["id"];amount=tx["federal_action_obligation"]
                require(isinstance(tid,str) and tid.startswith("CONT_TX_") and tid not in tx_ids and (amount is None or type(amount) in (float,int) and -1e12<=amount<=1e12),"Invalid or duplicate transaction")
                tx_ids.add(tid);n+=1
        require(n==v["transactionRows"],"Transaction count mismatch")
    original_grants=index(fema["records"],"id")
    grants=index(grant["records"],"sourceId");native=set()
    for k,v in grants.items():
        rid=k.rsplit("/",1)[-1];original=original_grants.get(rid)
        require(original and original["programName"]=="Assistance to Firefighters Grants","Missing original FEMA row")
        item={"femaAwardNumber":original["awardNumber"],"femaRecipient":original["vendorName"],"sourceState":original["vendorState"]}
        identifier=validate_direct(v["payload"],item)
        require(identifier not in native and v["sourceUrl"]=="https://api.usaspending.gov/api/v2/awards/"+identifier+"/" and v["femaSourceUrl"]=="https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/"+rid and v["femaAwardNumber"]==original["awardNumber"] and v["sourceState"]==original["vendorState"] and v["exceptionClosed"] is False and v["operatingProviderVerified"] is False,"Invalid FEMA source relationship")
        native.add(identifier)
    return {"contractRecords":len(contracts),"sourceContractPopulation":len(originals),"completeHistories":sum(v["status"]=="retrieved" for v in histories.values()),"histories":len(histories),"uniqueTransactions":len(tx_ids),"grantRecords":len(grants),"providerRelationshipsClosed":0}
def promote(folder,apply=False):
    for name,expected in FILES.items():require(hashlib.sha256((folder/name).read_bytes()).hexdigest()==expected,"Pinned artifact file checksum differs: "+name)
    c=load(folder/"contract-detail-candidate.json");h=load(folder/"contract-transaction-candidate.json");g=load(folder/"afg-detail-candidate.json")
    cr=load(folder/"contract-detail-receipt.json");gr=load(folder/"afg-detail-receipt.json")
    require(digest(c)==cr["sourcePackDigest"] and digest(g)==gr["sourcePackDigest"] and h["histories"]==cr["transactionHistories"],"Receipt mismatch")
    for path,new,field,key in [(CONTRACT,c,"records","id"),(HISTORY,h,"histories","awardId"),(GRANT,g,"records","sourceId")]:
        retain_existing(index(load(path)[field],key),index(new[field],key))
    fema=json.loads(gzip.decompress(FEMA.read_bytes()))
    receipt=validate_packs(c,h,g,load(SNAPSHOT),fema)
    require((receipt["contractRecords"],receipt["histories"],receipt["uniqueTransactions"],receipt["grantRecords"])==(63,15,36,8),"Pinned acquisition counts differ")
    receipt.update({"workflowRun":47884800543,"artifactId":16088183674,"contractPackDigest":digest(c),"transactionPackDigest":digest(h),"grantPackDigest":digest(g)})
    if apply:
        for path,value in [(CONTRACT,c),(HISTORY,h),(GRANT,g)]:atomic(path,value)
        atomic(Path("docs/federal-permanent-evidence-promotion-2026-12-07.json"),receipt)
    print(json.dumps(receipt,sort_keys=True))
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--artifact",type=Path,required=True)
    p.add_argument("--apply",action="store_true")
    args=p.parse_args();promote(args.artifact,args.apply)
