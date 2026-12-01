"""Refresh the complete public OpenFEMA AFG award edition used by profile builds."""
import argparse
import gzip
import json
import os
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

SOURCE = "https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants"
ENTITY = "NonDisasterAssistanceFirefighterGrants"
PROGRAM = "Assistance to Firefighters Grants"
OUTPUT = Path(__file__).resolve().parents[2] / "artifacts/ems-territory-intelligence/build/data/department-awards.json.gz"


def page(offset, limit):
    params = {"$filter": f"programName eq '{PROGRAM}'",
              "$orderby": "id asc", "$top": limit, "$skip": offset, "$count": "true",
              "$select": "id,awardNumber,vendorState,vendorName,awardAmount,fiscalYear,programName"}
    with urlopen(SOURCE + "?" + urlencode(params), timeout=90) as response:
        if response.status != 200 or "application/json" not in response.headers.get("Content-Type", ""):
            raise ValueError("OpenFEMA AFG endpoint did not return JSON")
        return json.load(response)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=OUTPUT,
                        help="Output path; defaults to the app's pinned build source")
    output = parser.parse_args().output
    first = page(0, 1000)
    if first.get("metadata", {}).get("entityname") != ENTITY:
        raise ValueError("OpenFEMA returned an unexpected dataset")
    total = first.get("metadata", {}).get("count")
    if not isinstance(total, int) or total <= 0 or total > 100_000:
        raise ValueError("OpenFEMA returned an invalid AFG row count")
    records = first[ENTITY]
    source_run = first["metadata"]["rundate"]
    with ThreadPoolExecutor(max_workers=3) as pool:
        for batch in pool.map(lambda offset: page(offset, 1000), range(1000, total, 1000)):
            if (batch.get("metadata", {}).get("entityname") != ENTITY or
                    batch["metadata"]["count"] != total):
                raise ValueError("Source changed during pagination")
            records.extend(batch[ENTITY])
    if not total or len(records) != total or len({r["id"] for r in records}) != total:
        raise ValueError("Incomplete or duplicated award edition")
    if any(
        row.get("programName") != PROGRAM
        or not row.get("id")
        or not row.get("awardNumber")
        or not row.get("vendorName")
        or len(row.get("vendorState", "")) != 2
        or not isinstance(row.get("fiscalYear"), int)
        or (row.get("awardAmount") is not None and not isinstance(row["awardAmount"], (int, float)))
        for row in records
    ):
        raise ValueError("AFG source row failed field validation")
    edition = {
        "schemaVersion": 1,
        "source": SOURCE,
        "dataset": ENTITY,
        "datasetVersion": 1,
        "programName": PROGRAM,
        "checked": source_run[:10],
        "retrievedAt": source_run,
        "sourceRows": total,
        "firstFiscalYear": min(row["fiscalYear"] for row in records),
        "lastFiscalYear": max(row["fiscalYear"] for row in records),
        "records": records,
    }
    payload = json.dumps(edition, separators=(",", ":"), ensure_ascii=False).encode()
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as tmp:
        tmp.write(gzip.compress(payload, mtime=0))
    os.replace(tmp.name, output)
    print(
        f"Retained {total:,} exact AFG source rows, FY{edition['firstFiscalYear']}–"
        f"FY{edition['lastFiscalYear']}, through {edition['checked']} at {output}"
    )


if __name__ == "__main__":
    main()
