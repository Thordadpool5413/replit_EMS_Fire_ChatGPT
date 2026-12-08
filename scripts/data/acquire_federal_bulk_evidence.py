"""Acquire official USAspending CSV downloads and archive evidence.

CSV native keys and values are retained as CSV observations, never fabricated
REST transaction pages or operating-provider relationships. A completed download
does not prove complete award history, current inventory, or an open opportunity.
"""
import argparse
import csv
import gzip
import hashlib
import io
import json
import re
import time
import zipfile
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit, parse_qs, urlencode, urljoin
from urllib.request import Request, build_opener
from urllib.error import HTTPError
from decimal import Decimal, InvalidOperation
from acquire_fema_award_identity import atomic, utcnow, digest, NoRedirect
from acquire_federal_award_details import request_json, worklist
from scale_federal_acquisition import held_worklist, select_grants
from promote_federal_acquisition import CONTRACT,HISTORY,GRANT,SNAPSHOT,FEMA,load,index,require

API="https://api.usaspending.gov"
ARCHIVE=API+"/api/v2/bulk_download/list_monthly_files/"
HOSTS={"api.usaspending.gov","files.usaspending.gov"}
LIMIT=100000
MAX_ZIP=100_000_000
MAX_EXPANDED=600_000_000
FIELDS_COMMON=("recipient_name","recipient_uei","recipient_duns","recipient_parent_name","recipient_parent_uei","recipient_parent_duns","recipient_state_code","recipient_county_name","recipient_city_name","primary_place_of_performance_state_code","primary_place_of_performance_county_name","primary_place_of_performance_city_name","awarding_agency_name","awarding_sub_agency_name","funding_agency_name","funding_sub_agency_name","action_date","modification_number","federal_action_obligation","transaction_description","award_description","period_of_performance_start_date","period_of_performance_current_end_date","total_dollars_obligated","total_outlayed_amount_for_overall_award")
CONTRACT_FIELDS=("contract_award_unique_key","contract_transaction_unique_key","award_id_piid","action_type_code","action_type","award_type_code","award_type","product_or_service_code","product_or_service_code_description","naics_code","naics_description","base_and_exercised_options_value","base_and_all_options_value")+FIELDS_COMMON
GRANT_FIELDS=("assistance_award_unique_key","assistance_transaction_unique_key","award_id_fain","cfda_number","cfda_title","total_funding_amount","total_federal_funding_amount","total_non_federal_funding_amount")+FIELDS_COMMON
def normalize(s):return " ".join((s or "").upper().split())
def safe_url(url,host=None):
    p=urlsplit(url)
    require(p.scheme=="https" and p.hostname in HOSTS and (host is None or p.hostname==host) and p.netloc==p.hostname and not p.fragment,"Unexpected official source URL")
    return url
def filename(v):
    require(isinstance(v,str) and re.fullmatch(r"[A-Za-z0-9_.-]{1,200}\.zip",v) and ".." not in v,"Invalid download filename")
    return v
def request_body(kind,keys):
    require(kind in ("contracts","grants") and 1<=len(keys)<=100,"Invalid bulk request")
    require(all(re.fullmatch(r"[A-Za-z0-9-]{1,160}",k) for k in keys),"Unsupported exact award key")
    filters={"award_ids":['"'+k+'"' for k in sorted(set(keys))],"award_type_codes":["A","B","C","D"] if kind=="contracts" else ["02","03","04","05"]}
    if kind=="grants":filters["program_numbers"]=["97.044"]
    # Do not truncate older award histories with a recent-date search window.
    return {"filters":filters,"limit":LIMIT,"file_format":"csv"}
def bytes_download(url,target):
    safe_url(url)
    req=Request(url,headers={"User-Agent":"TerritoryIntelligenceBulkEvidence/1.0","Accept":"application/zip, application/octet-stream"})
    h=hashlib.sha256();n=0
    temp=target.with_suffix(".partial")
    try:
        with build_opener(NoRedirect()).open(req,timeout=30) as response,temp.open("wb") as out:
            length=response.headers.get("Content-Length")
            require(length is None or int(length)<=MAX_ZIP,"Archive exceeds download cap")
            while True:
                buf=response.read(1024*1024)
                if not buf:break
                n+=len(buf);require(n<=MAX_ZIP,"Archive exceeds download cap")
                h.update(buf);out.write(buf)
        temp.replace(target);return h.hexdigest(),n
    finally:
        if temp.exists():temp.unlink()
