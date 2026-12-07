"""Bounded exact federal award lookup for existing FEMA worklist rows.

The FEMA awarding-agency code 070 is a candidate native identifier observed
in retained federal responses, not proof that every historical FAIN uses it.
A missing or conflicting response does not establish absence of funding.
"""
import argparse
import re
from pathlib import Path
from urllib.error import HTTPError
from acquire_fema_award_identity import worklist, normalize_award, atomic, utcnow, digest
from acquire_federal_award_details import request_json, load

APP=Path("artifacts/ems-territory-intelligence")
PACK=APP/"build/data/federal-afg-award-detail-source.json"
ENDPOINT="https://api.usaspending.gov/api/v2/awards/"
AFG_ID=re.compile(r"EMW-[0-9]{4}-[A-Z0-9]{1,8}-[0-9]{1,12}")
def legal_name(v):
    return " ".join(v.strip().upper().split()) if isinstance(v,str) else ""

def candidate_id(fain):
    fain=normalize_award(fain)
    if not fain or not AFG_ID.fullmatch(fain):
        raise ValueError("Not a supported exact AFG identifier")
    return "ASST_NON_"+fain+"_070"

def validate_direct(payload,item):
    identifier=candidate_id(item["femaAwardNumber"])
    if not isinstance(payload,dict):
        raise ValueError("Invalid federal response")
    recipient=payload.get("recipient") or {}
    location=recipient.get("location") or {}
    agency=(payload.get("awarding_agency") or {}).get("subtier_agency") or {}
    listings=payload.get("cfda_info")
    if (payload.get("generated_unique_award_id")!=identifier or
        payload.get("fain")!=normalize_award(item["femaAwardNumber"]) or
        payload.get("category")!="grant" or
        legal_name(recipient.get("recipient_name"))!=legal_name(item["femaRecipient"]) or
        location.get("location_country_code")!="USA" or
        location.get("state_code")!=item["sourceState"] or
        legal_name(agency.get("name"))!="FEDERAL EMERGENCY MANAGEMENT AGENCY" or
        not isinstance(listings,list) or not any(isinstance(x,dict) and x.get("cfda_number")=="97.044" for x in listings)):
        raise ValueError("Exact federal award context differs; retain for review")
    return identifier

def batch(input_path,pack,limit,offset=0,fetcher=request_json):
    groups,invalid=worklist(input_path)
    original={item["sourceId"]:item for group in groups.values() for item in group}
    if pack.get("schemaVersion")!=1 or pack.get("source")!="USAspending":
        raise ValueError("Invalid retained AFG pack")
    prior={}
    for row in pack["records"]:
        key=row["sourceId"]
        # A full worklist can legitimately omit records resolved since the
        # original acquisition; the build separately checks original FEMA IDs.
        if key in prior or row.get("exceptionClosed") is not False or row.get("operatingProviderVerified") is not False:
            raise ValueError("Invalid retained AFG relationship")
        if key in original:
            identifier=validate_direct(row["payload"],original[key])
            if row["sourceUrl"]!=ENDPOINT+identifier+"/" or row["femaSourceUrl"]!=original[key]["femaSourceUrl"]:
                raise ValueError("Retained AFG source linkage differs")
        prior[key]=row
    native_ids={r["payload"]["generated_unique_award_id"] for r in prior.values()}
    if len(native_ids)!=len(prior):
        raise ValueError("Duplicate retained native grant ID")
    pending=[]
    for award,group in sorted(groups.items()):
        if len(group)!=1:continue  # conflicting native source grain stays held
        item=group[0]
        if item["sourceId"] not in prior:
            pending.append(item)
    receipts=[]
    for item in pending[offset:offset+limit]:
        try:
            identifier=candidate_id(item["femaAwardNumber"])
            url=ENDPOINT+identifier+"/"
            payload=fetcher(url)
            validate_direct(payload,item)
            if identifier in native_ids:
                raise ValueError("Federal award already retained for another FEMA source")
            record={"sourceId":item["sourceId"],"femaAwardNumber":item["femaAwardNumber"],
                    "sourceState":item["sourceState"],"sourceStatus":item["sourceStatus"],
                    "femaSourceUrl":item["femaSourceUrl"],"sourceUrl":url,"observedOn":utcnow().date().isoformat(),
                    "acquisition":"Direct public award detail API","payload":payload,
                    "operatingProviderVerified":False,"exceptionClosed":False}
            prior[item["sourceId"]]=record;native_ids.add(identifier)
            receipts.append({"sourceId":item["sourceId"],"awardId":identifier,"status":"exact_recipient_context","payloadSha256":digest(payload)})
        except (OSError,ValueError,KeyError,TypeError,AttributeError) as exc:
            receipts.append({"sourceId":item["sourceId"],"status":"unavailable_or_conflicting","errorType":type(exc).__name__,
                             "httpStatus":exc.code if isinstance(exc,HTTPError) else None})
    result=dict(pack,records=sorted(prior.values(),key=lambda x:x["sourceId"]))
    return result,{"sourceWorklistRows":len(original),"openingRetained":len(pack["records"]),"attempted":len(receipts),"newRetained":len(prior)-len(pack["records"]),"closingRetained":len(prior),"invalidNativeRows":len(invalid),"remainingEligible":sum(x["sourceId"] not in prior for x in pending),"offset":offset,"providerRelationshipsClosed":0,"records":receipts,"sourcePackDigest":digest(result)}

if __name__=="__main__":
    import json
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input",type=Path,required=True)
    parser.add_argument("--pack",type=Path,default=PACK)
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--receipt",type=Path,required=True)
    parser.add_argument("--limit",type=int,default=10)
    parser.add_argument("--offset",type=int,default=0)
    args=parser.parse_args()
    if not 1<=args.limit<=100 or args.offset<0:parser.error("Use bounded acquisition limits")
    result,receipt=batch(args.input,load(args.pack),args.limit,args.offset)
    atomic(args.output,result);atomic(args.receipt,receipt)
    print(json.dumps({k:v for k,v in receipt.items() if k!="records"},sort_keys=True))
