"""Reconcile retained federal ambulance evidence against a baseline public build."""

import argparse
import base64
from collections import Counter, defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import re
import unicodedata
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "artifacts/ems-territory-intelligence"
REGISTRY = APP / "public/registry"
SOURCE = ROOT / "scripts/data/evidence"
OUTPUT = APP / "src/data/nationalAmbulanceReconciliation.json"
BASELINE_COMMIT = "909cff9c9191b39a8b36af0edae2a1ea11e605f8"
CENSUS = ROOT / "scripts/fixtures/census-2026-county-identities.json"
GROUND_CODES = {"A0427", "A0429", "A0433"}
GROUND_TAXONOMIES = {"341600000X", "3416L0300X"}
GOVERNMENT = r"CITY AND COUNTY|COUNTY|PARISH|CITY|TOWN|TOWNSHIP|VILLAGE|BOROUGH|MUNICIPALITY"
OFFICE = re.compile(
    r"\s+(?:BOARD OF (?:COUNTY )?COMMISSIONERS|GOVERNMENT|GOVT|OFFICE OF [A-Z ]+|"
    r"FINANCE (?:DEPARTMENT|DEPT|OFFICE)|ADMINISTRATIVE OFFICES|COUNTY CLERK|COMMISSIONERS)$"
)
TRANSPORT = re.compile(
    r"\s+(?:DEPARTMENT OF )?(?:VOLUNTEER )?(?:EMERGENCY MEDICAL SERVICES?|EMS|"
    r"AMBULANCE(?: SERVICES?| DIVISION| DEPARTMENT)?)$"
)
SERVICE_END = re.compile(
    r"\s+(?:VOLUNTEER )?(?:FIRE AND EMS|FIRE EMS|FIRE RESCUE|FIRE DEPARTMENT|FIRE DISTRICT|"
    r"FIRE PROTECTION DISTRICT|EMS|AMBULANCE(?: SERVICE)?|RESCUE)$"
)
UNRELATED = re.compile(r"\b(?:FIRE|RESCUE|NON EMERGENCY|NONEMERGENCY|AIR|HOSPITAL|WHEELCHAIR)\b")
SEPARATE_OPERATING_BRANCHES = {
    "1205417243": "https://emergencyservices.honolulu.gov/contact-us/",
    "1396718581": "https://www.westportct.gov/government/departments-a-z/emergency-medical-services",
}
CURRENT_MUNICIPAL_COUNTIES = {
    "1396718581": {
        "countyFips": "09190", "city": "WESTPORT",
        "sourceUrl": "https://portal.ct.gov/-/media/OPM/IGPP/Municipal-Directories/Municipalities-Planning-Region-COG.pdf#page=5",
    },
}
PUBLIC_FIRE_EMS = {
    "1992805022": (
        "FDID:DC:11001", "DC FIRE AND EMS DEPARTMENT",
        "GOVERNMENT OF THE DISTRICT OF COLUMBIA OFFICE OF TAX AND REVENUE",
        "https://fems.dc.gov/page/ambulance-billing-policy",
    ),
    "1245218742": (
        "FDID:MS:17012", "OLIVE BRANCH FIRE DEPT AMBULANCE", "CITY OF OLIVE BRANCH",
        "https://www.obms.us/175/EMS-Division",
    ),
    "1306870381": (
        "FDID:VT:04114", "BURLINGTON FIRE DEPARTMENT AMBULANCE", "CITY OF BURLINGTON VERMONT",
        "https://www.burlingtonvt.gov/175/Emergency-Medical-Services",
    ),
}


def read_json(path):
    return json.loads(path.read_text())


def digest(payload):
    return hashlib.sha256(payload).hexdigest()


def load_evidence(name):
    root = SOURCE / name / "2026-11-26"
    manifest = read_json(root / "manifest.json")
    archive = root / "original.zip"
    if digest(archive.read_bytes()) != manifest["archiveSha256"]:
        raise ValueError("Retained archive does not match manifest: " + name)
    with ZipFile(archive) as bundle:
        payload = bundle.read("report.json")
    if digest(payload) != manifest["reportSha256"]:
        raise ValueError("Retained report does not match manifest: " + name)
    return json.loads(payload), manifest["reportSha256"]


def normalized(value):
    return " ".join(re.findall(r"[A-Z0-9]+", unicodedata.normalize("NFKD", value or "").upper()))


