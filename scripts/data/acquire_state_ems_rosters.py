#!/usr/bin/env python3
"""Acquire official public state EMS agency rosters (MT, WA, OR) with exact native crosswalks.

Never infers ALS/BLS/transport from agency names or fuzzy matches.
- MT: Official Montana DPHHS ArcGIS FeatureServer (exact unique name+city match to existing MT registry key)
- WA: Official data.wa.gov Ground Ambulance Locally Set Rates (exact 10-digit NPI match)
- OR: Official data.oregon.gov Ground Ambulance Service Organization Rates (exact 10-digit NPI match)
"""
import datetime
import hashlib
import json
import pathlib
import re
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
PROVIDERS_DIR = ROOT / "artifacts/ems-territory-intelligence/dist/public/data/providers"
OUT_PATH = ROOT / "artifacts/ems-territory-intelligence/src/data/stateNativeEmsRosters.json"

MT_URL = "https://services3.arcgis.com/juqcZ3KnfEqg8N1S/arcgis/rest/services/EMS_Agencies_Read_Only_View/FeatureServer/0/query?where=1%3D1&outFields=*&resultRecordCount=2000&f=json"
MT_PAGE = "https://dphhs.mt.gov/publichealth/EMSTS/ems/index"

WA_URL = "https://data.wa.gov/resource/r9b2-b8ff.json?$limit=5000"
WA_PAGE = "https://data.wa.gov/Health/WA-Ground-Ambulance-Locally-Set-Rates/r9b2-b8ff"

OR_URL = "https://data.oregon.gov/resource/yjwx-8gnx.json?$limit=10000"
OR_PAGE = "https://data.oregon.gov/Health-Human-Services/Oregon-Balance-Billing-Protection-Ground-Ambulance/yjwx-8gnx"


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "EMS-Territory-Intelligence/1.0"})
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read()


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(s or "").lower()).strip()


def load_providers(state: str):
    p = PROVIDERS_DIR / f"{state}.json"
    d = json.loads(p.read_text())
    return d if isinstance(d, list) else d.get("providers", d.get("departments", d.get("items", [])))


def ref_to_registry_key(state: str, ref: dict) -> str | None:
    rid = ref.get("id", "")
    if rid.startswith("nppes:"):
        return "NPI:" + rid.split(":", 1)[1]
    if rid.startswith("usfa:"):
        parts = rid.split(":")
        if len(parts) == 3:
            return f"FDID:{parts[1]}:{parts[2]}"
    return None


def build_mt(observed_on: str):
    raw = fetch_bytes(MT_URL)
    sha = hashlib.sha256(raw).hexdigest()
    data = json.loads(raw.decode("utf-8"))
    feats = [f["attributes"] for f in data.get("features", [])]

    provs = load_providers("MT")
    by_name_city = {}
    for p in provs:
        rk = ref_to_registry_key("MT", p["ref"])
        if not rk:
            continue
        k = (norm(p.get("name")), norm(p.get("city")))
        by_name_city.setdefault(k, []).append(rk)

    rows = []
    exact_links = []
    seen_ids = set()
    seen_keys = set()
    for a in sorted(feats, key=lambda x: str(x.get("license_number") or "")):
        if str(a.get("state_gis") or "").strip().upper() != "MT":
            continue
        if str(a.get("status") or "").strip() != "Active":
            continue
        lic = str(a.get("license_number") or "").strip()
        name = str(a.get("name") or "").strip()
        classification = str(a.get("classification") or "").strip()
        level = str(a.get("license_level") or "").strip()
        city = str(a.get("city_gis") or "").strip()
        county = str(a.get("county") or "").strip()
        if not lic or lic in seen_ids or not name or not classification or not level:
            continue
        seen_ids.add(lic)
        rows.append([lic, name, classification, level, city, county])

        cands = by_name_city.get((norm(name), norm(city)), [])
        if len(cands) == 1 and cands[0] not in seen_keys:
            seen_keys.add(cands[0])
            exact_links.append({"licenseId": lic, "key": cands[0]})

    return {
        "source": {
            "authority": "Montana Department of Public Health and Human Services (EMS & Trauma Systems)",
            "directoryUrl": MT_PAGE,
            "datasetUrl": MT_URL,
            "sha256": sha,
            "observedOn": observed_on,
        },
        "columns": ["licenseId", "name", "classification", "licenseLevel", "city", "county"],
        "rows": rows,
        "exactNativeLinks": exact_links,
    }