AGENCY_REFERENCE=API+"/api/v2/bulk_download/list_agencies/"
def validate_submission(kind,keys,response):
    body=request_body(kind,keys)
    file=filename(response["file_name"]);echo=response["download_request"]["filters"]
    require(set(echo["award_ids"])==set(body["filters"]["award_ids"]),"Download scope echo differs")
    require(set(echo.get("award_type_codes",[]))==set(body["filters"]["award_type_codes"]),"Download award type echo differs")
    if kind=="grants":require(echo.get("program_numbers")==["97.044"],"Download assistance program echo differs")
    status_url=safe_url(urljoin(API+"/",response["status_url"]),"api.usaspending.gov")
    p=urlsplit(status_url)
    require(p.path.rstrip("/") in ("/api/v2/download/status","/api/v2/bulk_download/status") and parse_qs(p.query)=={"file_name":[file]},"Unexpected status scope")
    return file,status_url

def download_batch(kind,keys,out,label,fetch=request_json,downloader=bytes_download,sleep=time.sleep,poll_limit=36,resume=None):
    """Persist the actual submitted job before polling, including all bounded status attempts."""
    require(1<=poll_limit<=60 and re.fullmatch(r"(contracts|grants)-[0-9]+",label),"Invalid download budget or label")
    body=request_body(kind,keys);endpoint=API+"/api/v2/download/"+("transactions/" if kind=="contracts" else "awards/")
    checkpoint=out/(label+"-job.json")
    previous=load(checkpoint) if checkpoint.exists() else resume
    if previous:
        require(previous["kind"]==kind and previous["label"]==label and previous["endpoint"]==endpoint and previous["request"]==body,"Resumed job scope differs")
        receipt=dict(previous)
        response=receipt["submission"]
        # A terminal source failure is evidence, not a new download request.
        # Preserve the validated native receipt and continue other workstreams.
        if receipt.get("status")=="terminal_failed":
            file,status_url=validate_submission(kind,keys,response)
            require(receipt.get("fileName")==file and receipt.get("statusUrl")==status_url and receipt.get("lastStatus",{}).get("status")=="failed" and receipt["lastStatus"].get("file_name")==file,"Invalid terminal job checkpoint")
            atomic(checkpoint,receipt)
            return None,receipt
    else:
        response=fetch(endpoint,body)
        receipt={"kind":kind,"endpoint":endpoint,"request":body,"observedOn":utcnow().date().isoformat(),"label":label,"submission":response,"polls":[]}
    file,status_url=validate_submission(kind,keys,response)
    receipt.update({"status":"submitted","statusUrl":status_url,"fileName":file})
    atomic(checkpoint,receipt)
    for _ in range(poll_limit):
        try:
            status=fetch(status_url)
            require(status.get("file_name")==file,"Download filename changed")
            require(status.get("status") in ("ready","running","finished","failed"),"Unexpected download status")
            receipt["polls"]=(receipt.get("polls",[])+[{"observedAt":utcnow().isoformat(),"response":status}])[-240:]
            receipt["lastStatus"]=status
            receipt["status"]="pending_download" if status["status"] in ("ready","running") else "terminal_"+status["status"]
            atomic(checkpoint,receipt)
            if status["status"]=="failed":
                return None,receipt
            if status["status"]=="finished":
                require(type(status.get("total_rows")) is int and 0<=status["total_rows"]<LIMIT,"Missing or capped row count")
                url=safe_url(urljoin(API+"/",status["file_url"]))
                require(urlsplit(url).path.rsplit("/",1)[-1]==file,"Download URL filename differs")
                archive=out/(label+".zip")
                sha,size=downloader(url,archive)
                receipt.update({"status":"downloaded","terminalStatus":status,"archiveSha256":sha,"archiveBytes":size,"archive":archive.name,"fileUrl":url})
                atomic(checkpoint,receipt)
                return archive,receipt
            sleep(10)
        except (OSError,ValueError,KeyError,TypeError) as e:
            receipt["lastError"]=err(e)
            # Preserve the native job for another authorized status request,
            # including if the source denies access. Never resubmit silently.
            receipt["status"]="pending_or_unverified"
            atomic(checkpoint,receipt)
            return None,receipt
    receipt["status"]="pending_download"
    atomic(checkpoint,receipt)
    return None,receipt

