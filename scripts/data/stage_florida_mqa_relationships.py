#!/usr/bin/env python3
"""Stage reviewed Florida oversight facts from a roster and direct MQA detail snapshots."""

import argparse
from collections import Counter, defaultdict
from datetime import date, datetime
from html.parser import HTMLParser
import json
from pathlib import Path
import re

from stage_clinical_oversight import REGISTRY, florida_director_rows, normalized, sha256

DATA = REGISTRY.parent.parent / "src/data"
CREDENTIALS = {"1501": ("ME", "MD"), "1901": ("OS", "DO")}
MEDICAL_SUFFIXES = {"md", "do"}


class BoardPage(HTMLParser):
    def __init__(self, document):
        super().__init__()
        self.fields = defaultdict(list)
        self.rows = []
        self.row = []
        self.capture = None
        self.text = []
        self.feed(document)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        if tag in {"h3", "dt", "dd", "em", "td"} and self.capture is None:
            self.capture = tag
            self.text = []

    def handle_data(self, data):
        if self.capture:
            self.text.append(data)

    def handle_endtag(self, tag):
        if tag == self.capture:
            value = " ".join("".join(self.text).split())
            if tag == "td":
                self.row.append(value)
            else:
                self.fields[tag].append(value)
            self.capture = None
        if tag == "tr" and self.row:
            self.rows.append(tuple(self.row))
            self.row = []


def identity_tokens(name):
    tokens = normalized(name).split()
    if tokens[-2:] in (["m", "d"], ["d", "o"]):
        tokens = tokens[:-2]
    return sorted(set(tokens) - MEDICAL_SUFFIXES)


def canonical_license(value):
    match = re.fullmatch(r"(ME|OS)0*([1-9][0-9]*)", value or "", re.I)
    return match.group(1).upper() + match.group(2) if match else None


def compatible_practitioner_name(source_name, basic):
    name = re.sub(r"\s+(?:M\.?D\.?|D\.?O\.?)$", "", source_name, flags=re.I).split()
    if len(name) < 2 or normalized(name[0]) != normalized(basic.get("first_name") or ""):
        return False
    last = normalized(basic.get("last_name") or "").split()
    if not last:
        return False
    # The roster's surname may include punctuation or whitespace, as in O'Leary.
    for first_last_word in range(1, len(name)):
        if normalized(" ".join(name[first_last_word:])).split() == last:
            middle = normalized(" ".join(name[1:first_last_word])).split()
            nppes_middle = normalized(basic.get("middle_name") or "").split()
            if not middle or not nppes_middle:
                return True
            return len(middle) == len(nppes_middle) and all(
                a == b or (min(len(a), len(b)) == 1 and a[0] == b[0])
                for a, b in zip(middle, nppes_middle)
            )
    return False


def valid_npi(value):
    if not re.fullmatch(r"[12][0-9]{9}", value):
        return False
    digits = [int(digit) for digit in reversed("80840" + value)]
    contributions = (divmod(digit * (1 + index % 2), 10) for index, digit in enumerate(digits))
    return sum(tens + ones for tens, ones in contributions) % 10 == 0


def matching_npi(path, license_number, name):
    if not path.is_file():
        return None
    payload = json.loads(path.read_text())
    matches = set()
    for record in payload.get("results", []):
        if record.get("enumeration_type") != "NPI-1" or record.get("basic", {}).get("status") != "A":
            continue
        basic = record["basic"]
        if not compatible_practitioner_name(name, basic):
            continue
        if any(field.get("state") == "FL" and canonical_license(field.get("license")) == license_number
               for field in record.get("taxonomies", [])):
            npi = str(record["number"])
            if valid_npi(npi):
                matches.add(npi)
    return next(iter(matches)) if len(matches) == 1 else None


def read_board(path, observed_on):
    locator = re.fullmatch(r"([0-9]{1,9})-(1501|1901)\.html", path.name)
    if not locator or path.stat().st_size > 2_000_000:
        raise ValueError(f"Invalid MQA snapshot {path.name}")
    code = locator.group(2)
    prefix, degree = CREDENTIALS[code]
    page = BoardPage(path.read_text())
    headings = page.fields["h3"]
    license_heading = next((i for i, line in enumerate(headings) if line.startswith("License Number: ")), 0)
    if not license_heading:
        raise ValueError(f"Missing physician heading in {path.name}")
    license_number = canonical_license(headings[license_heading].split(": ", 1)[1])
    as_of = next((line.removeprefix("Data As Of ") for line in page.fields["em"] if line.startswith("Data As Of ")), None)
    if not license_number or not license_number.startswith(prefix) or not as_of:
        raise ValueError(f"Invalid physician credentials in {path.name}")
    if datetime.strptime(as_of, "%m/%d/%Y").date() != observed_on:
        raise ValueError(f"MQA snapshot date differs from observed date in {path.name}")
    status_index = page.fields["dt"].index("License Status")
    if page.fields["dd"][status_index] != "Clear/Active":
        raise ValueError(f"Physician credential is not Clear/Active in {path.name}")
    source_name = headings[license_heading - 1]
    display_name = re.sub(r"\s+(?:M\.?D\.?|D\.?O\.?)$", "", source_name, flags=re.I).title()
    return page.rows, source_name, display_name + ", " + degree, license_number, int(locator.group(1)), int(code)


