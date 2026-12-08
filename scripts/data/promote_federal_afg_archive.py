"""Promote exact official FY2025 DHS source CSV observations from pinned receipts.

Re-read every original archive row and both national worklists. Preserve source
strings, transaction grain and recipient/performance geography independently.
Never resolve an operating provider, calculate award balances or qualify sales.
"""
import argparse
import csv
import gzip
import hashlib
import io
import json
import re
import zipfile
from collections import Counter,defaultdict
from decimal import Decimal
from pathlib import Path
from datetime import date
ROOT=Path("artifacts/ems-territory-intelligence/build/data")
PACK=ROOT/"federal-afg-archive-source.json"
URL="https://files.usaspending.gov/award_data_archive/FY2025_070_Assistance_Full_20261106.zip"
ARCHIVE_SHA="4f45d2dc0a6f58353074d07477857d3970c902e7379e34698dfa35d2ee27dca0"
OLD_SHA="ab88d60fa25db1ccb45a2061275323acbda4166bc64d02e7bf09b0afac7aca14"
CURRENT_SHA="f491d9214682d8a5f29d020ad081e1e707baa96328f1b2c69bd1028811976909"
SOURCE_HASHES={"bulk-afg-observations.json":"ece2e312814defa3d9319fc2230a777e2514ca42c6dc946c81c2a41d2d4a2f05","official-archive-manifest.json":"1b321fa242b59b2984ff4a5bbb22c5cef3e0da2180a981b7007ae0c8d7f28e84","bulk-download-attempts.json":"8372698001766c6f80e87dad476a541d27ebe5ae50ef6d769223608fd83f7a55","dhs-assistance-full.zip":ARCHIVE_SHA}
EXTRA=("recipient_country_code","prime_award_transaction_recipient_county_fips_code","prime_award_transaction_recipient_state_fips_code","primary_place_of_performance_country_code","prime_award_transaction_place_of_performance_county_fips_code","prime_award_transaction_place_of_performance_state_fips_code","action_date_fiscal_year","total_obligated_amount","action_type_code","action_type_description","correction_delete_indicator_code","correction_delete_indicator_description","last_modified_date","awarding_agency_code","awarding_sub_agency_code","non_federal_funding_amount","prime_award_base_transaction_description")
def require(ok,why):
    if not ok:raise ValueError(why)
