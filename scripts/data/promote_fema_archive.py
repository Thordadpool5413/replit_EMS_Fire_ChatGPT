"""Promote original verified DHS assistance CSV observations, not inferred REST grants."""
import csv, gzip, hashlib, io, json, re, zipfile
from pathlib import Path
from collections import defaultdict, Counter
import sys

ROOT=Path("artifacts/ems-territory-intelligence")
TARGET=ROOT/"build/data/federal-afg-archive-source.json"
ARCHIVE_HASH="4f45d2dc0a6f58353074d07477857d3970c902e7379e34698dfa35d2ee27dca0"
PACK_HASH="ece2e312814defa3d9319fc2230a777e2514ca42c6dc946c81c2a41d2d4a2f05"
URL="https://files.usaspending.gov/award_data_archive/FY2025_070_Assistance_Full_20261106.zip"
FIELDS=set("action_date assistance_award_unique_key assistance_transaction_unique_key award_id_fain awarding_agency_name awarding_sub_agency_name cfda_number cfda_title federal_action_obligation funding_agency_name funding_sub_agency_name modification_number period_of_performance_current_end_date period_of_performance_start_date primary_place_of_performance_city_name primary_place_of_performance_county_name recipient_city_name recipient_county_name recipient_duns recipient_name recipient_parent_duns recipient_parent_name recipient_parent_uei recipient_state_code recipient_uei total_non_federal_funding_amount total_outlayed_amount_for_overall_award transaction_description".split())
def sha(p):return hashlib.file_digest(p.open("rb"),"sha256").hexdigest()
def name(x):return " ".join(x.upper().split())
def run(folder):
    archive=folder/"dhs-assistance-full.zip"; candidate=folder/"bulk-afg-observations.json"
    assert sha(archive)==ARCHIVE_HASH and sha(candidate)==PACK_HASH,"Pinned evidence differs"
    source=json.loads(candidate.read_text())
    assert source["schemaVersion"]==1 and source["source"]=="USAspending official CSV"
    originals={x["id"]:x for x in json.loads(gzip.decompress((ROOT/"build/data/department-awards.json.gz").read_bytes()))["records"]}
    rows=source["records"]; keys=set(); lookup=defaultdict(dict); source_ids=set(); states=set()
    for x in rows:
        v=x["values"]; p=x["source"]; rid=x["sourceId"].rsplit("/",1)[-1]; original=originals[rid]
        assert set(v)==FIELDS and all(isinstance(y,str) for y in v.values())
        assert x["grain"]=="transaction" and x["awardId"]==v["assistance_award_unique_key"] and x["nativeObservationKey"]==v["assistance_transaction_unique_key"]
        assert x["nativeObservationKey"] not in keys and x["nativeObservationKey"] and re.fullmatch(r"[A-Z0-9]{12}",v["recipient_uei"])
        assert v["cfda_number"]=="97.044" and v["awarding_sub_agency_name"]=="Federal Emergency Management Agency"
        assert original["programName"]=="Assistance to Firefighters Grants" and original["awardNumber"]==v["award_id_fain"] and name(original["vendorName"])==name(v["recipient_name"]) and original["vendorState"]==v["recipient_state_code"]
        assert p["archiveSha256"]==ARCHIVE_HASH and p["fileUrl"]==URL and p["csvLine"] not in lookup[p["member"]]
        keys.add(x["nativeObservationKey"]);lookup[p["member"]][p["csvLine"]]=v;source_ids.add(x["sourceId"]);states.add(v["recipient_state_code"])
    assert (len(rows),len(source_ids),len(states))==(1376,1370,50)
    checked=0
    with zipfile.ZipFile(archive) as z:
        assert sum(i.file_size for i in z.infolist())<=600_000_000
        for member,wanted in lookup.items():
            with z.open(member) as raw:
                for line,row in enumerate(csv.DictReader(io.TextIOWrapper(raw,encoding="utf-8-sig",newline="")),2):
                    if line in wanted:
                        assert all(row[k]==v for k,v in wanted[line].items()),(member,line)
                        checked+=1
    assert checked==len(rows)
    TARGET.write_bytes(candidate.read_bytes())
    receipt={"sourceRun":47973926478,"artifactId":16129381450,"archiveUrl":URL,"archiveSha256":ARCHIVE_HASH,"sourcePackSha256":PACK_HASH,"verifiedRows":checked,"distinctFemaSources":len(source_ids),"states":sorted(states),"providerRelationshipsClosed":0,"activeOpportunitiesQualified":0,"scope":"FY2025 DHS assistance archive transaction observations; not complete award histories or provider assignments."}
    Path("docs/fema-archive-permanent-promotion-2026-12-08.json").write_text(json.dumps(receipt,indent=2,sort_keys=True)+"\n")
    print(json.dumps(receipt,sort_keys=True))
if __name__=="__main__":run(Path(sys.argv[1]))
