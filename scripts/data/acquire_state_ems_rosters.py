#!/usr/bin/env python3
"""Acquire official public state EMS agency rosters with exact native crosswalks.

Never infers ALS/BLS/transport from agency names or fuzzy matches.
- MT: Official Montana DPHHS ArcGIS FeatureServer (exact unique name+city match)
- WA: Official data.wa.gov Ground Ambulance Locally Set Rates (exact 10-digit NPI match)
- OR: Official data.oregon.gov Ground Ambulance Service Organization Rates (exact 10-digit NPI match)
- ME: Official Maine EMS Statewide Licensed Agencies Excel (exact unique name+city match)
- CT: Official data.ct.gov EMS Primary Service Areas JSON (exact unique name+city match)
- ND: Official North Dakota HHS Licensed EMS Agency List Excel (exact unique name+city match)
- VT: Official Vermont DOH EMS Agencies Excel (exact unique name+city match)
- IN: Official Indiana DHS Certified EMS Providers Excel (exact unique name+city match)
"""
import datetime
import hashlib
import io
import json
import pathlib
import re
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
PROVIDERS_DIR = ROOT / "artifacts/ems-territory-intelligence/dist/public/data/providers"
OUT_PATH = ROOT / "artifacts/ems-territory-intelligence/src/data/stateNativeEmsRosters.json"
UA = "Mozilla/5.0 (compatible; EMS-Territory-Intelligence/1.0)"

MT_URL = "https://services3.arcgis.com/juqcZ3KnfEqg8N1S/arcgis/rest/services/EMS_Agencies_Read_Only_View/FeatureServer/0/query?where=1%3D1&outFields=*&resultRecordCount=2000&f=json"
MT_PAGE = "https://dphhs.mt.gov/publichealth/EMSTS/ems/index"

WA_URL = "https://data.wa.gov/resource/r9b2-b8ff.json?$limit=5000"
WA_PAGE = "https://data.wa.gov/Health/WA-Ground-Ambulance-Locally-Set-Rates/r9b2-b8ff"

OR_URL = "https://data.oregon.gov/resource/yjwx-8gnx.json?$limit=10000"
OR_PAGE = "https://data.oregon.gov/Health-Human-Services/Oregon-Balance-Billing-Protection-Ground-Ambulance/yjwx-8gnx"

ME_URL = "https://www.maine.gov/ems/sites/maine.gov.ems/files/inline-files/Maine-EMS-Licensed-Agencies-Statewide-20250102.xlsx"
ME_PAGE = "https://www.maine.gov/ems/about/partners"

CT_URL = "https://data.ct.gov/resource/m4bu-3dad.json?$limit=5000"
CT_PAGE = "https://data.ct.gov/Health-and-Human-Services/Emergency-Medical-Services-Primary-Service-Areas/m4bu-3dad"

ND_URL = "https://www.hhs.nd.gov/sites/www/files/documents/DOH%20Legacy/EMS/EMS/Agency%20Licensure/NDEMSAgency_List.xlsx"
ND_PAGE = "https://www.hhs.nd.gov/health/emergency-medical-services"

VT_URL = "https://www.healthvermont.gov/sites/default/files/document/Vermont_EMS_Agencies_092023.xlsx"
VT_PAGE = "https://www.healthvermont.gov/emergency-medical-services/ems-agency-and-district-contact-information"

IN_URL = "https://www.in.gov/dhs/files/IDHS-EMS-Providers-July-2023.xlsx"
IN_PAGE = "https://www.in.gov/dhs/ems/ems-data"


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read()


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(s or "").lower()).strip()


