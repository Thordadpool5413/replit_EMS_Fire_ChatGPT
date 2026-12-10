"""Nationwide bounded acquisition from original contract and held FEMA populations.
Read-only source acquisition; outputs candidate packs and explicit receipt counts.
No canonical provider assignment, spending aggregation or opportunity promotion.
"""
import argparse
import gzip
import hashlib
import json
from collections import Counter,defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import HTTPError
from acquire_fema_award_identity import atomic,digest,utcnow
from acquire_federal_award_details import worklist,check_detail,native_url,request_json,transaction_history
from acquire_federal_afg_details import candidate_id,validate_direct
from promote_federal_acquisition import CONTRACT,HISTORY,GRANT,SNAPSHOT,FEMA,load,validate_packs,index,retain_existing,require
LEDGER_HASH="ab88d60fa25db1ccb45a2061275323acbda4166bc64d02e7bf09b0afac7aca14"
LEDGER_COUNT=40539
EXPECTED_ERRORS=(OSError,ValueError,KeyError,TypeError,AttributeError)
def failure(exc):
    return {"status":"unavailable_or_conflicting","errorType":type(exc).__name__,"httpStatus":exc.code if isinstance(exc,HTTPError) else None}
def parallel(items,worker,workers):
    with ThreadPoolExecutor(max_workers=workers) as pool:return list(pool.map(worker,items))
def held_worklist(path,fema):
    original=index(fema["records"],"id")
    h=hashlib.sha256();rows=[];seen=set()
    with path.open("rb") as stream:
        for line in stream:
            h.update(line);row=json.loads(line)
            if row.get("dataset")!="funding-afg":continue
            source=row["sourceId"];rid=source.rsplit("/",1)[-1];x=original.get(rid);v=row["retainedIdentityReview"]
            require(source not in seen and x and x["awardNumber"]==v["awardNumber"] and x["vendorName"]==v["recipient"] and x["vendorState"]==row["sourceState"],"Held FEMA source edition differs")
            require(v["sourceUrl"]=="https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/"+rid,"Invalid original source URL")
            seen.add(source);rows.append({"sourceId":source,"sourceState":row["sourceState"],"sourceStatus":row["status"],"femaAwardNumber":v["awardNumber"],"fiscalYear":v["fiscalYear"],"femaRecipient":v["recipient"],"femaSourceUrl":v["sourceUrl"]})
    require(h.hexdigest()==LEDGER_HASH and len(rows)==LEDGER_COUNT,"Pinned national worklist differs")
    return rows
def select_grants(rows,prior,per_state,offset):
    groups=defaultdict(list);invalid=[]
    for row in rows:
        try:groups[candidate_id(row["femaAwardNumber"])].append(row)
        except ValueError:invalid.append(row["sourceId"])
    counts=Counter();states=defaultdict(list)
    for key,group in groups.items():
        if len(group)!=1:
            counts["ambiguousNativeId"]+=len(group);continue
        item=group[0];states[item["sourceState"]].append(item)
    selected=[]
    for state,items in sorted(states.items()):
        stable=sorted(items,key=lambda x:(-x["fiscalYear"],x["sourceId"]))
        # Offset refers to immutable worklist positions, not the shrinking pending set.
        window=stable[offset:offset+per_state]
        selected.extend(x for x in window if x["sourceId"] not in prior)
    counts["invalidNativeId"]=len(invalid)
    return selected,dict(counts),{k:len(v) for k,v in sorted(states.items())}
def acquire_contracts(snapshot,pack,limit,workers,fetcher=request_json):
    originals=worklist(snapshot);prior=index(pack["records"],"id")
    wanted=sorted(set(originals)-set(prior))[:limit]
    def acquire(k):
        try:
            url=native_url(k);p=check_detail(fetcher(url),originals[k])
            return {"id":k,"status":"retained","record":{"id":k,"sourceUrl":url,"observedOn":utcnow().date().isoformat(),"acquisition":"Direct public award detail API","payload":p}}
        except EXPECTED_ERRORS as e:return {"id":k,**failure(e)}
    attempts=parallel(wanted,acquire,workers)
    for result in attempts:
        if "record" in result:prior[result["id"]]=result.pop("record")
    return dict(pack,records=[prior[k] for k in sorted(prior)]),attempts