def civic_place(value):
    value = OFFICE.sub("", value)
    for rule in (rf"^(?:{GOVERNMENT}) OF (.+)$", rf"^(.+) (?:{GOVERNMENT})$"):
        match = re.fullmatch(rule, value)
        if match:
            return match[1]
    return None


def service_place(value):
    value = re.sub(r"\bE M S\b", "EMS", normalized(value))
    trimmed = TRANSPORT.sub("", value)
    if trimmed == value:
        trimmed = SERVICE_END.sub("", value)
    return civic_place(trimmed) or trimmed


def fire_name(value):
    value = normalized(value)
    if not re.search(r"\bFIRE\b", value):
        return None
    value = re.sub(r"\b(?:INCORPORATED|INC|CORPORATION|CORP|NUMBER|NO)\b", "", value)
    value = re.sub(r"\bVOL\b", "VOLUNTEER", value)
    return " ".join(re.sub(r"\bCO\b", "COMPANY", value).split())


def practice_address(location):
    evidence = location.get("primaryAddressEvidence") or {}
    address = evidence.get("originalAddress") or location.get("address")
    if not address or location["status"] in ("review", "historical"):
        return None
    street = normalized(address["street"])
    if (not re.match(r"^[0-9]+[A-Z]? ", street) or "PO BOX" in street or "P O BOX" in street
            or not normalized(address["city"]) or not re.fullmatch(r"[0-9]{5}", address["zip"][:5])):
        return None
    directions = {"STREET": "ST", "ROAD": "RD", "AVENUE": "AVE", "DRIVE": "DR",
                  "BOULEVARD": "BLVD", "HIGHWAY": "HWY", "LANE": "LN", "COURT": "CT",
                  "NORTH": "N", "EAST": "E", "SOUTH": "S", "WEST": "W"}
    return (" ".join(directions.get(word, word) for word in street.split()),
            normalized(address["city"]), address["state"], address["zip"][:5])


def route_key(ref):
    if ref["source"] == "state-ems":
        kind = "license" if ref["state"] in ("FL", "MA") else "agency-code"
        return f"STATE-EMS:{ref['state']}:{kind}:{ref['id']}"
    if ref["source"] == "neris":
        return "NERIS:" + ref["id"]
    return ref["id"].replace("nppes:", "NPI:", 1).replace("usfa:", "FDID:", 1)


def ground_claims():
    by_state = defaultdict(set)
    for path in sorted((APP / "build/data").glob("medicare-2024-*.json.gz")):
        for npi, row in json.loads(gzip.decompress(path.read_bytes()))["providers"].items():
            if row[3] == "Ambulance Service Provider" and any(
                service[0] in GROUND_CODES and (service[3] or 0) > 0 for service in row[4]
            ):
                by_state[row[2]].add(npi)
    return by_state


def active_ambulance_records():
    records = defaultdict(dict)
    root = REGISTRY / "nppes"
    for part in read_json(root / "index.json")["chunks"]:
        payload = gzip.decompress(base64.b64decode((root / part["file"]).read_bytes()))
        if digest(payload) != part["sha256"]:
            raise ValueError("NPPES source integrity check failed")
        for line in payload.splitlines():
            row = json.loads(line)
            if not row["deactivationDate"] and GROUND_TAXONOMIES.intersection(row["taxonomies"]):
                records[part["state"]][row["npi"]] = row
    return records


def existing_billing_links(state, baseline, data, keys):
    by_npi = defaultdict(set)
    for source, direct in (("providerDepartmentAliases.json", True), ("providerSiteAliases.json", False)):
        for key, target in data[source].get(state, {}).items():
            if key.startswith("NPI:"):
                by_npi[key[4:]].add(f"FDID:{state}:{target}" if direct else target)
    for key, npi in data["fireBillingIdentityMatches.json"].items():
        if key in keys:
            by_npi[npi].add(key)
    for key, link in read_json(baseline / f"billing-links-{state}.json").items():
        if key in keys:
            by_npi[link["npi"]].add(key)
    return by_npi


