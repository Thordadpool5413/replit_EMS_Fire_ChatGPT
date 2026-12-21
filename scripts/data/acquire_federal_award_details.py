"""Extend the existing retained USAspending contract snapshot by exact native IDs.

No new provider assignments, no funding totals, and no production mutations.
Original API JSON objects and acquisition receipts remain distinct from source
relationships and commercial qualification.
"""
import argparse
import json
import re
import time
from pathlib import Path
from urllib.request import Request, build_opener
from urllib.error import HTTPError, URLError
from acquire_fema_award_identity import NoRedirect, atomic, utcnow, digest

APP = Path("artifacts/ems-territory-intelligence")
SNAPSHOT = APP / "public/data/national-aed-procurement.json"
PACK = APP / "build/data/federal-award-detail-source.json"
HISTORY = APP / "build/data/federal-award-transaction-source.json"
ENDPOINT = "https://api.usaspending.gov/api/v2/awards/"
TRANSACTIONS = "https://api.usaspending.gov/api/v2/transactions/"
ID = re.compile(r"CONT_AWD_[A-Za-z0-9_-]{1,230}")
MAX_BYTES = 2_000_000

def load(path):
    return json.loads(path.read_text(encoding="utf-8"))

def native_url(award):
    if not isinstance(award, str) or not ID.fullmatch(award):
        raise ValueError("Invalid native contract identifier")
    return ENDPOINT + award + "/"

def request_json(url, body=None):
    req = Request(url, data=None if body is None else json.dumps(body).encode(),
                  headers={"Accept":"application/json","Content-Type":"application/json",
                           "User-Agent":"TerritoryIntelligenceAwardEvidence/1.0"},
                  method="GET" if body is None else "POST")
    for attempt in range(3):
        try:
            with build_opener(NoRedirect()).open(req, timeout=15) as response:
                raw = response.read(MAX_BYTES + 1)
                if len(raw) > MAX_BYTES:
                    raise ValueError("Federal response exceeds bound")
                return json.loads(raw)
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)

def worklist(snapshot):
    if snapshot["schemaVersion"] != 1 or snapshot["source"] != "USAspending":
        raise ValueError("Invalid retained source edition")
    records = {}
    for state, edition in sorted(snapshot["byState"].items()):
        for row in edition["awards"]:
            award = row["id"]
            native_url(award)
            if award in records:
                raise ValueError("Duplicate original award")
            records[award] = dict(row, state=state)
    return records

def check_detail(payload, original):
    if not isinstance(payload, dict):
        raise ValueError("Invalid award detail")
    recipient = payload.get("recipient")
    if not isinstance(recipient, dict) or not isinstance(recipient.get("location"), dict):
        raise ValueError("Missing legal recipient context")
    location = recipient["location"]
    if (payload.get("generated_unique_award_id") != original["id"]
        or payload.get("category") != "contract"
        or recipient.get("recipient_name") != original["recipient"]
        or location.get("location_country_code") != "USA"
        or location.get("state_code") != original["state"]):
        raise ValueError("Source identity/context differs; review required")
    county = original.get("county")
    returned = location.get("county_code")
    if county and returned and (not isinstance(county, str) or county[-3:] != returned):
        raise ValueError("Recipient county differs; retain existing evidence")
    return payload

def detail_batch(snapshot, pack, limit, fetcher=request_json, offset=0):
    original = worklist(snapshot)
    if pack["schemaVersion"] != 1 or pack["source"] != "USAspending":
        raise ValueError("Invalid retained detail pack")
    prior = {}
    for row in pack["records"]:
        award = row["id"]
        if award in prior or award not in original or row["sourceUrl"] != native_url(award):
            raise ValueError("Invalid retained detail linkage")
        check_detail(row["payload"], original[award])
        prior[award] = row
    attempted, acquired, failures = 0, 0, []
    consecutive_errors = 0
    pending = [(award,row) for award,row in sorted(original.items()) if award not in prior]
    for award, row in pending[offset:]:
        if attempted >= limit or consecutive_errors >= 3:
            break
        attempted += 1
        try:
            url = native_url(award)
            payload = check_detail(fetcher(url), row)
            prior[award] = {"id":award,"sourceUrl":url,"observedOn":utcnow().date().isoformat(),
                            "acquisition":"Direct public award detail API","payload":payload}
            acquired += 1
            consecutive_errors = 0
        except (OSError, ValueError, KeyError, TypeError) as exc:
            failures.append({"id":award,"status":"unavailable_or_conflicting","errorType":type(exc).__name__})
            consecutive_errors += 1
    result = dict(pack, records=[prior[k] for k in sorted(prior)])
    receipt = {"sourceRows":len(original),"openingRetained":len(pack["records"]),
               "attempted":attempted,"newRetained":acquired,"closingRetained":len(prior),
               "remaining":len(original)-len(prior),"failures":failures,
               "providerRelationshipsClosed":0,"sourcePackDigest":digest(result)}
    assert receipt["openingRetained"] + acquired == receipt["closingRetained"]
    assert attempted == acquired + len(failures)
    return result, receipt

