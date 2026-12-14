"""Replay the two exact verified official crosswalk artifacts and deliver original
identity evidence. No canonical alias, account ID or database changes."""
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path
from zipfile import ZipFile
from recover_official_state_evidence import parse_crosswalk, classify_crosswalk, SOURCES

APP = Path("artifacts/ems-territory-intelligence")
EDITIONS = {
    "MN": {
        "artifactId": 16715170804,
        "artifactSha256": "96a790d27ccf194c0f4cc498febe69ec53ab01977c850be7c332067c787e7634",
        "pdfSha256": "88de407c8a6ecc6078bc0cab0f24c6deb03d500dab3199ae7c0d296069cb59b9",
        "layoutSha256": "4b7fccc8718a70f69cc168a27779e88e82957932756d294250fa2dad288e2ac8",
        "rows": 766, "confirmed": 648, "candidate": 49,
    },
    "WV": {
        "artifactId": 16714776419,
        "artifactSha256": "4a85b8b61be50f1929888197aad1620c8c2ef4144a4ee9a172d00a429fce33a2",
        "pdfSha256": "f35c30d52d59a01d13cae440a8ff4ed383163f00b33c6ae028363b21823aabc4",
        "layoutSha256": "29801dbb76a7b694852676e8552c17e802cee6afd6d800ef0fe836dd4d78b82a",
        "rows": 435, "confirmed": 386, "candidate": 1,
    },
}
APPROVED = {"existing_alias_confirmed_by_authority", "official_pair_with_both_native_identities"}
ORIGINAL_COMMIT = "556a90bbb2a759b6926d712de09e04ff12f69956"

def sha(data):
    return hashlib.sha256(data).hexdigest()

def read_json(path):
    return json.loads(path.read_text(encoding="utf8"))

def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf8")

def replay(state, path):
    spec = EDITIONS[state]
    if sha(path.read_bytes()) != spec["artifactSha256"]:
        raise ValueError("Artifact fingerprint mismatch: " + state)
    with ZipFile(path) as archive:
        allowed = {"source-receipt.json", "original.pdf", "layout.txt", "native-crosswalk-evidence.json", "parsed-official-pairs.json", "unparsed-identifier-lines.json"}
        if set(archive.namelist()) != allowed or any(info.file_size > 4 * 1024 * 1024 for info in archive.infolist()):
            raise ValueError("Unexpected source archive members")
        pdf, layout = archive.read("original.pdf"), archive.read("layout.txt")
        receipt = json.loads(archive.read("source-receipt.json"))
        if not pdf.startswith(b"%PDF-") or sha(pdf) != spec["pdfSha256"] or sha(layout) != spec["layoutSha256"]:
            raise ValueError("Original official source fingerprint mismatch")
        if receipt["sourceCommit"] != ORIGINAL_COMMIT or receipt["state"] != state or receipt["sourceUrl"] != SOURCES[state] or receipt["pdfSha256"] != spec["pdfSha256"] or receipt["layoutSha256"] != spec["layoutSha256"]:
            raise ValueError("Source receipt mismatch")
        rows, held = parse_crosswalk(state, layout.decode("utf8"))
        if rows != json.loads(archive.read("parsed-official-pairs.json")) or held != json.loads(archive.read("unparsed-identifier-lines.json")):
            raise ValueError("Original source row reproduction mismatch")
        if len(rows) != spec["rows"]:
            raise ValueError("Source row conservation failed")
        native = classify_crosswalk(state, rows,
            read_json(APP / "public/registry/national" / (state + ".json")),
            read_json(APP / "public/registry/neris-stations" / (state + ".json")),
            read_json(APP / "src/data/providerDepartmentAliases.json").get(state, {}),
            read_json(APP / "src/data/providerSiteAliases.json").get(state, {}))
        # Stop on changed native evidence rather than preserve a stale reviewed conclusion.
        if native != json.loads(archive.read("native-crosswalk-evidence.json")):
            raise ValueError("Native source or existing aliases changed; re-review required: " + state)
    counts = Counter(row["disposition"] for row in native)
    if counts["existing_alias_confirmed_by_authority"] != spec["confirmed"] or counts["official_pair_with_both_native_identities"] != spec["candidate"]:
        raise ValueError("Reviewed destination counts changed")
    eligible = [row for row in native if row["disposition"] in APPROVED]
    if len({row["fdidKey"] for row in eligible}) != len(eligible) or any(row["canonicalMergeAuthorized"] for row in native):
        raise ValueError("Duplicate or unsafe canonical destination")
    target = Path("scripts/data/evidence/official-state-crosswalk") / state / "2026-12-14"
    target.mkdir(parents=True, exist_ok=True)
    (target / "original.pdf").write_bytes(pdf)
    (target / "layout.txt").write_bytes(layout)
    write_json(target / "manifest.json", {**receipt, "artifactId": spec["artifactId"], "artifactSha256": spec["artifactSha256"], "acquisitionRunId": 49206269925, "reviewedDestinations": len(eligible)})
    return {"sourceUrl": receipt["sourceUrl"], "retrievedOn": receipt["acquiredAt"][:10],
            "pdfSha256": spec["pdfSha256"], "layoutSha256": spec["layoutSha256"],
            "artifactId": spec["artifactId"], "artifactSha256": spec["artifactSha256"],
            "originalPath": str(target / "original.pdf"), "rows": native, "unparsedIdentifierLines": held,
            "dispositions": dict(counts)}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--artifacts", type=Path, required=True)
    args = p.parse_args()
    states = {state: replay(state, args.artifacts / (state + ".zip")) for state in EDITIONS}
    output = {"schemaVersion": 1, "scope": "Official reported FDID and NERIS pairs; identity provenance only. No new alias, merge, service area, license or historical ownership is established.", "states": states}
    write_json(APP / "src/data/officialStateDepartmentCrosswalks.json", output)
    print(json.dumps({state: {"rows": len(doc["rows"]), "dispositions": doc["dispositions"]} for state, doc in states.items()}, sort_keys=True))

if __name__ == "__main__":
    main()
