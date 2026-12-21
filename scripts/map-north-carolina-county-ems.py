"""Resolve county-operated North Carolina ambulance agencies from pinned public sources."""

import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "artifacts/ems-territory-intelligence"
REGISTRY = APP / "public/registry"
OUTPUT = APP / "src/data/northCarolinaCountyEms.json"
EDITION = "2026-11-04"
OSFM_SHA256 = "c5d4fc9df928946b3df3c871745ac489e8f4a110edaa4e32940073e219b08e1c"
SOURCE_URL = "https://www.ncosfm.gov/nc-fire-department-rescue-ems-directory-including-fdid/open"
GROUND_EMERGENCY_CODES = {"A0427", "A0429", "A0433"}
GROUND_OR_GENERAL_AMBULANCE = {"3416L0300X", "341600000X"}
COUNTY_LEGAL_SUFFIX = (
    r"(?: GOVT| GOVERNMENT| LOCAL GOVERNMENT| ADMINISTRATIVE OFFICES| NORTH CAROLINA|"
    r" BOARD OF COMMISSIONERS| FINANCE DEPT| FINANCE OFFICE| OFFICE OF ACCOUNTANT|"
    r" OFFICE OF AUDITOR| OFFICE OF COUNTY FINANCE| OFFICE OF TREASURER)?"
)


def read_json(path):
    return json.loads(path.read_text())


def county_roster(pdf, counties):
    if hashlib.sha256(pdf.read_bytes()).hexdigest() != OSFM_SHA256:
        raise ValueError("Unexpected NC OSFM file. Verify the new edition before replacing the source pin.")
    pages = subprocess.check_output(["pdftotext", "-layout", str(pdf), "-"], text=True)
    county_name = None
    for page, body in enumerate(pages.split("\f"), 1):
        for line in body.splitlines():
            heading = re.match(r"^([A-Za-z. ]+ County)\s{3,}", line)
            if heading and heading[1] in counties:
                county_name = heading[1]
            agency = re.match(r"^(.+?)\s{3,}.*?\s(\d{5})\s*$", line)
            if not agency or not county_name:
                continue
            county_stem = re.escape(county_name.removesuffix(" County"))
            county_service = (
                county_stem + r"(?: Co(?:unty)?\.?)?"
                r" (?:E\.?M\.?S\.?|Emergency Medical Services|Ambulance(?: Services?)?)"
            )
            if re.fullmatch(county_service, agency[1], re.I):
                locality = re.search(r"\s{2,}([A-Za-z.' -]+),\s*NC\s+(\d{5})\b", line)
                yield county_name, agency[1], agency[2], page, locality


def nppes_details():
    rows = {}
    folder = REGISTRY / "nppes"
    for part in read_json(folder / "index.json")["chunks"]:
        if part["state"] != "NC":
            continue
        payload = gzip.decompress(base64.b64decode((folder / part["file"]).read_bytes()))
        if hashlib.sha256(payload).hexdigest() != part["sha256"]:
            raise ValueError("NPPES snapshot hash mismatch")
        for line in payload.splitlines():
            row = json.loads(line)
            rows[row["npi"]] = row
    return rows


def emergency_billing_ids():
    ids = set()
    for path in sorted((APP / "build/data").glob("medicare-2024-*.json.gz")):
        for npi, row in json.loads(gzip.decompress(path.read_bytes()))["providers"].items():
            if row[2] == "NC" and row[3] == "Ambulance Service Provider" and any(
                code in GROUND_EMERGENCY_CODES and (services or 0) > 0 for code, _, _, services, *_ in row[4]
            ):
                ids.add(npi)
    return ids


def normalized_name(value):
    return re.sub(r"[^a-z0-9]", "", value.lower().replace("emergency medical services", "ems").replace("county", "co"))