def transaction_history(award, fetcher=request_json, max_pages=10, limit=100):
    # Transactions have their own native IDs and signed obligations. Never sum
    # these with the award value, subawards, or account outlays.
    native_url(award)
    if not 1 <= max_pages <= 20 or not 1 <= limit <= 100:
        raise ValueError("Unbounded transaction request")
    pages, seen = [], set()
    for page in range(1,max_pages+1):
        payload = fetcher(TRANSACTIONS,{"award_id":award,"page":page,"limit":limit,
                                       "sort":"action_date","order":"asc"})
        if not isinstance(payload,dict) or not isinstance(payload.get("results"),list):
            raise ValueError("Invalid transaction response")
        meta, rows = payload.get("page_metadata"),payload["results"]
        if (not isinstance(meta,dict) or meta.get("page") != page
            or type(meta.get("hasNext")) is not bool or len(rows)>limit
            or (meta["hasNext"] and len(rows)!=limit)):
            raise ValueError("Invalid or incomplete transaction page")
        for row in rows:
            if not isinstance(row,dict) or not isinstance(row.get("id"),str) or not row["id"] or row["id"] in seen:
                raise ValueError("Missing or duplicate native transaction ID")
            seen.add(row["id"])
            amount=row.get("federal_action_obligation")
            if amount is not None and (type(amount) not in (int,float) or not -1e15<=amount<=1e15):
                raise ValueError("Invalid signed obligation")
        pages.append(payload)
        if not meta["hasNext"]:
            return {"awardId":award,"endpoint":TRANSACTIONS,"status":"retrieved","observedOn":utcnow().date().isoformat(),
                    "transactionRows":len(seen),"payloadSha256":digest(pages),"pages":pages}
    return {"awardId":award,"endpoint":TRANSACTIONS,"status":"partial_page_cap","observedOn":utcnow().date().isoformat(),
            "transactionRows":len(seen),"payloadSha256":digest(pages),"pages":pages}

def history_batch(pack,previous,limit,fetcher=request_json):
    ids={r["id"] for r in pack["records"]}
    if previous.get("schemaVersion")!=1 or previous.get("source")!="USAspending":
        raise ValueError("Invalid transaction history edition")
    prior={}
    for h in previous["histories"]:
        award=h["awardId"]
        if award not in ids or award in prior or h.get("endpoint")!=TRANSACTIONS or h.get("status") not in ("retrieved","partial_page_cap") or digest(h["pages"])!=h["payloadSha256"]:
            raise ValueError("Invalid retained transaction source receipt")
        native_url(award)
        prior[award]=h
    pending=sorted(ids-set(prior))+sorted(k for k,v in prior.items() if v["status"]!="retrieved")
    receipts=[]
    for award in pending[:limit]:
        try:
            new=transaction_history(award,fetcher)
            # Preserve the earlier partial history if a retry is smaller.
            if award not in prior or new["status"]=="retrieved" or new["transactionRows"]>=prior[award]["transactionRows"]:
                prior[award]=new
            receipts.append({"awardId":award,"status":new["status"],"transactionRows":new["transactionRows"]})
        except (OSError,ValueError,KeyError,TypeError) as exc:
            receipts.append({"awardId":award,"status":"unavailable_or_conflicting","errorType":type(exc).__name__})
    result=dict(previous,histories=[prior[k] for k in sorted(prior)])
    return result,receipts

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot",type=Path,default=SNAPSHOT)
    parser.add_argument("--input",type=Path,default=PACK)
    parser.add_argument("--output",type=Path,required=True,help="Candidate retained pack; explicit path required")
    parser.add_argument("--receipt",type=Path,required=True)
    parser.add_argument("--limit",type=int,default=10)
    parser.add_argument("--transaction-awards",type=int,default=0)
    parser.add_argument("--detail-offset",type=int,default=0)
    parser.add_argument("--transaction-input",type=Path,default=HISTORY)
    parser.add_argument("--transaction-output",type=Path)
    args=parser.parse_args()
    if not 1<=args.limit<=100 or not 0<=args.transaction_awards<=100 or args.detail_offset<0:
        parser.error("Use bounded acquisition limits")
    result,receipt=detail_batch(load(args.snapshot),load(args.input),args.limit,offset=args.detail_offset)
    prior=load(args.transaction_input) if args.transaction_input.exists() else {"schemaVersion":1,"source":"USAspending","histories":[]}
    history,attempts=history_batch(result,prior,args.transaction_awards)
    receipt["transactionAttempts"]=attempts
    receipt["transactionHistories"]=history["histories"]
    receipt["transactionCoverage"]={"opening":len(prior["histories"]),"closing":len(history["histories"]),"complete":sum(x["status"]=="retrieved" for x in history["histories"]),"pending":len(result["records"])-sum(x["status"]=="retrieved" for x in history["histories"])}
    if args.transaction_output:atomic(args.transaction_output,history)
    atomic(args.output,result)
    atomic(args.receipt,receipt)
    print(json.dumps({k:v for k,v in receipt.items() if k!="transactionHistories"},sort_keys=True))
    print("Transaction history attempts:",attempts)

if __name__=="__main__":
    main()
