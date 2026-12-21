"""Recover original annual contract CSV actions and bounded REST history candidates.

Only exact native award keys qualify. Annual archive coverage is not full contract
history. Preserve recipient changes, native transaction identifiers, source years
and original signed amounts. No provider or purchasing opportunity is inferred.
"""
import argparse, json, hashlib, re, time, zipfile
from pathlib import Path
from collections import Counter,defaultdict
from urllib.parse import urlsplit
from urllib.error import HTTPError
from acquire_federal_bulk_evidence import API,ARCHIVE,AGENCY_REFERENCE,normalize,safe_url,filename,bytes_download,select_rows
from acquire_federal_award_details import request_json,worklist,transaction_history
from acquire_fema_award_identity import atomic,digest,utcnow
from promote_federal_acquisition import CONTRACT,HISTORY,SNAPSHOT,DATA,load,require

def fiscal_year(date):
    require(isinstance(date,str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}",date),"Invalid period start")
    return int(date[:4])+(int(date[5:7])>=10)

def plan():
    originals=worklist(load(SNAPSHOT));details={r["id"]:r["payload"] for r in load(CONTRACT)["records"]}
    conflicts=load(DATA/"federal-award-geography-conflicts.json")["records"]
    for c in conflicts:require(c["id"] not in details,"Duplicate conflict detail");details[c["id"]]=c["payload"]
    history=load(HISTORY);done={h["awardId"] for h in history["histories"] if h["status"]=="retrieved"}
    pending=set(originals)-done;by_group=defaultdict(list)
    require(set(details)==set(originals),"Missing original award context")
    for k in sorted(pending):
        p=details[k];agency=p["awarding_agency"]["toptier_agency"];start=p["period_of_performance"]["start_date"]
        # Annual files are only candidate source slices, not an assertion that
        # award actions cannot occur outside these years.
        for yr in range(fiscal_year(start),2027):
            by_group[(agency["code"],agency["name"],yr)].append(k)
    return originals,details,history,pending,by_group

def catalog(fetch=request_json):
    result=fetch(AGENCY_REFERENCE,{"type":"award_agencies"})
    groups=result["agencies"];rows=[x for group in ("cfo_agencies","other_agencies") for x in groups[group]]
    require(len({x["toptier_code"] for x in rows})==len(rows),"Ambiguous archive agency codes")
    return {x["toptier_code"]:x for x in rows}

def archive_for(code,name,year,agencies,fetch=request_json):
    a=agencies[code];require(normalize(a["name"])==normalize(name) and type(a["toptier_agency_id"]) is int,"Archive agency identity differs")
    body={"agency":a["toptier_agency_id"],"fiscal_year":year,"type":"contracts"}
    response=fetch(ARCHIVE,body);matches=[]
    for row in response["monthly_files"]:
        if row.get("fiscal_year")!=year or row.get("type")!="contracts" or normalize(row.get("agency_name"))!=normalize(name):continue
        n=filename(row["file_name"])
        if not re.fullmatch(r"FY"+str(year)+"_"+re.escape(code)+r"_Contracts_Full_\d{8}\.zip",n):continue
        url=safe_url(row["url"]);require(urlsplit(url).path.rsplit("/",1)[-1]==n,"Archive filename differs")
        matches.append(row)
    matches.sort(key=lambda x:x["updated_date"],reverse=True)
    return {"agency":a,"request":body,"response":response},matches

def failure(e):return {"status":"unavailable_or_unverified","errorType":type(e).__name__,"httpStatus":e.code if isinstance(e,HTTPError) else None,"reason":str(e)[:200]}

PROMOTION_RECEIPT = Path("docs/contract-annual-source-promotion-20261207.json")

def new_checkpoint(source_digest):
    return {"schemaVersion":1,"sourceDigest":source_digest,"archives":{},"rest":{}}

def load_checkpoint(path, source_digest):
    if path is None:
        state=new_checkpoint(source_digest)
        if PROMOTION_RECEIPT.exists():
            for receipt in load(PROMOTION_RECEIPT)["archiveReceipts"]:
                label=receipt["label"]
                state["archives"][label]={"attempts":1,"lastStatus":"prior_promoted_archive","scannedTargets":[]}
        return state
    state=load(path)
    require(state.get("schemaVersion")==1 and state.get("sourceDigest")==source_digest,"Checkpoint source population differs")
    for category in ("archives","rest"):
        require(isinstance(state.get(category),dict),"Invalid checkpoint category")
        for key,entry in state[category].items():
            require(isinstance(key,str) and isinstance(entry,dict) and type(entry.get("attempts")) is int and entry["attempts"]>=0,"Invalid checkpoint attempt count")
            if category=="archives":
                require(isinstance(entry.get("scannedTargets",[]),list) and all(isinstance(k,str) for k in entry.get("scannedTargets",[])),"Invalid scanned target list")
    return state

def archive_label(group):
    return f"contract-{group[0]}-FY{group[2]}"

def ordered_archives(groups,state,refresh=False):
    small={"Equal Employment Opportunity Commission":0,"Securities and Exchange Commission":1,"Environmental Protection Agency":2,"National Aeronautics and Space Administration":3}
    eligible=[]
    for g,targets in groups.items():
        entry=state["archives"].get(archive_label(g),{})
        scanned=set(entry.get("scannedTargets",[]))
        if not refresh and entry.get("lastStatus")=="downloaded" and set(targets)<=scanned:
            continue
        eligible.append(g)
    return sorted(eligible,key=lambda g:(state["archives"].get(archive_label(g),{}).get("attempts",0),small.get(g[1],9),-len(groups[g]),-g[2],g[0]))

def ordered_rest(eligible,state):
    return sorted(eligible,key=lambda k:(state["rest"].get(k,{}).get("attempts",0),k))

def record_attempt(state,category,key,status,**fields):
    previous=state[category].get(key,{})
    state[category][key]={**previous,**fields,"attempts":previous.get("attempts",0)+1,"lastStatus":status,"lastAttemptDate":utcnow().date().isoformat()}

def main(out,limit,rest_limit,checkpoint=None,refresh_archives=False):
    require(1<=limit<=6 and 0<=rest_limit<=12,"Acquisition bounds")
    out.mkdir(parents=True,exist_ok=True)
    originals,details,history,pending,groups=plan()
    state=load_checkpoint(checkpoint,digest(load(SNAPSHOT)))
    checkpoint_out=out/"contract-acquisition-checkpoint.json"
    atomic(checkpoint_out,state)
    ordered=ordered_archives(groups,state,refresh_archives)
    all_groups=sorted(groups,key=lambda x:(x[0],x[2],x[1]))
    atomic(out/"contract-archive-worklist.json",{"sourceAwards":len(originals),"pendingHistories":len(pending),"groups":[{"agencyCode":c,"agencyName":n,"fiscalYear":y,"awardIds":groups[(c,n,y)],"eligibleThisRun":(c,n,y) in ordered} for c,n,y in all_groups]})
    receipts=[];observations=[]
    try:agencies=catalog()
    except (OSError,ValueError,KeyError,TypeError) as e:
        agencies={};receipts.append({"label":"archive-catalog",**failure(e)})
    for c,n,y in ordered[:limit]:
        label=f"contract-{c}-FY{y}"
        try:
            require(bool(agencies),"Archive catalog unavailable")
            manifest,items=archive_for(c,n,y,agencies)
            atomic(out/(label+"-manifest.json"),manifest)
            require(bool(items),"No exact agency annual archive")
            row=items[0];path=out/(label+".zip")
            sha,size=bytes_download(row["url"],path)
            receipt={"label":label,"status":"downloaded","fileUrl":row["url"],"archiveSha256":sha,"archiveBytes":size,"archive":path.name,"officialArchiveMetadata":row}
            targets={k:{"piid":k.split("_")[2],"recipient":originals[k]["recipient"]} for k in groups[(c,n,y)]}
            selected,counts=select_rows(path,"contracts",targets,receipt)
            observations.extend({"fiscalYear":y,"agencyCode":c,**v} for v in selected);receipt["csvCounts"]=counts
        except (OSError,ValueError,KeyError,TypeError,zipfile.BadZipFile) as e:receipt={"label":label,**failure(e)}
        receipts.append(receipt);atomic(out/"contract-archive-receipts.json",receipts)
        fields={}
        if receipt["status"]=="downloaded":
            fields={"scannedTargets":sorted(groups[(c,n,y)]),"archiveSha256":receipt["archiveSha256"],"fileUrl":receipt["fileUrl"]}
        record_attempt(state,"archives",label,receipt["status"],**fields)
        atomic(checkpoint_out,state)
    # A small direct retry is independent of the source archive path. No bulk
    # generation resubmission and no request burst after access denial.
    prior={r["awardId"]:r for r in history["histories"]};rest=[]
    eligible=ordered_rest(pending&{r["id"] for r in load(CONTRACT)["records"]},state)
    for k in eligible[:rest_limit]:
        try:
            h=transaction_history(k,max_pages=20)
            require(k not in prior or prior[k]["status"]!="retrieved","Prior complete history changed")
            if k not in prior or h["status"]=="retrieved" or h["transactionRows"]>=prior[k]["transactionRows"]:prior[k]=h
            rest.append({"awardId":k,"status":h["status"],"rows":h["transactionRows"]})
        except (OSError,ValueError,KeyError,TypeError) as e:
            rest.append({"awardId":k,**failure(e)})
        record_attempt(state,"rest",k,rest[-1]["status"])
        atomic(out/"contract-rest-attempts.json",rest)
        atomic(checkpoint_out,state)
        if rest[-1].get("httpStatus") in (403,429):break
        time.sleep(2)
    candidate=dict(history,histories=[prior[k] for k in sorted(prior)])
    # Distinct CSV grains and REST receipts remain separately retained.
    atomic(out/"contract-annual-observations.json",{"schemaVersion":1,"source":"USAspending official CSV","records":observations})
    atomic(out/"contract-rest-history-candidate.json",candidate);atomic(out/"contract-rest-attempts.json",rest)
    summary={"retainedContracts":len(originals),"openingCompleteHistories":len(originals)-len(pending),"pendingHistories":len(pending),"annualWorklistGroups":len(groups),"eligibleArchiveGroups":len(ordered),"attemptedArchives":len(receipts),"checkpointDigest":digest(state),"csvTransactions":len({x["nativeTransactionKey"] for x in observations}),"awardsWithCsvEvidence":len({x["awardId"] for x in observations}),"newRestCompleteHistories":sum(x["status"]=="retrieved" for x in rest),"historyCandidateDigest":digest(candidate),"scope":"Annual observations are not complete histories; no new provider or opportunity assertions."}
    atomic(out/"contract-archive-summary.json",summary);print(json.dumps(summary,sort_keys=True))
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--output",type=Path,required=True);p.add_argument("--limit",type=int,default=4);p.add_argument("--rest-limit",type=int,default=8);p.add_argument("--checkpoint",type=Path);p.add_argument("--refresh-archives",action="store_true");a=p.parse_args();main(a.output,a.limit,a.rest_limit,a.checkpoint,a.refresh_archives)