def match_state(state, state_name, baseline, census, registry_details, claims, pairs, dba, crosswalks, zip_counties):
    rows = read_json(baseline / f"{state}.json")
    by_key = {route_key(row["ref"]): row for row in rows}
    source = {
        row[0][6:]: row for row in read_json(REGISTRY / "national" / f"{state}.json") if row[1] == "NPPES"
    }
    places = {row["key"]: row for row in read_json(REGISTRY / "locations" / f"{state}.json")}
    known = existing_billing_links(state, baseline, crosswalks, by_key)
    reserved_profiles = set().union(*known.values())
    occupied_names = defaultdict(set)
    occupied_service_places = defaultdict(set)
    fire_sites = defaultdict(set)
    for row in rows:
        profile = route_key(row["ref"])
        for name in [row["name"], *row.get("aliases", [])]:
            occupied_names[normalized(name)].add(profile)
            occupied_service_places[service_place(name)].add(profile)
        address = practice_address(places.get(profile, {}))
        name = fire_name(row["name"])
        if profile.startswith("FDID:") and name and address and row["county"]:
            fire_sites[name, address].add(profile)
    proposed_billing = defaultdict(list)
    proposed_operating = defaultdict(list)
    counts = Counter({name: 0 for name in (
        "reviewed", "alreadyRepresented", "ineligibleOrInactive", "existingIdentityConflict",
        "confirmedBilling", "confirmedOperating", "awaitingSource", "unresolvedLocality", "ambiguous",
    )})
    counts["reviewed"] = len(claims)

    for npi in sorted(claims):
        registry = source.get(npi)
        details = registry_details.get(npi)
        key = "NPI:" + npi
        if (key in by_key or npi in known) and not (npi in known and len(known[npi]) > 1):
            counts["alreadyRepresented"] += 1
            continue
        if not registry or not details or registry[9]:
            counts["ineligibleOrInactive"] += 1
            continue
        if len(known[npi]) > 1:
            counts["existingIdentityConflict"] += 1
            continue
        pair = pairs.get(npi)
        if pair:
            target = pair["donorPrimaryKey"]
            record = by_key.get(target)
            if (
                not record or target in reserved_profiles
                or pair["state"] != state
                or normalized(record["name"]) != normalized(pair["donorOriginalName"])
                or normalized(registry[2]) != normalized(pair["primaryName"])
                or not record["county"]
                or pair["nativeCountyBinding"].get("countyFips") != record["county"]
            ):
                counts["existingIdentityConflict"] += 1
            else:
                proposed_billing[target].append({
                    "target": target, "npi": npi, "legalName": registry[2],
                    "providerName": record["name"], "countyFips": record["county"],
                    "basis": "Reciprocal CMS and USFA source identity",
                    "usfaRow": pair["usfaNativeRecord"]["sourceRowNumber"],
                })
            continue
        location = places.get(key, {})
        name_and_address = fire_sites[fire_name(registry[2]), practice_address(location)]
        if len(name_and_address) > 1:
            counts["ambiguous"] += 1
            continue
        if name_and_address:
            [target] = name_and_address
            record = by_key[target]
            if target in reserved_profiles or (location.get("countyFips") and location["countyFips"] != record["county"]):
                counts["existingIdentityConflict"] += 1
            else:
                proposed_billing[target].append({
                    "target": target, "npi": npi, "legalName": registry[2],
                    "providerName": record["name"], "countyFips": record["county"],
                    "basis": "Exact fire organization name and practice address",
                })
            continue
        if npi in PUBLIC_FIRE_EMS:
            target, operating_dba, legal_name, source_url = PUBLIC_FIRE_EMS[npi]
            record = by_key.get(target)
            matches = [x for x in dba.get(npi, [])
                       if normalized(x["native"]["Provider Other Organization Name"]) == operating_dba]
            if not record or target in reserved_profiles or registry[2] != legal_name or not matches:
                counts["existingIdentityConflict"] += 1
            else:
                proposed_billing[target].append({
                    "target": target, "npi": npi, "legalName": registry[2],
                    "providerName": record["name"], "countyFips": record["county"],
                    "basis": "CMS registered DBA and public agency ambulance record",
                    "sourceRows": [row["sourceRowNumber"] for row in matches],
                    "corroborationUrl": source_url,
                })
            continue
        legal_name = normalized(registry[2])
        legal_name = re.sub(rf"( COUNTY) {re.escape(normalized(state_name))}(?= |$)", r"\1", legal_name)
        place = civic_place(legal_name)
        names = {}
        if place:
            for witness in dba.get(npi, []):
                native = witness["native"]["Provider Other Organization Name"].strip()
                name = re.sub(r"\bE M S\b", "EMS", normalized(native))
                if TRANSPORT.search(name) and not UNRELATED.search(name) and service_place(name) == place:
                    names.setdefault(name, witness)
        if not names:
            counts["awaitingSource"] += 1
            continue
        if len(names) != 1:
            counts["ambiguous"] += 1
            continue
        [name] = names
        corroboration = SEPARATE_OPERATING_BRANCHES.get(npi)
        if occupied_names[name] or (occupied_service_places[place] and not corroboration):
            counts["existingIdentityConflict"] += 1
            continue
        region = location.get("countyFips") or ""
        county = region if location.get("status") == "mapped" else zip_counties.get(registry[5][:5], "")
        official_county = CURRENT_MUNICIPAL_COUNTIES.get(npi)
        if official_county and normalized(registry[4]) == official_county["city"] and not region:
            county = official_county["countyFips"]
        if location.get("status") in ("review", "historical") or not county or census.get(county) != state:
            counts["unresolvedLocality"] += 1
            continue
        if (region and region != county) or (registry[6] and registry[6] != county):
            counts["unresolvedLocality"] += 1
            continue
        witness = names[name]
        proposed_operating[place].append({
            "npi": npi, "legalName": registry[2],
            "serviceName": witness["native"]["Provider Other Organization Name"].strip(),
            "sourceRow": witness["sourceRowNumber"], "countyFips": county,
            **({"corroborationUrl": corroboration} if corroboration else {}),
            **({"countySourceUrl": official_county["sourceUrl"]} if official_county else {}),
        })

    result = {}
    for name, group in (("Billing", proposed_billing), ("Operating", proposed_operating)):
        resolved = []
        for matches in group.values():
            if len(matches) == 1:
                resolved.extend(matches)
            else:
                counts["ambiguous"] += len(matches)
        counts["confirmed" + name] = len(resolved)
        result[name.lower()] = sorted(resolved, key=lambda row: row["npi"])
    if sum(counts.values()) != 2 * counts["reviewed"]:
        raise ValueError("State billing reconciliation does not partition its source rows: " + state)
    return counts, result


