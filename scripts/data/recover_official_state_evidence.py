"""Acquire official state identity/award editions into the existing evidence pipeline.

Original PDF bytes and exact layout are retained, and every parsed row carries a
source locator. Official identity pairs are evidence, not permission to merge
accounts or assign equipment. This stage never modifies application assets.
"""
import argparse
import hashlib
import json
import re
import subprocess
from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

SOURCES = {
    "MN": "https://assets.dps.mn.gov/files/sfm/minnesota_fire_departments_fdid_nerisid.pdf",
    "WV": "https://firemarshal.wv.gov/media/39817/download?inline=",
    "ID": "https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf",
}
STATES = {"MN": "27", "WV": "54"}
ANCHORS = {"MN": ("69128", "FD27137255"), "WV": ("49101", "FD54097445")}
MAX_BYTES = 20 * 1024 * 1024


def digest(data):
    return hashlib.sha256(data).hexdigest()


def normalized(value):
    return " ".join(value.split())


def name_key(value):
    return " ".join(re.findall(r"[a-z0-9]+", value.lower()))


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def source_lines(layout):
    pages = layout.split("\f")
    if pages and not pages[-1].strip():
        pages.pop()
    for page, text in enumerate(pages, 1):
        for number, line in enumerate(text.splitlines(), 1):
            if line.strip():
                yield page, number, line


def parse_crosswalk(state, layout):
    """Preserve all identifier-bearing lines, including ambiguous or incomplete rows."""
    if state not in STATES:
        raise ValueError("Unsupported official state edition")
    records, held = [], []
    for page, line_no, line in source_lines(layout):
        line = line.strip()
        if state == "MN":
            match = re.fullmatch(r"(.+?)\s+([A-Z0-9]{5})\s+(FD27\d{6})", line)
            if match:
                name, fdid, neris = match.groups()
                county = None
        else:
            match = re.fullmatch(r"(FD54)\s*(\d{3})\s*(\d{3})\s+(.+?)\s+([A-Z0-9]{5})\s+(.+)", line)
            if match:
                prefix, part, suffix, name, fdid, county = match.groups()
                neris = prefix + part + suffix
        if match:
            records.append({"state": state, "fdid": fdid, "nerisId": neris,
                            "departmentName": normalized(name),
                            "reportedCounty": normalized(county) if county else None,
                            "page": page, "line": line_no, "sourceText": line})
        elif re.search(r"FD(?:27|54)|\b[A-Z]?\d{4,5}\b", line):
            # Header dates and page markers are retained too; they do not
            # silently become a department or disappear from the receipt.
            held.append({"page": page, "line": line_no, "sourceText": line,
                         "disposition": "unparsed_identifier_bearing_line"})
    return records, held


def classify_crosswalk(state, rows, registry, neris_rows, direct_aliases, site_aliases):
    """Compare source pairs to existing native identities, never infer a merge."""
    fire = {row[0].removeprefix("usfa:" + state + ":"): row for row in registry
            if row[1] == "USFA" and row[0].startswith("usfa:" + state + ":")}
    current = {row["id"]: row for row in neris_rows if row["state"] == state}
    targets, reverse = defaultdict(set), defaultdict(set)
    for row in rows:
        targets[row["nerisId"]].add(row["fdid"])
        reverse[row["fdid"]].add(row["nerisId"])
    output = []
    for row in rows:
        fdid, nid = row["fdid"], row["nerisId"]
        key = "NERIS:" + nid
        wanted = "FDID:" + state + ":" + fdid
        existing = {"FDID:" + state + ":" + direct_aliases[key]} if key in direct_aliases else set()
        if key in site_aliases:
            existing.add(site_aliases[key])
        old, new = fire.get(fdid), current.get(nid)
        if len(targets[nid]) != 1 or len(reverse[fdid]) != 1:
            status = "conflicting_official_pair"
        elif existing and existing != {wanted}:
            status = "conflicting_existing_alias"
        elif not old or not new:
            status = "native_identity_missing_from_current_catalog"
        elif existing == {wanted}:
            status = "existing_alias_confirmed_by_authority"
        elif not (name_key(row["departmentName"]) in {name_key(old[2]), name_key(new["name"])}):
            status = "official_pair_requires_name_or_history_review"
        else:
            status = "official_pair_with_both_native_identities"
        output.append({**row, "disposition": status, "fdidKey": wanted, "nerisKey": key,
                       "existingAliasTargets": sorted(existing),
                       "registryName": old[2] if old else None,
                       "registryCounty": old[6] if old else None,
                       "nerisName": new["name"] if new else None,
                       "nerisReportedCity": new["address"][2] if new else None,
                       "canonicalMergeAuthorized": False})
    return output


