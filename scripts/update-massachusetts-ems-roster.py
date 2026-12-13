#!/usr/bin/env python3
"""Refresh the sanitized Massachusetts ambulance-service license snapshot."""

import csv
import io
import json
import re
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path


EXPORT_URL = "https://healthprofessionlicensing-api.mass.gov/api-public/export/data/license/196"
SOURCE_URL = "https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts"
OUTPUT = (
    Path(__file__).resolve().parents[1]
    / "artifacts/ems-territory-intelligence/public/registry/state-ems/MA.json"
)


def iso_date(value: str) -> str:
    return datetime.strptime(value.strip(), "%m/%d/%Y").date().isoformat()


def main() -> None:
    request = urllib.request.Request(
        EXPORT_URL,
        headers={"Accept": "application/zip", "User-Agent": "EMS-Territory-Intelligence/1.0"},
    )
    with urllib.request.urlopen(request, timeout=45) as response:
        if response.status != 200:
            raise RuntimeError(f"Massachusetts license export returned HTTP {response.status}")
        archive = zipfile.ZipFile(io.BytesIO(response.read()))

    data_files = [
        name
        for name in archive.namelist()
        if name.startswith("Ambulance_Service_License_Data_Export_") and name.endswith(".csv")
    ]
    if len(data_files) != 1:
        raise RuntimeError("Expected one Massachusetts ambulance-service data export.")
    export_name = data_files[0]
    stamp_match = re.search(r"_Export_(\d{4}-\d{2}-\d{2}T\d{2}_\d{2}_\d{2}\.\d{3}Z)\.csv$", export_name)
    if not stamp_match:
        raise RuntimeError("The Massachusetts export filename did not include its edition timestamp.")
    source_timestamp = stamp_match.group(1).replace("_", ":", 2).replace("_", ":", 1)
    source_date = source_timestamp[:10]

    text = io.TextIOWrapper(archive.open(export_name), encoding="utf-8-sig", newline="")
    source_rows = list(csv.DictReader(text))
    records = []
    for row in source_rows:
        if row.get("State", "").strip().upper() != "MA":
            continue
        if row.get("License Status", "").strip() != "Current":
            continue

        identifier = row.get("License Number", "").strip().upper()
        zip_match = re.match(r"^(\d{5})(?:-\d{4})?$", row.get("Zip Code", "").strip())
        name = row.get("Organization Name", "").strip()
        address = " ".join(
            part.strip() for part in (row.get("Address 1", ""), row.get("Address 2", "")) if part.strip()
        )
        issued = iso_date(row["Last Issue/Renewal Date"])
        expires = iso_date(row["Expiration Date"])
        if not re.fullmatch(r"AMB-\d{4}", identifier):
            raise RuntimeError("Unexpected Massachusetts ambulance license identifier.")
        if not name or not address or not zip_match:
            raise RuntimeError("A current Massachusetts license row is missing required organization geography.")

        phone_digits = re.sub(r"\D", "", row.get("Service Contact Phone", ""))
        service_phone = phone_digits if 7 <= len(phone_digits) <= 15 else None
        records.append(
            {
                "identifier": identifier,
                "name": name,
                "address": address,
                "city": row["City"].strip(),
                "stateCode": "MA",
                "postalCode": zip_match.group(1),
                "licenseStatus": "Current",
                "serviceOwnershipType": row.get("Service Ownership Type", "").strip() or None,
                "serviceLevel": row["Level of Service"].strip(),
                "servicePhone": service_phone,
                "issuedAt": issued,
                "expiresAt": expires,
            }
        )

    records.sort(key=lambda record: record["identifier"])
    if len(records) < 200 or len({record["identifier"] for record in records}) != len(records):
        raise RuntimeError("The Massachusetts export produced an implausible or duplicate in-state roster.")

    retrieved_at = datetime.strptime(source_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    payload = {
        "schemaVersion": 1,
        "stateCode": "MA",
        "identifierKind": "license",
        "sourceName": "Massachusetts Department of Public Health, Office of Emergency Medical Services",
        "sourceUrl": SOURCE_URL,
        "exportUrl": EXPORT_URL,
        "exportFile": export_name,
        "sourceDate": source_date,
        "retrievedAt": retrieved_at.date().isoformat(),
        "sourceRowCount": len(source_rows),
        "publishedTotal": len(records),
        "scope": "Current Ambulance Service License records with a Massachusetts-reported organization address.",
        "records": records,
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(
        json.dumps(
            {
                "sourceDate": source_date,
                "sourceRows": len(source_rows),
                "currentMassachusettsListings": len(records),
                "output": str(OUTPUT),
                "personalManagerNamesAndEmailFieldsIncluded": False,
            }
        )
    )


if __name__ == "__main__":
    main()
