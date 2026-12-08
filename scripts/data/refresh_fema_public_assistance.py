"""Acquire a bounded, public FEMA Public Assistance buildings/equipment edition."""

import gzip
import json
import os
import tempfile
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

API = "https://www.fema.gov/api/open/v2/PublicAssistanceGrantAwardActivities"
FIELDS_API = "https://www.fema.gov/api/open/v1/OpenFemaDataSetFields"
ENTITY = "PublicAssistanceGrantAwardActivities"
DATASET = "PublicAssistanceGrantAwardActivities"
VERSION = 2
TERMS = ("Fire", "EMS", "Ambulance", "Rescue")
PAGE_SIZE = 1000
OUTPUT = (
    Path(__file__).resolve().parents[2]
    / "artifacts/ems-territory-intelligence/build/data/fema-public-assistance-e.json.gz"
)
SELECT = (
    "id,applicantId,applicantName,stateAbbreviation,county,projectTitle,"
    "damageCategoryCode,disasterNumber,pwNumber,versionNumber,dateObligated,"
    "federalShareObligated,fundingStatus,eligibilityStatus,paCloseoutStatus"
)


def request_json(url):
    request = Request(
        url,
        headers={"User-Agent": "EMS and Fire Territory Intelligence public-data refresh"},
    )
    with urlopen(request, timeout=90) as response:
        if response.status != 200 or "application/json" not in response.headers.get(
            "Content-Type", ""
        ):
            raise ValueError("FEMA API did not return JSON")
        return json.load(response)


def fetch_term(term):
    base_filter = (
        f"contains(applicantName,'{term}') and "
        "damageCategoryCode eq 'E - Buildings and Equipment'"
    )

    def page(skip):
        query = urlencode(
            {
                "$filter": base_filter,
                "$top": PAGE_SIZE,
                "$skip": skip,
                "$orderby": "dateObligated asc,id asc",
                "$count": "true",
                "$select": SELECT,
            }
        )
        payload = request_json(f"{API}?{query}")
        if payload.get("metadata", {}).get("entityname") != ENTITY:
            raise ValueError(f"Unexpected FEMA entity for {term}")
        return payload

    first = page(0)
    total = first.get("metadata", {}).get("count")
    if not isinstance(total, int) or total < 0:
        raise ValueError(f"FEMA did not provide a usable row count for {term}")
    records = list(first.get(ENTITY, []))
    for skip in range(PAGE_SIZE, total, PAGE_SIZE):
        next_page = page(skip)
        if next_page.get("metadata", {}).get("count") != total:
            raise ValueError(f"FEMA source changed while paging {term}")
        records.extend(next_page.get(ENTITY, []))
    ids = [row.get("id") for row in records]
    if len(records) != total or len(set(ids)) != total:
        raise ValueError(f"Incomplete or duplicated FEMA result for {term}")
    return records, total, first["metadata"]["rundate"]


def dataset_metadata():
    query = urlencode(
        {
            "$filter": (
                f"openFemaDataSet eq '{DATASET}' and datasetVersion eq {VERSION}"
            ),
            "$top": 1000,
            "$select": "name,lastRefresh",
        }
    )
    payload = request_json(f"{FIELDS_API}?{query}")
    rows = payload.get("OpenFemaDataSetFields", [])
    if not rows:
        raise ValueError("FEMA dataset field metadata was empty")
    relevant = {
        row.get("name"): row.get("lastRefresh")
        for row in rows
        if row.get("name")
    }
    required = {
        "applicantId",
        "applicantName",
        "stateAbbreviation",
        "county",
        "projectTitle",
        "damageCategoryCode",
        "disasterNumber",
        "pwNumber",
        "versionNumber",
        "dateObligated",
        "federalShareObligated",
        "fundingStatus",
        "eligibilityStatus",
        "paCloseoutStatus",
    }
    if not required.issubset(relevant):
        raise ValueError("FEMA dictionary is missing required source fields")
    return max((date for date in relevant.values() if date), default=None)


def validate_row(row):
    if row.get("damageCategoryCode") != "E - Buildings and Equipment":
        raise ValueError("Unexpected FEMA damage category")
    if not row.get("applicantId") or not row.get("applicantName"):
        raise ValueError("FEMA applicant identity is incomplete")
    if len(row.get("stateAbbreviation", "")) != 2:
        raise ValueError("FEMA applicant state is not a two-letter code")
    if not isinstance(row.get("disasterNumber"), int) or not isinstance(
        row.get("pwNumber"), int
    ):
        raise ValueError("FEMA project identity is incomplete")
    if row.get("dateObligated") is None:
        raise ValueError("FEMA obligation date is missing")
    amount = row.get("federalShareObligated")
    if amount is not None and not isinstance(amount, (float, int)):
        raise ValueError("FEMA obligated amount is not numeric")


def main():
    gathered = {}
    query_counts = {}
    retrieval_time = None
    for term in TERMS:
        records, count, retrieval_time = fetch_term(term)
        query_counts[term] = count
        for record in records:
            validate_row(record)
            gathered[record["id"]] = record

    rows = sorted(
        gathered.values(),
        key=lambda row: (
            row["stateAbbreviation"],
            row["applicantName"].casefold(),
            row["dateObligated"],
            row["disasterNumber"],
            row["pwNumber"],
            row.get("versionNumber") or 0,
        ),
    )
    edition = {
        "schemaVersion": 1,
        "source": API,
        "dataset": DATASET,
        "datasetVersion": VERSION,
        "datasetFieldsLastRefresh": dataset_metadata(),
        "retrievedAt": retrieval_time,
        "terms": list(TERMS),
        "queryCounts": query_counts,
        "uniqueSourceRows": len(rows),
        "records": rows,
    }
    payload = json.dumps(
        edition, separators=(",", ":"), ensure_ascii=False, sort_keys=True
    ).encode()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=OUTPUT.parent, delete=False) as tmp:
        tmp.write(gzip.compress(payload, mtime=0))
    os.replace(tmp.name, OUTPUT)
    counts = ", ".join(
        f"{term}={count:,}" for term, count in query_counts.items()
    )
    print(
        f"Retained {len(rows):,} distinct source rows "
        f"({counts}) through {retrieval_time[:10]}"
    )


if __name__ == "__main__":
    main()