def stage(roster_pdf, board_dir, nppes_dir, observed_on, existing_ids):
    roster = json.loads((REGISTRY / "state-ems/FL.json").read_text())
    by_name = defaultdict(list)
    for record in roster["records"]:
        by_name[normalized(record["name"])].append(record)
    rows, _, _ = florida_director_rows(roster_pdf)
    roster_occurrences = Counter(normalized(provider) for _, provider, _ in rows)
    candidates = {}
    for page, provider, physician in rows:
        name_key = normalized(provider)
        profiles = by_name[name_key]
        if len(profiles) == 1 and roster_occurrences[name_key] == 1:
            candidates[profiles[0]["identifier"]] = (profiles[0], page, identity_tokens(physician))

    national_names = {row[0]: row[2] for row in json.loads((REGISTRY / "national/FL.json").read_text())}
    department_aliases = json.loads((DATA / "providerDepartmentAliases.json").read_text())["FL"]
    site_aliases = json.loads((DATA / "providerSiteAliases.json").read_text())["FL"]
    confirmed = defaultdict(list)
    counts = Counter()
    for snapshot in sorted(board_dir.glob("*.html")):
        board_rows, source_name, name, physician_license, record_id, profession = read_board(snapshot, observed_on)
        npi = matching_npi(nppes_dir / f"{physician_license}.json", physician_license, source_name) if nppes_dir else None
        counts["physicianPages"] += 1
        for row in board_rows:
            if len(row) != 5 or row[1] != "Service Provider" or not row[2].startswith("EMS Service Provider "):
                continue
            counts["boardServiceRelationships"] += 1
            reported_name, _, _, provider_id, effective_date = row
            if provider_id not in candidates:
                counts["unmatchedRosterCandidate"] += 1
                continue
            provider, page, person_tokens = candidates[provider_id]
            # A current roster and the exact board service license must name the same physician.
            if person_tokens != identity_tokens(source_name) or normalized(reported_name) != normalized(provider["name"]):
                counts["identityDisagreement"] += 1
                continue
            effective_on = datetime.strptime(effective_date, "%m/%d/%Y").date()
            if effective_on > observed_on or date.fromisoformat(provider["expiresAt"]) < observed_on:
                counts["dateConflict"] += 1
                continue
            key = "STATE-EMS:FL:license:" + provider_id
            registry_key = "FDID:FL:" + department_aliases[key] if key in department_aliases else site_aliases.get(key, key)
            registry_name = national_names.get(registry_key.replace("FDID:", "usfa:").replace("NPI:", "nppes:"))
            if registry_key == key:
                registry_name = provider["name"]
            if not registry_name:
                raise ValueError(f"Missing canonical directory identity for {provider_id}")
            confirmed[provider_id].append({
                "registryKey": registry_key, "registryName": registry_name,
                "providerLicense": provider_id, "providerRosterName": provider["name"],
                "physicianName": name, "physicianLicense": physician_license, "npi": npi,
                "boardRecord": record_id, "boardProfession": profession,
                "rosterPage": page, "reportedEffectiveOn": effective_on.isoformat(),
                "boardSnapshotSha256": sha256(snapshot),
            })
    output = []
    for identifier, matches in sorted(confirmed.items(), key=lambda item: int(item[0])):
        if len(matches) != 1:
            counts["ambiguousConfirmedRows"] += len(matches)
        elif identifier in existing_ids:
            counts["alreadyPublished"] += 1
        else:
            output.append(matches[0])
    counts["acceptedRelationships"] = len(output)
    counts["acceptedWithNpi"] = sum(bool(row["npi"]) for row in output)
    return {
        "observedOn": observed_on.isoformat(), "directorRosterSha256": sha256(roster_pdf),
        "serviceRosterAsOf": roster["sourceDate"], "counts": dict(sorted(counts.items())), "records": output,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("roster_pdf", type=Path)
    parser.add_argument("board_dir", type=Path)
    parser.add_argument("--nppes-dir", type=Path)
    parser.add_argument("--observed-on", type=date.fromisoformat, required=True)
    parser.add_argument("--already-published", nargs="*", default=[])
    args = parser.parse_args()
    batch = stage(args.roster_pdf, args.board_dir, args.nppes_dir, args.observed_on, set(args.already_published))
    print(json.dumps(batch, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
