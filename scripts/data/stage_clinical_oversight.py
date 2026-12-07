#!/usr/bin/env python3
"""Reconcile the official TX/FL oversight editions for review. Emit no private contact fields."""

import argparse
from collections import Counter, defaultdict
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import subprocess
import unicodedata
import xml.etree.ElementTree as ET
import zipfile

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[2]
REGISTRY = ROOT / "artifacts/ems-territory-intelligence/public/registry"
NS = {"pdf": "http://www.w3.org/1999/xhtml"}
TX_KINDS = {
    "provider": ("Emergency Medical Service Provider", "Medical_Director_License_Number", "license"),
    "first-responder": ("First Responder Organization", "MD_License_Number", "registration"),
}


def normalized(value):
    return " ".join(re.findall(r"[a-z0-9]+", unicodedata.normalize("NFKD", value).casefold()))


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def texas(path, kind, registered):
    credential, physician_column, namespace = TX_KINDS[kind]
    if path.stat().st_size > 12_000_000:
        raise ValueError("Texas roster exceeds size limit")
    with zipfile.ZipFile(path) as archive:
        if len(archive.infolist()) > 250 or sum(row.file_size for row in archive.infolist()) > 100_000_000:
            raise ValueError("Expanded Texas roster exceeds bounds")
    workbook = load_workbook(path, read_only=True, data_only=False, keep_links=False)
    try:
        if len(workbook.worksheets) != 1:
            raise ValueError("Expected one Texas roster worksheet")
        sheet = workbook.active
        if not 3 <= sheet.max_row <= 10_000 or not 25 <= sheet.max_column <= 100:
            raise ValueError("Unexpected Texas roster dimensions")
        rows = sheet.iter_rows()
        edition = datetime.strptime(next(rows)[0].value, "%m/%d/%Y").date().isoformat()
        headers = [cell.value for cell in next(rows)]
        required = ("License_Number", "License_Type", "License_Status", "Primary_Name",
                    "DBA_Name", "Medical_Director", physician_column)
        if any(headers.count(name) != 1 for name in required):
            raise ValueError("Unexpected Texas extended roster schema")
        columns = {name: headers.index(name) for name in required}
        credentials = defaultdict(set)
        counts = Counter()
        for row in rows:
            if all(cell.value in (None, "") for cell in row):
                continue
            if any(row[index].data_type == "f" for index in columns.values()):
                raise ValueError("Formula found in Texas roster identity fields")
            values = {name: row[index].value for name, index in columns.items()}
            identifier = values["License_Number"]
            if not isinstance(identifier, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 .-]{0,79}", identifier):
                raise ValueError("Unexpected Texas credential identifier")
            if values["License_Type"] != credential:
                raise ValueError("Unexpected Texas credential type")
            counts["rows"] += 1
            if not values["Medical_Director"]:
                counts["withoutMedicalDirector"] += 1
                continue
            counts["withMedicalDirector"] += 1
            director = normalized(values["Medical_Director"])
            relationship = (director, values[physician_column] or "")
            if relationship in credentials[identifier]:
                counts["duplicateRelationshipRows"] += 1
                continue
            credentials[identifier].add(relationship)
            if values[physician_column]:
                counts["withReportedPhysicianLicense"] += 1
            source = registered.get(f"TX-DSHS:{namespace}:{identifier}")
            if not source:
                counts["noExistingCredential"] += 1
                continue
            roster_names = {normalized(values[field] or "") for field in ("Primary_Name", "DBA_Name")} - {""}
            existing_names = {normalized(source.get(field) or "") for field in ("name", "dbaName")} - {""}
            if source["rosterKind"] != kind or source["status"] != values["License_Status"] or not roster_names & existing_names:
                counts["credentialConflict"] += 1
                continue
            counts["matchedExistingCredential"] += 1
        counts["credentialsWithMedicalDirector"] = len(credentials)
        counts["credentialsWithMultipleRelationships"] = sum(len(rows) > 1 for rows in credentials.values())
        return {"edition": edition, "sha256": sha256(path), "counts": dict(sorted(counts.items()))}
    finally:
        workbook.close()


def florida_director_rows(path):
    if path.stat().st_size > 5_000_000:
        raise ValueError("Florida director report exceeds size limit")
    result = subprocess.run(["pdftotext", "-bbox-layout", str(path), "-"], capture_output=True, check=True, timeout=30)
    if b"<!ENTITY" in result.stdout or len(result.stdout) > 10_000_000:
        raise ValueError("Unexpected extracted PDF format")
    pages = ET.fromstring(result.stdout).findall(".//pdf:page", NS)
    if not 1 <= len(pages) <= 100:
        raise ValueError("Unexpected Florida report page count")
    rows = []
    unexpected_layout = 0
    for page_number, page in enumerate(pages, 1):
        for block in page.findall(".//pdf:block", NS):
            lines = [" ".join(word.text for word in line.findall("pdf:word", NS))
                     for line in block.findall("pdf:line", NS)]
            if len(lines) == 2 and all(lines) and "," in lines[1]:
                rows.append((page_number, *lines))
            else:
                unexpected_layout += 1
    if not rows:
        raise ValueError("Florida director report has no recognized rows")
    return rows, len(pages), unexpected_layout


def florida(path, registered):
    rows, page_count, unexpected_layout = florida_director_rows(path)
    candidates = defaultdict(list)
    for record in registered:
        candidates[normalized(record["name"])].append(record)
    counts = Counter(rows=len(rows))
    if unexpected_layout:
        counts["unexpectedLayout"] = unexpected_layout
    matched = set()
    for _, organization, _ in rows:
        match = candidates[normalized(organization)]
        if not match:
            counts["noExactRosterName"] += 1
        elif len(match) != 1 or match[0]["identifier"] in matched:
            counts["nonuniqueRosterName"] += 1
        else:
            matched.add(match[0]["identifier"])
            counts["candidateLicenseLinks"] += 1
    return {"edition": None, "sha256": sha256(path), "pages": page_count, "counts": dict(sorted(counts.items()))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--texas-provider", type=Path, required=True)
    parser.add_argument("--texas-first-responder", type=Path, required=True)
    parser.add_argument("--florida-directors", type=Path, required=True)
    args = parser.parse_args()
    tx = json.loads((REGISTRY / "state-ems-review/TX-review.json").read_text())
    registered = {row["sourceKey"]: row for row in tx["records"]}
    fl = json.loads((REGISTRY / "state-ems/FL.json").read_text())
    output = {
        "texasProvider": texas(args.texas_provider, "provider", registered),
        "texasFirstResponder": texas(args.texas_first_responder, "first-responder", registered),
        "floridaDirectors": florida(args.florida_directors, fl["records"]),
        "floridaLicenseEdition": fl["sourceDate"],
    }
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