def archive_manifest(year,fetch=request_json):
    require(2000<=year<=2100,"Invalid archive fiscal year")
    # The archive endpoint uses the archive catalog's top-tier agency ID.
    # The public agency profile reference returns a different identity grain.
    agency_request={"type":"award_agencies"}
    agencies=fetch(AGENCY_REFERENCE,agency_request)
    groups=agencies.get("agencies")
    require(isinstance(groups,dict),"Invalid archive agency catalog")
    candidates=[]
    for group in ("cfo_agencies","other_agencies"):
        require(isinstance(groups.get(group),list),"Missing archive agency catalog group")
        candidates.extend(groups[group])
    matches=[x for x in candidates if x.get("toptier_code")=="070" and normalize(x.get("name"))=="DEPARTMENT OF HOMELAND SECURITY" and type(x.get("toptier_agency_id")) is int]
    require(len(matches)==1,"DHS archive top-tier agency identity unresolved")
    agency=matches[0]
    request={"agency":agency["toptier_agency_id"],"fiscal_year":year,"type":"assistance"}
    response=fetch(ARCHIVE,request)
    require(isinstance(response.get("monthly_files"),list),"Invalid official archive manifest")
    candidates=[]
    for row in response["monthly_files"]:
        if row.get("type")!="assistance" or row.get("fiscal_year")!=year:continue
        if normalize(row.get("agency_name")) not in ("DEPARTMENT OF HOMELAND SECURITY","HOMELAND SECURITY, DEPARTMENT OF"):continue
        name=filename(row["file_name"])
        if "assistance_full" not in name.lower():continue
        url=safe_url(row["url"])
        require(urlsplit(url).path.rsplit("/",1)[-1]==name,"Official archive filename differs")
        candidates.append(row)
    candidates.sort(key=lambda r:r["updated_date"],reverse=True)
    return {"endpoint":ARCHIVE,"agencyReferenceUrl":AGENCY_REFERENCE,"agencyReferenceRequest":agency_request,"agencyReference":agency,"request":request,"response":response},candidates

def csv_rows(path,kind):
    """Stream only prime award CSV files; never extract arbitrary ZIP members."""
    key="contract_award_unique_key" if kind=="contracts" else "assistance_award_unique_key"
    needed={key,"recipient_name","recipient_state_code","award_id_piid" if kind=="contracts" else "award_id_fain"}
    needed.add("contract_transaction_unique_key" if kind=="contracts" else "cfda_number")
    if kind=="contracts":needed.update(("action_date","federal_action_obligation"))
    allowed=set(CONTRACT_FIELDS if kind=="contracts" else GRANT_FIELDS)
    seen_csv=False
    with zipfile.ZipFile(path) as z:
        require(sum(x.file_size for x in z.infolist())<=MAX_EXPANDED and len(z.infolist())<=500,"Archive expanded size exceeds bound")
        for info in z.infolist():
            name=info.filename.rsplit("/",1)[-1].lower()
            if not name.endswith(".csv") or ("contracts_" not in name if kind=="contracts" else "assistance_" not in name):continue
            if kind=="contracts" and "transaction" not in name and "full" not in name:continue
            if "subaward" in name:continue
            with z.open(info) as raw,io.TextIOWrapper(raw,encoding="utf-8-sig",newline="") as stream:
                reader=csv.DictReader(stream)
                fields=reader.fieldnames or []
                require(len(fields)==len(set(fields)) and needed<=set(fields),"Unexpected prime award CSV schema")
                seen_csv=True
                for i,row in enumerate(reader,2):
                    require(None not in row and all(v is not None for v in row.values()),"Malformed CSV row")
                    yield info.filename,i,{k:row[k] for k in fields if k in allowed}
        require(seen_csv,"No recognized prime award CSV file")