def derive(baseline):
    baseline = baseline.resolve()
    by_state = read_json(REGISTRY / "national/index.json")["stateNames"]
    baseline_counts = {state: len(read_json(baseline / f"{state}.json")) for state in by_state}
    if len(baseline_counts) != 51 or sum(baseline_counts.values()) != 45426:
        raise ValueError("Use the built public provider directory from the pinned baseline commit")
    other, other_sha = load_evidence("primary-nppes-other-names")
    phone, phone_sha = load_evidence("primary-nppes-phone-dba-identity")
    dba = defaultdict(list)
    for row in other["selectedNativeRows"]:
        if row["native"]["Provider Other Organization Name Type Code"] == "3":
            dba[row["native"]["NPI"]].append(row)
    pairs = {r["key"][4:]: r for r in phone["candidatePairs"]}
    census = {r["GEOID"]: r["USPS"] for r in read_json(CENSUS)["counties"]}
    registry = active_ambulance_records()
    claims = ground_claims()
    zip_counties = json.loads(gzip.decompress((APP / "build/data/single-county-zcta.json.gz").read_bytes()))
    crosswalks = {
        name: read_json(APP / "src/data" / name)
        for name in ("providerDepartmentAliases.json", "providerSiteAliases.json", "fireBillingIdentityMatches.json")
    }
    output = {
        "schemaVersion": 1, "baseline": BASELINE_COMMIT, "nppesEdition": "2026-11-09",
        "medicareYear": 2024, "sourceReportSha256": {"otherNames": other_sha, "reciprocalPhone": phone_sha},
        "states": {}, "billing": {}, "operating": {},
    }
    for state in sorted(baseline_counts):
        counts, result = match_state(
            state, by_state[state], baseline, census, registry[state], claims[state], pairs, dba, crosswalks, zip_counties,
        )
        output["states"][state] = dict(counts)
        for kind, rows in result.items():
            if rows:
                output[kind][state] = rows
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path, help="Built dist/public/data/providers from the pinned baseline")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result = derive(args.baseline)
    encoded = json.dumps(result, indent=2, ensure_ascii=False) + "\n"
    if args.check:
        if OUTPUT.read_text() != encoded:
            parser.exit(1, "National reconciliation snapshot differs from regenerated output\n")
    else:
        OUTPUT.write_text(encoded)
    totals = Counter()
    for counts in result["states"].values():
        totals.update(counts)
    print(json.dumps({"jurisdictions": len(result["states"]), **totals}, sort_keys=True))


if __name__ == "__main__":
    main()