def build_wa(observed_on: str):
    raw = fetch_bytes(WA_URL)
    sha = hashlib.sha256(raw).hexdigest()
    items = json.loads(raw.decode("utf-8"))

    by_npi = {}
    for r in items:
        npi = str(r.get("gaso_npi") or "").strip()
        if not re.fullmatch(r"\d{10}", npi):
            continue
        entry = by_npi.setdefault(npi, {
            "npi": npi,
            "name": str(r.get("gaso_name") or "").strip(),
            "codes": set(),
            "effectiveDate": None,
        })
        eff = str(r.get("effective_date") or "")[:10]
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", eff):
            if not entry["effectiveDate"] or eff > entry["effectiveDate"]:
                entry["effectiveDate"] = eff
        for col, code in [
            ("a0426_als1_ne", "A0426"),
            ("a0427_als1_e", "A0427"),
            ("a0433_als2", "A0433"),
            ("a0428_bls_ne", "A0428"),
            ("a0429_bls_e", "A0429"),
            ("a0434_sct", "A0434"),
        ]:
            val = str(r.get(col) or "").strip()
            if val and val not in ("0", "0.00", "N/A", "null"):
                entry["codes"].add(code)

    rows = []
    for npi in sorted(by_npi):
        e = by_npi[npi]
        if not e["codes"]:
            continue
        rows.append([npi, e["name"], sorted(e["codes"]), e["effectiveDate"]])

    return {
        "source": {
            "authority": "Washington Office of the Insurance Commissioner (Ground Ambulance Locally Set Rates)",
            "directoryUrl": WA_PAGE,
            "datasetUrl": WA_URL,
            "sha256": sha,
            "observedOn": observed_on,
        },
        "columns": ["npi", "name", "reportedCodes", "effectiveDate"],
        "rows": rows,
    }


def build_or(observed_on: str):
    raw = fetch_bytes(OR_URL)
    sha = hashlib.sha256(raw).hexdigest()
    items = json.loads(raw.decode("utf-8"))

    by_npi = {}
    for r in items:
        npi = str(r.get("gaso_npi") or "").strip()
        if not re.fullmatch(r"\d{10}", npi):
            continue
        entry = by_npi.setdefault(npi, {
            "npi": npi,
            "licenseId": str(r.get("gaso_license_number") or "").strip(),
            "name": str(r.get("gaso_name") or "").strip(),
            "codes": set(),
            "effectiveDate": None,
        })
        eff = str(r.get("effective_date") or "")[:10]
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", eff):
            if not entry["effectiveDate"] or eff > entry["effectiveDate"]:
                entry["effectiveDate"] = eff
        rc = str(r.get("rate_code") or "")
        for code in ("A0426", "A0427", "A0433", "A0428", "A0429", "A0434"):
            if code in rc:
                entry["codes"].add(code)

    rows = []
    for npi in sorted(by_npi):
        e = by_npi[npi]
        if not e["codes"]:
            continue
        rows.append([npi, e["licenseId"], e["name"], sorted(e["codes"]), e["effectiveDate"]])

    return {
        "source": {
            "authority": "Oregon Division of Financial Regulation (Ground Ambulance Service Organization Rates)",
            "directoryUrl": OR_PAGE,
            "datasetUrl": OR_URL,
            "sha256": sha,
            "observedOn": observed_on,
        },
        "columns": ["npi", "licenseId", "name", "reportedCodes", "effectiveDate"],
        "rows": rows,
    }


def main():
    observed_on = datetime.date.today().isoformat()
    payload = {
        "schemaVersion": 1,
        "observedOn": observed_on,
        "states": {
            "MT": build_mt(observed_on),
            "WA": build_wa(observed_on),
            "OR": build_or(observed_on),
        },
    }
    OUT_PATH.write_text(json.dumps(payload, indent=2) + "\n")
    for st, data in payload["states"].items():
        links = len(data.get("exactNativeLinks", data["rows"]))
        print(f"{st}: rows={len(data['rows'])}, exact_links={links}, sha256={data['source']['sha256'][:12]}")


if __name__ == "__main__":
    main()