def select_rows(path,kind,targets,receipt):
    selected=[];counts=Counter();seen={};conflicts=set()
    for member,line,row in csv_rows(path,kind):
        counts["scanned"]+=1
        if kind=="contracts":
            key=row["contract_award_unique_key"];target=targets.get(key)
            if target is None:continue
            if row["award_id_piid"]!=target["piid"]:counts["native_context_conflict"]+=1;continue
            native=row["contract_transaction_unique_key"]
            try:
                amount=Decimal(row["federal_action_obligation"]) if row["federal_action_obligation"] else None
                require(amount is None or amount.is_finite(),"Invalid signed obligation")
            except (InvalidOperation,ValueError):counts["invalid_amount"]+=1;continue
            if not native:counts["missing_native_id"]+=1;continue
            identity=native
            record={"awardId":key,"nativeTransactionKey":native,"recipientContext":"same_reported_name" if normalize(row["recipient_name"])==normalize(target["recipient"]) else "historical_or_conflicting_name","values":row}
        else:
            target=targets.get(row["award_id_fain"])
            if target is None:continue
            if row["cfda_number"]!="97.044" or not row["assistance_award_unique_key"].startswith("ASST_NON_") or normalize(row["recipient_name"])!=normalize(target["femaRecipient"]) or row["recipient_state_code"]!=target["sourceState"]:
                counts["native_context_conflict"]+=1;continue
            # A summary and a transaction have different grains. Keep the source-native key.
            native=row.get("assistance_transaction_unique_key") or row["assistance_award_unique_key"]
            identity=native
            record={"sourceId":target["sourceId"],"awardId":row["assistance_award_unique_key"],"nativeObservationKey":native,"grain":"transaction" if row.get("assistance_transaction_unique_key") else "award-summary","values":row}
        record["source"]={"archiveSha256":receipt["archiveSha256"],"fileUrl":receipt["fileUrl"],"member":member,"csvLine":line}
        if identity in seen:
            if seen[identity]["values"]!=row:conflicts.add(identity);counts["conflicting_duplicate"]+=1
            else:counts["identical_duplicate"]+=1
            continue
        seen[identity]=record
        require(len(seen)<=LIMIT,"Matched CSV row limit exceeded")
    selected=[v for k,v in seen.items() if k not in conflicts]
    counts["selected"]=len(selected)
    return selected,dict(counts)
def chunks(a,n):
    return [a[i:i+n] for i in range(0,len(a),n)]