def acquire_histories(pack,prior_pack,limit,workers,fetcher=request_json):
    prior=index(prior_pack["histories"],"awardId")
    ids={x["id"] for x in pack["records"]}
    wanted=(sorted(ids-set(prior))+sorted(k for k,v in prior.items() if v["status"]=="partial_page_cap"))[:limit]
    def acquire(k):
        try:
            h=transaction_history(k,fetcher,max_pages=20)
            return {"awardId":k,"status":h["status"],"transactionRows":h["transactionRows"],"record":h}
        except EXPECTED_ERRORS as e:return {"awardId":k,**failure(e)}
    attempts=parallel(wanted,acquire,workers)
    for result in attempts:
        if "record" not in result:continue
        h=result.pop("record");k=result["awardId"]
        if k not in prior or h["status"]=="retrieved" or h["transactionRows"]>=prior[k]["transactionRows"]:prior[k]=h
    return dict(prior_pack,histories=[prior[k] for k in sorted(prior)]),attempts
def acquire_grants(rows,pack,per_state,offset,workers,fetcher=request_json):
    prior=index(pack["records"],"sourceId")
    selected,excluded,populations=select_grants(rows,prior,per_state,offset)
    existing_ids={x["payload"]["generated_unique_award_id"] for x in prior.values()}
    def acquire(item):
        try:
            identifier=candidate_id(item["femaAwardNumber"]);require(identifier not in existing_ids,"Native award already retained")
            url="https://api.usaspending.gov/api/v2/awards/"+identifier+"/";p=fetcher(url);validate_direct(p,item)
            return {"sourceId":item["sourceId"],"state":item["sourceState"],"status":"retained","record":{**{k:item[k] for k in ("sourceId","sourceState","sourceStatus","femaAwardNumber","femaSourceUrl")},"sourceUrl":url,"observedOn":utcnow().date().isoformat(),"acquisition":"Direct public award detail API","payload":p,"operatingProviderVerified":False,"exceptionClosed":False}}
        except EXPECTED_ERRORS as e:return {"sourceId":item["sourceId"],"state":item["sourceState"],**failure(e)}
    attempts=parallel(selected,acquire,workers)
    for result in attempts:
        if "record" in result:prior[result["sourceId"]]=result.pop("record")
    return dict(pack,records=[prior[k] for k in sorted(prior)]),attempts,excluded,populations
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--ledger",type=Path,required=True);p.add_argument("--output",type=Path,required=True)
    p.add_argument("--contract-limit",type=int,default=377);p.add_argument("--history-limit",type=int,default=377)
    p.add_argument("--grant-per-state",type=int,default=4);p.add_argument("--grant-offset",type=int,default=0);p.add_argument("--workers",type=int,default=4)
    a=p.parse_args()
    require(0<=a.contract_limit<=377 and 0<=a.history_limit<=377 and 1<=a.grant_per_state<=10 and a.grant_offset>=0 and 1<=a.workers<=4,"Invalid acquisition bounds")
    c,h,g=load(CONTRACT),load(HISTORY),load(GRANT);snapshot=load(SNAPSHOT);fema=json.loads(gzip.decompress(FEMA.read_bytes()))
    opening=validate_packs(c,h,g,snapshot,fema);rows=held_worklist(a.ledger,fema)
    a.output.mkdir(parents=True,exist_ok=True)
    c2,ca=acquire_contracts(snapshot,c,a.contract_limit,a.workers);atomic(a.output/"contract-detail-candidate.json",c2);atomic(a.output/"contract-attempts.json",ca)
    h2,ha=acquire_histories(c2,h,a.history_limit,a.workers);atomic(a.output/"contract-transaction-candidate.json",h2);atomic(a.output/"transaction-attempts.json",ha)
    g2,ga,excluded,populations=acquire_grants(rows,g,a.grant_per_state,a.grant_offset,a.workers);atomic(a.output/"afg-detail-candidate.json",g2);atomic(a.output/"afg-attempts.json",ga)
    closing=validate_packs(c2,h2,g2,snapshot,fema)
    retain_existing(index(c["records"],"id"),index(c2["records"],"id"))
    retain_existing(index(g["records"],"sourceId"),index(g2["records"],"sourceId"))
    retain_existing({k:v for k,v in index(h["histories"],"awardId").items() if v["status"]=="retrieved"},index(h2["histories"],"awardId"))
    report={"opening":opening,"closing":closing,"heldFemaBaseline":len(rows),"nationalLedgerSha256":LEDGER_HASH,"grantOffset":a.grant_offset,"grantPerState":a.grant_per_state,"eligibleNativePopulationByState":populations,"excludedNativeIds":excluded,"contractAttempts":dict(Counter(x["status"] for x in ca)),"historyAttempts":dict(Counter(x["status"] for x in ha)),"grantAttempts":dict(Counter(x["status"] for x in ga)),"grantStatesAttempted":len(set(x["state"] for x in ga)),"contractDigest":digest(c2),"historyDigest":digest(h2),"grantDigest":digest(g2),"providerRelationshipsClosed":0}
    atomic(a.output/"national-acquisition-receipt.json",report);print(json.dumps(report,sort_keys=True))
if __name__=="__main__":main()
