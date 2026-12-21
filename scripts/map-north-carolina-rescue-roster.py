"""Map the next North Carolina roster format from the pinned December 3, 2026 directory.

The November 4 county EMS cohort stays pinned separately. This pass reads county
rescue squads and county or municipal fire-EMS names that are outside that
cohort. A link requires the retained billing organization's own name, an
ambulance taxonomy, emergency ground-ambulance claims, and a concordant
locality. A county government name is not a rescue squad. A city is not a county.
"""

import argparse
import base64
import gzip
import hashlib
import json
import re
from pathlib import Path

import pypdfium2 as pdfium

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "artifacts/ems-territory-intelligence"
REGISTRY = APP / "public/registry"
OUTPUT = APP / "src/data/northCarolinaRescueRoster.json"
COUNTY_COHORT = APP / "src/data/northCarolinaCountyEms.json"
EDITION = "2026-12-03"
OSFM_SHA256 = "8183d2c68c20cfe0f6d564c9a3c56bf055e7b43308fe7470dc69bb4b154c1e94"
SOURCE_URL = "https://www.ncosfm.gov/nc-fire-department-rescue-ems-directory-including-fdid/open"
GROUND_EMERGENCY_CODES = {"A0427", "A0429", "A0433"}
GROUND_OR_GENERAL_AMBULANCE = {"3416L0300X", "341600000X"}
NEXT_FORMAT = re.compile(
    r"^(?:The )?("
    r"[A-Za-z.' -]+? County Rescue Squad(?:, Inc\.?)?"
    r"|[A-Za-z.' -]+? Co\. Rescue Squad"
    r"|(?:City|Town|Village) of [A-Za-z.' -]+ (?:Fire\s*/\s*Rescue|Fire and EMS)"
    r"|[A-Za-z.' -]+? Co(?:unty)?\.? (?:Fire and EMS|Fire\s*/\s*Rescue)"
    r")",
    re.I,
)


def read_json(path):
    return json.loads(path.read_text())


def normalized_name(value):
    return re.sub(
        r"[^a-z0-9]",
        "",
        re.sub(r",?\s+inc\.?$", "", value.lower())
        .replace("emergency medical services", "ems")
        .replace("county", "co"),
    )


def page_lines(page):
    textpage = page.get_textpage()
    chars = []
    for index in range(textpage.count_chars()):
        character = textpage.get_text_range(index, 1)
        if not character:
            continue
        left, bottom, right, _top = textpage.get_charbox(index)
        chars.append((((left + right) / 2), bottom, character))
    chars.sort()
    lines = []
    for center, bottom, character in chars:
        if not lines or abs(center - lines[-1][0]) > 3.2:
            lines.append([center, [(bottom, character)]])
        else:
            lines[-1][0] = (lines[-1][0] * len(lines[-1][1]) + center) / (len(lines[-1][1]) + 1)
            lines[-1][1].append((bottom, character))
    rendered = []
    for _center, items in sorted(lines, key=lambda item: item[0]):
        items.sort()
        text = "".join(character for _bottom, character in items).strip()
        if text:
            rendered.append(text)
    return rendered


def header_county(lines, counties_by_length):
    blob = re.sub(r"[^A-Za-z]", "", "".join(lines[:8])).lower()
    for name in counties_by_length:
        if re.sub(r"[^A-Za-z]", "", name).lower() in blob:
            return name
    return None


def directory_rows(pdf, counties):
    by_length = sorted(counties, key=len, reverse=True)
    current = None
    targeted = []
    fdid_lines = {}
    for page_number, page in enumerate(pdf, 1):
        lines = page_lines(page)
        found = header_county(lines, by_length)
        if found:
            current = found
        if not current:
            continue
        for line in lines:
            fdid = re.search(r"(\d{5})\s*$", line)
            if not fdid or "FDID" in line:
                continue
            fdid_lines.setdefault(fdid.group(1), []).append({
                "line": line,
                "countyFips": counties[current],
                "page": page_number,
            })
            name_match = NEXT_FORMAT.match(line)
            if not name_match:
                continue
            name = re.sub(r"\s+", " ", name_match.group(1)).strip()
            if re.search(r"volunteer|corporation", name, re.I):
                continue
            cities = re.findall(r"([A-Z][a-z]+(?:[ -][A-Z][a-z]+){0,3}),\s*NC\s+(\d{5})", line)
            city, zip_code = cities[-1] if cities else (None, None)
            targeted.append({
                "serviceName": name,
                "fdid": fdid.group(1),
                "county": current,
                "countyFips": counties[current],
                "page": page_number,
                "city": city,
                "zip": zip_code,
            })
    return targeted, fdid_lines


def nppes_details():
    folder = REGISTRY / "nppes"
    part = next(item for item in read_json(folder / "index.json")["chunks"] if item["state"] == "NC")
    payload = gzip.decompress(base64.b64decode((folder / part["file"]).read_bytes()))
    if hashlib.sha256(payload).hexdigest() != part["sha256"]:
        raise ValueError("NPPES snapshot hash mismatch")
    return {row["npi"]: row for row in (json.loads(line) for line in payload.splitlines())}


def emergency_billing_ids():
    ids = set()
    for path in sorted((APP / "build/data").glob("medicare-2024-*.json.gz")):
        for npi, row in json.loads(gzip.decompress(path.read_bytes()))["providers"].items():
            if row[2] == "NC" and row[3] == "Ambulance Service Provider" and any(
                code in GROUND_EMERGENCY_CODES and (services or 0) > 0
                for code, _, _, services, *_ in row[4]
            ):
                ids.add(npi)
    return ids