def match_roster(pdf):
    counties = {r["NAME"]: r["GEOID"] for r in read_json(ROOT / "scripts/fixtures/census-2026-county-identities.json")["counties"] if r["USPS"] == "NC"}
    registry = read_json(REGISTRY / "national/NC.json")
    known_fdids = {r[0] for r in registry if r[1] == "USFA"}
    nppes_rows = [r for r in registry if r[1] == "NPPES"]
    federal_names = {
        normalized_name(r[2]) for r in registry if r[1] == "USFA"
    } | {normalized_name(r["name"]) for r in read_json(REGISTRY / "neris-stations/NC.json")}
    locations = {r["key"]: r for r in read_json(REGISTRY / "locations/NC.json")}
    nppes = nppes_details()
    medicare = emergency_billing_ids()
    linked, pending = [], []
    for county, name, fdid, page, locality in county_roster(pdf, counties):
        county_fips = counties[county]
        row = {"serviceName": name, "fdid": fdid, "countyFips": county_fips, "page": page}
        stem = re.escape(county.removesuffix(" County"))
        government = re.compile(fr"(?:COUNTY OF {stem}|{stem} COUNTY){COUNTY_LEGAL_SUFFIX}", re.I)
        operating_names = {normalized_name(name), normalized_name(county + " EMS")}
        candidates = [
            (entry, nppes[entry[0][6:]])
            for entry in nppes_rows if entry[0][6:] in nppes and (
                government.fullmatch(entry[2]) or normalized_name(entry[2]) in operating_names
            )
        ]
        qualifies = []
        for entry, detail in candidates:
            npi = detail["npi"]
            location = locations.get("NPI:" + npi, {})
            located_county = location.get("countyFips")
            if detail.get("deactivationDate") or not GROUND_OR_GENERAL_AMBULANCE.intersection(detail["taxonomies"]) or npi not in medicare:
                continue
            if located_county and location.get("status") != "mapped":
                continue
            same_county = located_county == county_fips
            same_zip = locality and entry[5][:5] == locality[2]
            same_city = locality and normalized_name(entry[4]) == normalized_name(locality[1])
            if located_county and not same_county:
                continue
            if same_county:
                basis = "Same county in retained address snapshot"
            elif same_zip:
                basis = "Same five-digit ZIP as state roster"
            elif same_city:
                basis = "Same municipality as state roster"
            else:
                continue
            qualifies.append((entry, npi, basis))
        competing = any(
            normalized_name(nppes.get(entry[0][6:], {}).get("alternateName") or "") in operating_names
            for entry in nppes_rows if not government.fullmatch(entry[2]) and normalized_name(entry[2]) not in operating_names
        )
        if "usfa:NC:" + fdid in known_fdids or operating_names & federal_names or competing:
            pending.append({**row, "disposition": "Review existing federal operating identity"})
        elif len(qualifies) == 1:
            entry, npi, basis = qualifies[0]
            linked.append({
                **row, "npi": npi, "legalName": entry[2],
                "localityBasis": basis,
            })
        else:
            pending.append({
                **row,
                "disposition": "Multiple qualifying organizations" if qualifies else "Exact county, emergency ground ambulance billing and locality criteria did not resolve one organization",
                "candidateNpis": [detail["npi"] for _, detail in candidates],
            })
    if len({r["fdid"] for r in linked + pending}) != len(linked) + len(pending):
        raise ValueError("Duplicate state provider identity")
    if len({r["npi"] for r in linked}) != len(linked):
        raise ValueError("One billing identity matches multiple state providers")
    return {"edition": EDITION, "sourceUrl": SOURCE_URL, "sourceSha256": OSFM_SHA256, "linked": linked, "pending": pending}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path, help="Official pinned North Carolina state directory PDF")
    parser.add_argument("--check", action="store_true", help="Verify the retained snapshot against the source")
    args = parser.parse_args()
    snapshot = match_roster(args.pdf)
    output = json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n"
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text() != output:
            parser.exit(1, "North Carolina county EMS mapping snapshot differs from regenerated output\n")
    else:
        OUTPUT.write_text(output)
    print(f"North Carolina county EMS: {len(snapshot['linked'])} linked, {len(snapshot['pending'])} for review")


if __name__ == "__main__":
    main()