def read_xlsx_sheet(raw: bytes, sheet_path: str = "xl/worksheets/sheet1.xml"):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        ns = {"a": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
        strings = []
        if "xl/sharedStrings.xml" in z.namelist():
            strings = [
                "".join(t.text or "" for t in si.findall(".//a:t", ns))
                for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("a:si", ns)
            ]
        sheet = ET.fromstring(z.read(sheet_path))
        rows = []
        for row in sheet.findall(".//a:sheetData/a:row", ns):
            vals = {}
            for c in row.findall("a:c", ns):
                col = "".join(ch for ch in c.attrib.get("r", "") if ch.isalpha())
                t = c.attrib.get("t")
                v = c.find("a:v", ns)
                is_el = c.find("a:is", ns)
                if t == "s" and v is not None:
                    vals[col] = strings[int(v.text)].strip()
                elif t == "inlineStr" and is_el is not None:
                    vals[col] = "".join(x.text or "" for x in is_el.findall(".//a:t", ns)).strip()
                elif v is not None:
                    vals[col] = (v.text or "").strip()
            if any(str(x).strip() for x in vals.values()):
                rows.append(vals)
        return rows


def load_providers(state: str):
    p = PROVIDERS_DIR / f"{state}.json"
    d = json.loads(p.read_text())
    return d if isinstance(d, list) else d.get("providers", d.get("departments", d.get("items", [])))


def ref_to_registry_key(ref: dict) -> str | None:
    rid = ref.get("id", "")
    if rid.startswith("nppes:"):
        return "NPI:" + rid.split(":", 1)[1]
    if rid.startswith("usfa:"):
        parts = rid.split(":")
        if len(parts) == 3:
            return f"FDID:{parts[1]}:{parts[2]}"
    return None


def index_state_providers(state: str):
    by_name_city = {}
    for p in load_providers(state):
        rk = ref_to_registry_key(p["ref"])
        if not rk:
            continue
        k = (norm(p.get("name")), norm(p.get("city")))
        if k[0] and k[1]:
            by_name_city.setdefault(k, []).append(rk)
    return by_name_city


def build_mt(observed_on: str):
    raw = fetch_bytes(MT_URL)
    sha = hashlib.sha256(raw).hexdigest()
    data = json.loads(raw.decode("utf-8"))
    feats = [f["attributes"] for f in data.get("features", [])]
    by_name_city = index_state_providers("MT")

    rows, exact_links, seen_ids, seen_keys = [], [], set(), set()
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
        entry = by_npi.setdefault(npi, {"npi": npi, "name": str(r.get("gaso_name") or "").strip(), "codes": set(), "effectiveDate": None})
        eff = str(r.get("effective_date") or "")[:10]
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", eff) and (not entry["effectiveDate"] or eff > entry["effectiveDate"]):
            entry["effectiveDate"] = eff
        for col, code in [("a0426_als1_ne", "A0426"), ("a0427_als1_e", "A0427"), ("a0433_als2", "A0433"), ("a0428_bls_ne", "A0428"), ("a0429_bls_e", "A0429"), ("a0434_sct", "A0434")]:
            val = str(r.get(col) or "").strip()
            if val and val not in ("0", "0.00", "N/A", "null"):
                entry["codes"].add(code)

    rows = [[npi, by_npi[npi]["name"], sorted(by_npi[npi]["codes"]), by_npi[npi]["effectiveDate"]] for npi in sorted(by_npi) if by_npi[npi]["codes"]]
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
        entry = by_npi.setdefault(npi, {"npi": npi, "licenseId": str(r.get("gaso_license_number") or "").strip(), "name": str(r.get("gaso_name") or "").strip(), "codes": set(), "effectiveDate": None})
        eff = str(r.get("effective_date") or "")[:10]
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", eff) and (not entry["effectiveDate"] or eff > entry["effectiveDate"]):
            entry["effectiveDate"] = eff
        rc = str(r.get("rate_code") or "")
        for code in ("A0426", "A0427", "A0433", "A0428", "A0429", "A0434"):
            if code in rc:
                entry["codes"].add(code)

    rows = [[npi, by_npi[npi]["licenseId"], by_npi[npi]["name"], sorted(by_npi[npi]["codes"]), by_npi[npi]["effectiveDate"]] for npi in sorted(by_npi) if by_npi[npi]["codes"]]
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


def build_me(observed_on: str):
    raw = fetch_bytes(ME_URL)
    sha = hashlib.sha256(raw).hexdigest()
    sheet_rows = read_xlsx_sheet(raw, "xl/worksheets/sheet2.xml")
    by_name_city = index_state_providers("ME")

    allowed_types = {"Ground Ambulance Service", "Non-Transporting Service", "Scene Response Air Ambulance Service"}
    rows, exact_links, seen_ids, seen_keys = [], [], set(), set()
    for r in sorted(sheet_rows[1:], key=lambda x: str(x.get("B") or "")):
        if str(r.get("U") or "").strip().upper() != "ME":
            continue
        stype = str(r.get("C") or "").strip()
        if stype not in allowed_types:
            continue
        lic = str(r.get("B") or "").strip()
        name = str(r.get("A") or "").strip()
        lic_lvl = str(r.get("H") or "").strip()
        perm_lvl = str(r.get("I") or "").strip()
        cp = str(r.get("J") or "").strip() == "Yes"
        city = str(r.get("R") or "").strip()
        county = str(r.get("T") or "").strip()
        if not lic or lic in seen_ids or not name:
            continue
        seen_ids.add(lic)
        rows.append([lic, name, stype, lic_lvl, perm_lvl, cp, city, county])
        cands = by_name_city.get((norm(name), norm(city)), [])
        if len(cands) == 1 and cands[0] not in seen_keys:
            seen_keys.add(cands[0])
            exact_links.append({"licenseId": lic, "key": cands[0]})

    return {
        "source": {
            "authority": "Maine Emergency Medical Services (Statewide Licensed Agencies)",
            "directoryUrl": ME_PAGE,
            "datasetUrl": ME_URL,
            "sha256": sha,
            "observedOn": "2025-01-02",
        },
        "columns": ["licenseId", "name", "primaryType", "licenseLevel", "permitLevel", "communityParamedicine", "city", "county"],
        "rows": rows,
        "exactNativeLinks": exact_links,
    }


def build_ct(observed_on: str):
    raw = fetch_bytes(CT_URL)
    sha = hashlib.sha256(raw).hexdigest()
    items = json.loads(raw.decode("utf-8"))
    by_name_city = index_state_providers("CT")

    # Group by service_id_number so an agency serving multiple towns gets one combined row
    by_id = {}
    for r in items:
        sid = str(r.get("service_id_number") or "").strip()
        name = str(r.get("service_name") or "").strip()
        lvl = str(r.get("service_level") or "").strip()
        city = str(r.get("service_citytown") or "").strip()
        if not sid or not name or not lvl:
            continue
        entry = by_id.setdefault(sid, {"sid": sid, "name": name, "levels": set(), "cities": set()})
        for tok in [t.strip() for t in lvl.split(",") if t.strip()]:
            entry["levels"].add(tok)
        if city:
            entry["cities"].add(city)

    rows, exact_links, seen_keys = [], [], set()
    for sid in sorted(by_id):
        e = by_id[sid]
        levels = sorted(e["levels"])
        cities = sorted(e["cities"])
        rows.append([sid, e["name"], levels, cities[0] if cities else ""])
        # Match only if every candidate city produces the same unique canonical key
        matched_keys = set()
        for c in cities:
            cands = by_name_city.get((norm(e["name"]), norm(c)), [])
            if len(cands) == 1:
                matched_keys.add(cands[0])
        if len(matched_keys) == 1:
            k = next(iter(matched_keys))
            if k not in seen_keys:
                seen_keys.add(k)
                exact_links.append({"licenseId": sid, "key": k})

    return {
        "source": {
            "authority": "Connecticut Department of Public Health (EMS Primary Service Areas)",
            "directoryUrl": CT_PAGE,
            "datasetUrl": CT_URL,
            "sha256": sha,
            "observedOn": observed_on,
        },
        "columns": ["licenseId", "name", "serviceLevels", "city"],
        "rows": rows,
        "exactNativeLinks": exact_links,
    }


def build_nd(observed_on: str):
    raw = fetch_bytes(ND_URL)
    sha = hashlib.sha256(raw).hexdigest()
    sheet_rows = read_xlsx_sheet(raw, "xl/worksheets/sheet1.xml")
    by_name_city = index_state_providers("ND")

    rows, exact_links, seen_ids, seen_keys = [], [], set(), set()
    for r in sorted(sheet_rows[1:], key=lambda x: str(x.get("A") or "")):
        if str(r.get("E") or "").strip().upper() not in ("ND", "NORTH DAKOTA"):
            continue
        lic = str(r.get("A") or "").strip()
        name = str(r.get("B") or "").strip()
        city = str(r.get("D") or "").strip()
        level = str(r.get("G") or "").strip()
        if not lic or lic in seen_ids or not name or not level:
            continue
        seen_ids.add(lic)
        rows.append([lic, name, level, city])
        cands = by_name_city.get((norm(name), norm(city)), [])
        if len(cands) == 1 and cands[0] not in seen_keys:
            seen_keys.add(cands[0])
            exact_links.append({"licenseId": lic, "key": cands[0]})

    return {
        "source": {
            "authority": "North Dakota Department of Health and Human Services (EMS Agency Licensure)",
            "directoryUrl": ND_PAGE,
            "datasetUrl": ND_URL,
            "sha256": sha,
            "observedOn": observed_on,
        },
        "columns": ["licenseId", "name", "level", "city"],
        "rows": rows,
        "exactNativeLinks": exact_links,
    }


def build_vt(observed_on: str):
    raw = fetch_bytes(VT_URL)
    sha = hashlib.sha256(raw).hexdigest()
    sheet_rows = read_xlsx_sheet(raw, "xl/worksheets/sheet1.xml")
    by_name_city = index_state_providers("VT")

    rows, exact_links, seen_ids, seen_keys = [], [], set(), set()
    for r in sorted(sheet_rows[2:], key=lambda x: str(x.get("B") or "")):
        if str(r.get("M") or "").strip().upper() != "VT":
            continue
        lic = str(r.get("B") or "").strip()
        name = str(r.get("A") or "").strip()
        stype = str(r.get("C") or "").strip()
        city = str(r.get("L") or "").strip()
        county = str(r.get("G") or "").strip()
        if not lic or lic in seen_ids or not name or not stype:
            continue
        seen_ids.add(lic)
        rows.append([lic, name, stype, city, county])
        cands = by_name_city.get((norm(name), norm(city)), [])
        if len(cands) == 1 and cands[0] not in seen_keys:
            seen_keys.add(cands[0])
            exact_links.append({"licenseId": lic, "key": cands[0]})

    return {
        "source": {
            "authority": "Vermont Department of Health (EMS Agency Licensure)",
            "directoryUrl": VT_PAGE,
            "datasetUrl": VT_URL,
            "sha256": sha,
            "observedOn": "2023-09-01",
        },
        "columns": ["licenseId", "name", "primaryType", "city", "county"],
        "rows": rows,
        "exactNativeLinks": exact_links,
    }


def build_in(observed_on: str):
    raw = fetch_bytes(IN_URL)
    sha = hashlib.sha256(raw).hexdigest()
    sheet_rows = read_xlsx_sheet(raw, "xl/worksheets/sheet1.xml")
    by_name_city = index_state_providers("IN")

    rows, exact_links, seen_ids, seen_keys = [], [], set(), set()
    for r in sorted(sheet_rows[1:], key=lambda x: str(x.get("D") or "")):
        if str(r.get("I") or "").strip().upper() != "IN":
            continue
        lic = str(r.get("D") or "").strip()
        name = str(r.get("E") or "").strip()
        level = str(r.get("L") or "").strip()
        city = str(r.get("H") or "").strip()
        county = str(r.get("A") or "").strip()
        if not lic or lic in seen_ids or not name or level != "Ambulance Service Provider":
            continue
        seen_ids.add(lic)
        rows.append([lic, name, level, city, county])
        cands = by_name_city.get((norm(name), norm(city)), [])
        if len(cands) == 1 and cands[0] not in seen_keys:
            seen_keys.add(cands[0])
            exact_links.append({"licenseId": lic, "key": cands[0]})

    return {
        "source": {
            "authority": "Indiana Department of Homeland Security (Certified EMS Providers)",
            "directoryUrl": IN_PAGE,
            "datasetUrl": IN_URL,
            "sha256": sha,
            "observedOn": "2023-07-01",
        },
        "columns": ["licenseId", "name", "level", "city", "county"],
        "rows": rows,
        "exactNativeLinks": exact_links,
    }



def eligible_links(state, data):
    """A name/city pair must be unique on both sides, across all directory kinds."""
    from collections import Counter
    directory = {}
    for provider in load_providers(state):
        pair = (norm(provider.get('name')), norm(provider.get('city')))
        directory.setdefault(pair, []).append(ref_to_registry_key(provider['ref']))
    city = data['columns'].index('city')
    pairs = {row[0]: (norm(row[1]), norm(row[city])) for row in data['rows']}
    assert len(pairs) == len(data['rows']), state
    multiplicity = Counter(pairs.values())
    for link in data['exactNativeLinks']:
        pair = pairs[link['licenseId']]
        if all(pair) and multiplicity[pair] == 1 and directory.get(pair) == [link['key']]:
            yield link


def main():
    observed_on = datetime.date.today().isoformat()
    payload = {
        "schemaVersion": 2,
        "observedOn": observed_on,
        "states": {
            "MT": build_mt(observed_on),
            "WA": build_wa(observed_on),
            "OR": build_or(observed_on),
            "ME": build_me(observed_on),
            "CT": build_ct(observed_on),
            "ND": build_nd(observed_on),
            "VT": build_vt(observed_on),
            "IN": build_in(observed_on),
        },
    }
    for state, data in payload['states'].items():
        if data.get('exactNativeLinks'):
            data['exactNativeLinks'] = list(eligible_links(state, data))
    from link_retained_ems_rosters import extend
    extend(payload)
    OUT_PATH.write_text(json.dumps(payload, indent=2) + "\n")
    for st, data in payload["states"].items():
        links = len(data.get("exactNativeLinks", data["rows"]))
        print(f"{st}: rows={len(data['rows']):4d}, exact_links={links:4d}, sha256={data['source']['sha256'][:12]}")


if __name__ == "__main__":
    main()