def organization_names(entry, detail):
    names = [entry[2]]
    alternate = detail.get("alternateName") or ""
    if alternate and alternate not in {"<UNAVAIL>", "UNAVAIL"}:
        names.append(alternate)
    return names


def match_roster(pdf):
    if hashlib.sha256(Path(pdf).read_bytes()).hexdigest() != OSFM_SHA256:
        raise ValueError("Unexpected NC OSFM file. This pass is pinned to the December 3, 2026 edition.")
    counties = {
        row["NAME"]: row["GEOID"]
        for row in read_json(ROOT / "scripts/fixtures/census-2026-county-identities.json")["counties"]
        if row["USPS"] == "NC"
    }
    cohort = read_json(COUNTY_COHORT)
    cohort_rows = {row["fdid"]: row for row in cohort["linked"] + cohort["pending"]}
    if cohort["sourceSha256"] != "c5d4fc9df928946b3df3c871745ac489e8f4a110edaa4e32940073e219b08e1c":
        raise ValueError("County EMS cohort pin changed")
    parsed, fdid_lines = directory_rows(pdfium.PdfDocument(str(pdf)), counties)
    for fdid, saved in cohort_rows.items():
        hits = [
            hit for hit in fdid_lines.get(fdid, [])
            if normalized_name(hit["line"]).startswith(normalized_name(saved["serviceName"]))
        ]
        if len(hits) != 1 or hits[0]["countyFips"] != saved["countyFips"]:
            raise ValueError("December directory no longer contains pinned county EMS row " + fdid)
    registry = read_json(REGISTRY / "national/NC.json")
    known_fdids = {row[0] for row in registry if row[1] == "USFA"}
    federal_names = {normalized_name(row[2]) for row in registry if row[1] == "USFA"} | {
        normalized_name(row["name"]) for row in read_json(REGISTRY / "neris-stations/NC.json")
    }
    nppes_rows = [row for row in registry if row[1] == "NPPES"]
    locations = {row["key"]: row for row in read_json(REGISTRY / "locations/NC.json")}
    nppes = nppes_details()
    medicare = emergency_billing_ids()
    used_npis = {row["npi"] for row in cohort["linked"]}
    linked, pending = [], []
    seen = set()
    for row in parsed:
        if row["fdid"] in cohort_rows or row["fdid"] in seen:
            continue
        seen.add(row["fdid"])
        targets = {normalized_name(row["serviceName"])}
        candidates = []
        for entry in nppes_rows:
            npi = entry[0][6:]
            detail = nppes.get(npi)
            if detail and any(normalized_name(name) in targets for name in organization_names(entry, detail)):
                candidates.append((entry, detail))
        qualifies = []
        for entry, detail in candidates:
            npi = detail["npi"]
            location = locations.get("NPI:" + npi, {})
            located_county = location.get("countyFips")
            if (
                detail.get("deactivationDate")
                or not GROUND_OR_GENERAL_AMBULANCE.intersection(detail.get("taxonomies") or [])
                or npi not in medicare
                or npi in used_npis
            ):
                continue
            if located_county and location.get("status") != "mapped":
                continue
            if located_county and located_county != row["countyFips"]:
                continue
            same_county = located_county == row["countyFips"]
            same_zip = row["zip"] and str(entry[5])[:5] == row["zip"]
            same_city = row["city"] and normalized_name(entry[4]) == normalized_name(row["city"])
            if same_county:
                basis = "Same county in retained address snapshot"
            elif same_zip:
                basis = "Same five-digit ZIP as state roster"
            elif same_city:
                basis = "Same municipality as state roster"
            else:
                continue
            qualifies.append((entry, npi, basis))
        identity = {
            "serviceName": row["serviceName"],
            "fdid": row["fdid"],
            "countyFips": row["countyFips"],
            "page": row["page"],
        }
        if "usfa:NC:" + row["fdid"] in known_fdids or targets & federal_names:
            pending.append({**identity, "disposition": "Review existing federal operating identity"})
        elif len(qualifies) == 1:
            entry, npi, basis = qualifies[0]
            linked.append({**identity, "npi": npi, "legalName": entry[2], "localityBasis": basis})
        else:
            pending.append({
                **identity,
                "disposition": (
                    "Multiple exact billing organizations"
                    if len(qualifies) > 1
                    else "Exact rescue or fire-EMS name, ambulance taxonomy, emergency ground billing and locality did not resolve one organization"
                ),
                "candidateNpis": [detail["npi"] for _entry, detail in candidates],
            })
    if len({row["npi"] for row in linked}) != len(linked):
        raise ValueError("One billing identity matches multiple rescue providers")
    linked.sort(key=lambda row: row["fdid"])
    pending.sort(key=lambda row: row["fdid"])
    return {
        "edition": EDITION,
        "sourceUrl": SOURCE_URL,
        "sourceSha256": OSFM_SHA256,
        "format": "County rescue squads and county or municipal fire-EMS names outside the November 4 county EMS cohort. An incorporated squad is linked only to its own billing name.",
        "linked": linked,
        "pending": pending,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path, help="December 3, 2026 North Carolina OSFM directory PDF")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    snapshot = match_roster(args.pdf)
    output = json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n"
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text() != output:
            parser.exit(1, "North Carolina rescue roster snapshot differs from regenerated output\n")
    else:
        OUTPUT.write_text(output)
    print(
        f"North Carolina rescue roster: {len(snapshot['linked'])} linked, {len(snapshot['pending'])} held"
    )


if __name__ == "__main__":
    main()