def norm(x):return " ".join(x.upper().split())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):return json.loads(p.read_text(encoding="utf-8"))
def write(p,value):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
def ledger(p,digest,count):
    require(sha(p)==digest,"Pinned national ledger changed")
    result={}
    with p.open(encoding="utf-8") as f:
        for line in f:
            r=json.loads(line)
            if r["dataset"]=="funding-afg":
                require(r["sourceId"] not in result,"Duplicate FEMA source ID")
                result[r["sourceId"]]=r
    require(len(result)==count,"Pinned FEMA population changed")
    return result
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--artifact",type=Path,required=True);p.add_argument("--old-ledger",type=Path,required=True);p.add_argument("--current-ledger",type=Path,required=True);p.add_argument("--apply",action="store_true");a=p.parse_args()
    for name,h in SOURCE_HASHES.items():require(sha(a.artifact/name)==h,"Pinned original artifact bytes differ: "+name)
    old=ledger(a.old_ledger,OLD_SHA,40539);current=ledger(a.current_ledger,CURRENT_SHA,40533)
    manifest=read(a.artifact/"official-archive-manifest.json")
    require(manifest["agencyReference"]=={"name":"Department of Homeland Security","toptier_agency_id":63,"toptier_code":"070"} and manifest["request"]=={"agency":63,"fiscal_year":2025,"type":"assistance"},"Archive identity differs")
    require(any(x["url"]==URL and x["fiscal_year"]==2025 and x["type"]=="assistance" for x in manifest["response"]["monthly_files"]),"Missing exact official archive metadata")
    receipts=read(a.artifact/"bulk-download-attempts.json");archive=next(x for x in receipts if x["label"]=="dhs-assistance-full")
    require(archive["status"]=="downloaded" and archive["archiveSha256"]==ARCHIVE_SHA and archive["fileUrl"]==URL,"Archive receipt differs")
    candidate=read(a.artifact/"bulk-afg-observations.json")
    require(candidate["schemaVersion"]==1 and candidate["source"]=="USAspending official CSV","Unexpected candidate schema")
    selected={x["source"]["csvLine"]:x for x in candidate["records"]}
    require(len(selected)==len(candidate["records"])==1376,"Candidate observation IDs differ")
    grouped=defaultdict(list)
    for r in old.values():grouped[r["retainedIdentityReview"]["awardNumber"]].append(r)
    fema=json.loads(gzip.decompress((ROOT/"department-awards.json.gz").read_bytes()))
    originals={r["id"]:r for r in fema["records"]}
    counties=read(Path("scripts/fixtures/census-2026-county-identities.json"))["counties"]
    county_state={r["GEOID"]:r["USPS"] for r in counties};state_code={r["GEOID"][:2]:r["USPS"] for r in counties}
    def geo(country,state_fips,county_fips):
        state=state_code.get(state_fips) if country=="USA" else None
        return state,county_fips if state and county_state.get(county_fips)==state else None
    result=[];counts=Counter();native=set();found=set();recipient_ids=set()
    with zipfile.ZipFile(a.artifact/"dhs-assistance-full.zip") as z:
        require(len(z.infolist())==1 and z.infolist()[0].file_size<=600_000_000,"Unexpected original archive members")
        member=z.namelist()[0]
        require(member=="FY2025_070_Assistance_Full_20261107_1.csv","Original archive member changed")
        with z.open(member) as raw,io.TextIOWrapper(raw,encoding="utf-8-sig",newline="") as stream:
            for line,row in enumerate(csv.DictReader(stream),2):
                counts["scanned"]+=1
                targets=grouped.get(row["award_id_fain"],[])
                if len(targets)!=1:continue
                held=targets[0];review=held["retainedIdentityReview"]
                exact=row["cfda_number"]=="97.044" and row["assistance_award_unique_key"].startswith("ASST_NON_") and norm(row["recipient_name"])==norm(review["recipient"]) and row["recipient_state_code"]==held["sourceState"]
                if not exact:counts["conflicting"]+=1;continue
                require(line in selected,"Missing exact observation in acquisition candidate")
                c=selected[line];sid=c["sourceId"];rid=sid.rsplit("/",1)[-1];o=originals[rid];k=c["nativeObservationKey"]
                require(sid==held["sourceId"] and sid in current and current[sid]["dataset"]=="funding-afg","Original held relationship differs")
                require(c["grain"]=="transaction" and c["source"]["member"]==member and c["source"]["archiveSha256"]==ARCHIVE_SHA and c["source"]["fileUrl"]==URL,"Observation lineage differs")
                require(k==row["assistance_transaction_unique_key"] and k not in native and c["awardId"]==row["assistance_award_unique_key"] and all(row[field]==value for field,value in c["values"].items()),"Original CSV values differ")
                require(o["awardNumber"]==row["award_id_fain"] and norm(o["vendorName"])==norm(row["recipient_name"]) and o["vendorState"]==row["recipient_state_code"] and o["programName"]=="Assistance to Firefighters Grants","Original OpenFEMA context differs")
                require(row["recipient_country_code"]=="USA" and row["awarding_agency_code"]=="070" and row["awarding_sub_agency_name"]=="Federal Emergency Management Agency" and row["action_date_fiscal_year"]=="2025" and not row["correction_delete_indicator_code"],"Unsupported source transaction scope")
                require(bool(re.fullmatch(r"[A-Z0-9]{12}",row["recipient_uei"])),"Unverified UEI format")
                for field in ("action_date","period_of_performance_start_date","period_of_performance_current_end_date"):
                    if row[field]:date.fromisoformat(row[field])
                amount=Decimal(row["federal_action_obligation"]);require(amount.is_finite(),"Invalid signed obligation")
                for field in ("total_obligated_amount","total_outlayed_amount_for_overall_award","non_federal_funding_amount","total_non_federal_funding_amount"):
                    if row[field]:require(Decimal(row[field]).is_finite(),"Invalid monetary source value")
                rs,rc=geo(row["recipient_country_code"],row["prime_award_transaction_recipient_state_fips_code"],row["prime_award_transaction_recipient_county_fips_code"])
                ps,pc=geo(row["primary_place_of_performance_country_code"],row["prime_award_transaction_place_of_performance_state_fips_code"],row["prime_award_transaction_place_of_performance_county_fips_code"])
                require(rs==o["vendorState"],"Recipient source state conflict")
                values={**c["values"],**{key:row[key] for key in EXTRA}}
                result.append({"sourceId":sid,"femaSourceUrl":review["sourceUrl"],"awardId":c["awardId"],"nativeObservationKey":k,"sourceRow":line,"recipientState":rs,"recipientCountyFips":rc,"performanceState":ps,"performanceCountyFips":pc,"values":values})
                native.add(k);found.add(line);recipient_ids.add(row["recipient_uei"])
                counts["negative"]+=amount<0;counts["positive"]+=amount>0;counts["zero"]+=amount==0
                counts["recipientCountyVerified"]+=rc is not None;counts["performanceCountyVerified"]+=pc is not None
    require(found==set(selected) and counts["scanned"]==194952 and counts["conflicting"]==226 and counts["negative"]==301 and counts["positive"]==1075,"Source coverage changed")
    require(len({x["sourceId"] for x in result})==1370 and len(recipient_ids)==1280 and len({x["recipientState"] for x in result})==50,"Exact identity evidence population changed")
    result.sort(key=lambda x:(x["sourceId"],x["values"]["action_date"],x["nativeObservationKey"]))
    pack={"schemaVersion":1,"source":"USAspending official CSV","archive":{"url":URL,"sha256":ARCHIVE_SHA,"member":member,"fiscalYear":2025,"publishedOn":"2026-11-06","workflowRun":47973926478,"artifactId":16129381450,"sourceRows":194952},"records":result}
    receipt={"archiveSha256":ARCHIVE_SHA,"pinnedAcquisitionHashes":SOURCE_HASHES,"originalHeldLedgerSha256":OLD_SHA,"currentHeldLedgerSha256":CURRENT_SHA,"observations":len(result),"distinctFemaSourceRows":1370,"uniqueReportedUeis":1280,"recipientJurisdictions":50,"counts":dict(counts),"providerRelationshipsClosed":0,"activeOpportunitiesQualified":0,"scope":"FY2025 transaction actions only. Not a complete award history or provider identity resolution. Raw signed source values are not additive with award-level totals."}
    if a.apply:
        write(PACK,pack);receipt["retainedPackSha256"]=sha(PACK);write(Path("docs/federal-afg-archive-promotion-20261207.json"),receipt)
    print(json.dumps(receipt,sort_keys=True))
if __name__=="__main__":main()