def err(e):
    return {"status":"unavailable_or_unverified","errorType":type(e).__name__,"httpStatus":e.code if isinstance(e,HTTPError) else None,"reason":str(e)[:240]}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--ledger",type=Path,required=True);p.add_argument("--output",type=Path,required=True)
    p.add_argument("--grant-per-state",type=int,default=4);p.add_argument("--grant-offset",type=int,default=0)
    p.add_argument("--archive-year",type=int,default=2025)
    p.add_argument("--resume-dir",type=Path)
    p.add_argument("--poll-limit",type=int,default=36)
    a=p.parse_args();require(1<=a.grant_per_state<=10 and a.grant_offset>=0,"Invalid source window")
    a.output.mkdir(parents=True,exist_ok=True)
    snapshot=load(SNAPSHOT);contracts=load(CONTRACT);history=load(HISTORY);grants=load(GRANT)
    originals=worklist(snapshot);complete={h["awardId"] for h in history["histories"] if h["status"]=="retrieved"}
    targets={k:{"piid":k.split("_")[2],"recipient":v["recipient"]} for k,v in originals.items() if k not in complete}
    fema=json.loads(gzip.decompress(FEMA.read_bytes()));held=held_worklist(a.ledger,fema)
    selected,excluded,populations=select_grants(held,index(grants["records"],"sourceId"),a.grant_per_state,a.grant_offset)
    grant_targets={x["femaAwardNumber"]:x for x in selected}
    receipts=[];tx_rows=[];grant_rows=[]
    tasks=[]
    for kind,keys,lookup in [("contracts",sorted({x["piid"] for x in targets.values()}),targets),("grants",sorted(grant_targets),grant_targets)]:
        for i,keys_batch in enumerate(chunks(keys,100),1):
            tasks.append((kind,keys_batch,lookup,kind+"-"+str(i)))
    def process(task):
        kind,keys_batch,lookup,label=task
        try:
            resume_file=a.resume_dir/(label+"-job.json") if a.resume_dir else None
            prior=load(resume_file) if resume_file and resume_file.is_file() else None
            path,receipt=download_batch(kind,keys_batch,a.output,label,poll_limit=a.poll_limit,resume=prior)
            rows=[]
            if path:
                scope={k:v for k,v in lookup.items() if (v["piid"] if kind=="contracts" else k) in keys_batch}
                rows,counts=select_rows(path,kind,scope,receipt);receipt["csvCounts"]=counts
            return receipt,rows
        except (OSError,ValueError,KeyError,TypeError,zipfile.BadZipFile) as e:
            return {"label":label,"kind":kind,"keys":len(keys_batch),**err(e)},[]
    # At most two outstanding polling workers; jobs are checkpointed independently.
    with ThreadPoolExecutor(max_workers=2) as pool:
        for receipt,rows in pool.map(process,tasks):
            receipts.append(receipt)
            (tx_rows if receipt["kind"]=="contracts" else grant_rows).extend(rows)
            atomic(a.output/"bulk-download-attempts.json",receipts)
    # Independent official archive pathway. A full annual source is filtered by
    # exact retained FEMA award identities, not the small pilot subset.
    try:
        manifest,candidates=archive_manifest(a.archive_year)
        atomic(a.output/"official-archive-manifest.json",manifest)
        require(bool(candidates),"No confirmed DHS assistance full archive for fiscal year")
        chosen=candidates[0];path=a.output/"dhs-assistance-full.zip"
        sha,size=bytes_download(chosen["url"],path)
        receipt={"kind":"grants","label":"dhs-assistance-full","status":"downloaded","archiveSha256":sha,"archiveBytes":size,"fileUrl":chosen["url"],"archive":path.name,"officialArchiveMetadata":chosen}
        grouped=defaultdict(list)
        for x in held:grouped[x["femaAwardNumber"]].append(x)
        lookup={k:v[0] for k,v in grouped.items() if len(v)==1}
        rows,counts=select_rows(path,"grants",lookup,receipt);grant_rows.extend(rows);receipt["csvCounts"]=counts
    except (OSError,ValueError,KeyError,TypeError,zipfile.BadZipFile) as e:receipt={"kind":"grants","label":"dhs-assistance-full",**err(e)}
    receipts.append(receipt)
    # Keep both source grains. Duplicate cross-file native keys are not double counted.
    tx_native={x["nativeTransactionKey"] for x in tx_rows}
    grant_native={(x["grain"],x["nativeObservationKey"]) for x in grant_rows}
    atomic(a.output/"bulk-contract-transaction-observations.json",{"schemaVersion":1,"source":"USAspending official CSV","records":tx_rows})
    atomic(a.output/"bulk-afg-observations.json",{"schemaVersion":1,"source":"USAspending official CSV","records":grant_rows})
    atomic(a.output/"bulk-download-attempts.json",receipts)
    summary={"retainedContractPopulation":len(originals),"remainingContractHistories":len(targets),"heldFemaBaseline":len(held),"grantExactKeysSelected":len(grant_targets),"grantJurisdictionsSelected":len({x["sourceState"] for x in selected}),"uniqueContractCsvTransactions":len(tx_native),"contractAwardsWithCsvObservations":len({x["awardId"] for x in tx_rows}),"uniqueGrantCsvObservations":len(grant_native),"grantSourceRowsWithCsvObservations":len({x["sourceId"] for x in grant_rows}),"attemptStatuses":dict(Counter(x["status"] for x in receipts)),"newCompleteRestHistories":0,"providerRelationshipsClosed":0,"activeOpportunitiesQualified":0,"scope":"Separate CSV evidence; no assumed completeness or promotion."}
    atomic(a.output/"bulk-acquisition-summary.json",summary);print(json.dumps(summary,sort_keys=True))
if __name__=="__main__":main()