def parse_idaho(layout):
    """Read exact FY2027 printed table, not inferred equipment or purchase data."""
    if not re.search(r"FY\s*2027", layout, flags=re.I):
        raise ValueError("FY2027 edition heading missing")
    rows, section, sequence = [], None, 0
    for page, line_no, raw in source_lines(layout):
        heading = re.sub(r"\s+", "", raw).casefold()
        if heading in {"vehicles", "equipment"}:
            if heading == "vehicles" and section is not None or heading == "equipment" and section != "vehicles":
                raise ValueError("Repeated or out-of-order award section")
            section, sequence = heading, 0
            continue
        match = re.fullmatch(r"\s*(\d+)\.\s+(.+?)\s{2,}(.+?)\s+\$([\d,]+\.\d{2})\s*", raw)
        if not match:
            if re.match(r"^\s*\d+\.\s", raw):
                raise ValueError(f"Unparsed award row at page {page}, line {line_no}")
            continue
        if section is None or int(match[1]) != sequence + 1:
            raise ValueError("Missing or repeated award ordinal")
        sequence += 1
        cents = int(Decimal(match[4].replace(",", "")) * 100)
        if cents <= 0:
            raise ValueError("Invalid award value")
        rows.append({"section": section, "ordinal": sequence, "page": page,
                     "recipient": normalized(match[2]), "purpose": normalized(match[3]),
                     "awardCents": cents})
    return rows


def verify_idaho(rows, prior):
    expected = {"vehicles": (5, 102000000), "equipment": (34, 67964000)}
    for section, (count, amount) in expected.items():
        selected = [r for r in rows if r["section"] == section]
        if len(selected) != count or sum(r["awardCents"] for r in selected) != amount:
            raise ValueError("Award section differs from the reviewed FY2027 table")
    if len(rows) != len(prior) or rows != prior:
        raise ValueError("Original FY2027 rows differ from the retained transcription")
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state", choices=sorted(SOURCES), required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--root", type=Path, default=Path("."))
    args = parser.parse_args()
    state, out, root = args.state, args.output, args.root
    out.mkdir(parents=True, exist_ok=True)
    pdf, text = out / "original.pdf", out / "layout.txt"
    subprocess.run(["curl", "--fail", "--location", "--proto", "=https", "--proto-redir", "=https",
                    "--connect-timeout", "20", "--max-time", "90", "--max-filesize", str(MAX_BYTES),
                    "--silent", "--show-error", "--retry", "2", "--output", str(pdf), SOURCES[state]], check=True)
    raw = pdf.read_bytes()
    if not raw.startswith(b"%PDF-") or len(raw) > MAX_BYTES:
        raise ValueError("Unexpected official document response")
    subprocess.run(["pdftotext", "-layout", str(pdf), str(text)], check=True, timeout=60)
    layout = text.read_text(encoding="utf-8")
    receipt = {"schemaVersion": 1, "state": state, "sourceUrl": SOURCES[state],
               "sourceCommit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip(),
               "acquiredAt": datetime.now(timezone.utc).isoformat(), "pdfSha256": digest(raw),
               "layoutSha256": digest(text.read_bytes()), "sourceBytes": len(raw)}
    write_json(out / "source-receipt.json", receipt)
    if state == "ID":
        rows = parse_idaho(layout)
        write_json(out / "parsed-award-rows.json", rows)
        doc = (root / "research/idaho-emsave-integration.md").read_text(encoding="utf-8")
        prior = json.loads(doc.rsplit("## December 13 FY2027", 1)[1].split("\n" + "\x60"*3 + "json\n", 1)[1].split("\n" + "\x60"*3, 1)[0])
        verify_idaho(rows, prior)
        receipt.update({"sourceRows": len(rows), "awardCents": sum(r["awardCents"] for r in rows),
                        "disposition": "original_verified_against_retained_rows",
                        "providerLinksPromoted": 0})
    else:
        rows, held = parse_crosswalk(state, layout)
        write_json(out / "parsed-official-pairs.json", rows)
        write_json(out / "unparsed-identifier-lines.json", held)
        if len(rows) < {"MN": 650, "WV": 390}[state] or ANCHORS[state] not in {(r["fdid"], r["nerisId"]) for r in rows}:
            raise ValueError("Official edition extraction incomplete or unexpected; retain for review")
        app = root / "artifacts/ems-territory-intelligence"
        registry = read_json(app / "public/registry/national" / (state + ".json"))
        neris_rows = read_json(app / "public/registry/neris-stations" / (state + ".json"))
        direct = read_json(app / "src/data/providerDepartmentAliases.json").get(state, {})
        sites = read_json(app / "src/data/providerSiteAliases.json").get(state, {})
        resolved = classify_crosswalk(state, rows, registry, neris_rows, direct, sites)
        write_json(out / "native-crosswalk-evidence.json", resolved)
        receipt.update({"parsedSourceRows": len(rows), "unparsedIdentifierLines": len(held),
                        "dispositions": dict(Counter(r["disposition"] for r in resolved)),
                        "distinctPairs": len({(r["fdid"], r["nerisId"]) for r in rows}),
                        "disposition": "source_acquired_and_native_pairs_reconciled",
                        "canonicalMergesPromoted": 0})
    write_json(out / "source-receipt.json", receipt)
    print(json.dumps(receipt, sort_keys=True))


if __name__ == "__main__":
    main()
