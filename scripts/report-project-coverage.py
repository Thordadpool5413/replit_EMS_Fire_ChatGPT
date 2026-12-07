"""Reconcile the built public profiles, Census geography and NERIS station rows.

Run after the frontend production build. Use --check in CI to detect stale reports.
"""
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "artifacts/ems-territory-intelligence"
DIST = APP / "dist/public"
REPORT = ROOT / "DATA_COVERAGE_REPORT.json"

def read(path):
    return json.loads(path.read_text())

DISPLAY_TOTALS = {
    "profiles": "profiles",
    "device": "model",
    "aed": "aed",
    "supplier": "supplier",
    "purchase": "datedPurchase",
    "funding": "brief.funding",
    "quality": "brief.quality",
    "payerMix": "payerMix",
    "denials": "payerDenialFigure",
    "medicaid": "medicaid",
    "medicare": "medicare",
    "incidents": "nfirs",
}


def check_display_coverage(shard, expected):
    if set(shard) != set(expected):
        raise ValueError("Incomplete state or county coverage shard")
    for area, totals in expected.items():
        for display, column in DISPLAY_TOTALS.items():
            if shard[area][display] != totals[column]:
                raise ValueError(f"Coverage displayed for {area}: {display} differs from built profile facts")

def measure():
    mapping = read(ROOT / "DATA_DISPLAY_MAPPING.json")
    for kind, category in mapping["categories"].items():
        if mapping["factSections"][kind] != category["section"]:
            raise ValueError(f"Conflicting section for {kind}")
        for path in [*category["storage"], category["detailComponent"]]:
            if not (ROOT / path).exists():
                raise FileNotFoundError(path)
    for entry in mapping["privateSources"].values():
        for key in ("api", "component", "test"):
            if not (ROOT / entry[key]).is_file():
                raise FileNotFoundError(entry[key])
    directory = DIST / "data/providers"
    boundaries = read(ROOT / "scripts/fixtures/census-2026-county-identities.json")
    states = sorted(path.stem for path in directory.glob("??.json"))
    if len(states) != 51 or "DC" not in states:
        raise ValueError("Expected 50 states and Washington, DC")
    census = {r["GEOID"]: r["USPS"] for r in boundaries["counties"] if r["USPS"] in states}
    areas = {fips: Counter() for fips in sorted(census)}
    national, jurisdictions = Counter(), {}
    known = set()
    measures = ["profiles", "directoryCounty", "noCountyCandidate", "disputedCounty", "profileMapPoint",
                "explicitNerisHqPoint", "stationRecords", "stationCoordinates", "stationCounty",
                *("brief." + key for key in mapping["factSections"]),
                "model", "manufacturer", "aed", "supplier", "reportedInServiceQuantity", "historicalEquipment",
                "datedPurchase", "paidEquipment", "lifecycleDate", "payerMix", "payerDenialFigure", "medicare", "medicaid", "nfirs", "neris",
                "nerisDepartmentFacts", "serviceCapabilities", "medicalOversight", "resolvedOversightPhysician",
                "providerClinicalObservation"]
    for state in states:
        total = Counter()
        rows = read(directory / (state + ".json"))
        presence = read(directory / ("evidence-presence-" + state + ".json"))
        expected = set()
        for row in rows:
            ref = row["ref"]
            key = ref["source"] + "/" + ref["id"]
            if key in expected or ref["state"] != state:
                raise ValueError("Duplicate or misplaced profile " + key)
            expected.add(key)
            facts = set(presence[key])
            if not facts <= set(measures) or "brief.identity" not in facts:
                raise ValueError("Unknown category or missing identity: " + key)
            stats = Counter({k: 1 for k in facts})
            stats["profiles"] = 1
            places = {p["county"] for p in row.get("otherPlaces", [])}
            if row["county"]:
                places.add(row["county"])
            if places:
                stats["directoryCounty"] = 1
            elif not row.get("countyConflict"):
                stats["noCountyCandidate"] = 1
            if row.get("countyConflict"):
                stats["disputedCounty"] = 1
            if row.get("point"):
                stats["profileMapPoint"] = 1
                if row["pointBasis"] == "NERIS reported headquarters":
                    stats["explicitNerisHqPoint"] = 1
            total.update(stats)
            for fips in places:
                if census.get(fips) != state:
                    raise ValueError("Unknown profile geography " + fips)
                areas[fips].update(stats)
        if expected != set(presence):
            raise ValueError("Extra/missing evidence-presence rows in " + state)
        for row in read(DIST / "registry/neris-station-map" / (state + ".json")):
            if row["id"] in known:
                raise ValueError("Duplicate national station ID " + row["id"])
            known.add(row["id"])
            station = Counter(stationRecords=1, stationCoordinates=int(bool(row["coordinates"])))
            fips = row["countyFips"]
            if fips:
                if census.get(fips) != state:
                    raise ValueError("Unknown station geography " + fips)
                station["stationCounty"] = 1
                areas[fips].update(station)
            total.update(station)
        expected_coverage = {county: areas[county] for county, jurisdiction in census.items()
                             if jurisdiction == state}
        expected_coverage[state] = total
        check_display_coverage(read(directory / ("coverage-" + state + ".json")), expected_coverage)
        jurisdictions[state] = {k: total[k] for k in measures}
        national.update(total)
    return {
        "schemaVersion": 1, "period": "Build from pinned source editions; provider observations retain their own dates.",
        "snapshotDate": read(ROOT / "SOURCE_REGISTRY.json")["reconciledOn"],
        "measurementEnvironment": "Local production build artifacts; not production database contents or live deployment verification",
        "eligibilityBoundary": "All shipped public directory routes, including source listings. Independently verified active canonical provider universe remains unmeasured.",
        "censusSource": boundaries["source"], "geographyVintage": "2026 Census Gazetteer county identities",
        "geography": {"statesIncludingDC": len(states), "countyEquivalentsAudited": len(areas),
                      "countiesWithDirectoryProfiles": sum(v["profiles"] > 0 for v in areas.values())},
        "population": "Distinct public directory profile routes from the current build. Nationwide discovery completeness is unknown. Private workspace evidence and territories are outside this report.",
        "semantics": {
            "nerisDepartmentFacts": "Profiles with source-native, same-state NERIS department counts; registered units are all types, not AED or monitor inventory. Explicit source zero is retained; missing fields are not zero-filled.",
            "serviceCapabilities": "Profiles with source-reported EMS/fire capabilities or an institutional website; not clinical outcomes, licensing confirmation or a service-area polygon.",
            "neris": "Profiles with exact department-ID matched NERIS public incident report rows; not unique incidents, annual call totals, service areas or clinical outcomes.",
            "medicalOversight": "Directory profiles with an individually sourced medical oversight relationship; statewide roster candidates are excluded.",
            "resolvedOversightPhysician": "Directory profiles with a sourced oversight relationship linked to a corroborated individual NPI.",
            "providerClinicalObservation": "Directory profiles with a structured provider-scoped clinical observation. Regional context and unstructured quality observations are excluded.",
            "providerMeasures": "Numerator is distinct profiles with at least one qualifying record. Denominator is all directory profiles at the stated level. Missing = profiles minus numerator. Missing evidence has no implication for actual activity.",
            "brief.*": "Presence of a rendered brief category assembled through loadDepartmentBrief. Category names and destinations are in DATA_DISPLAY_MAPPING.json.",
            "directoryCounty": "At least one documented directory association, including mailing, locality, practice or service area. County rows are nonadditive. Disputed candidates alone are excluded from those rows.",
            "noCountyCandidate": "No county, other location association or disputed candidate. disputedCounty counts all conflicts independently.",
            "profileMapPoint": "Any shipped directory coordinate, including approximate street-range matches. explicitNerisHqPoint is the narrower count with an explicit NERIS reported headquarters label. Both use all profiles as denominator. Full physical-headquarters threshold requires additional adjudication.",
            "stations": "Rows are distinct NERIS station IDs grouped by station address state. Numerator stationCoordinates or stationCounty; denominator stationRecords. Source-reported coordinates and boundary matches alone do not establish current operation. County rows only include county-located station records.",
            "equipment": "AED, device, supplier and manufacturer count documentary evidence at any lifecycle stage. reportedInServiceQuantity requires an in-service observation and a quantity. Historical observations do not establish a complete current inventory. datedPurchase uses lastPurchasedOn, paidEquipment uses paidOn.",
            "claims": "Medicare and Medicaid indicate attributable billing observations. payerMix includes published payment-source shares. payerDenialFigure requires a named payer on a denial metric and is not a rate-coverage measure.",
            "delta": "Compare exact snapshots in Git. Initial measured deltas against the preceding build are recorded in VALIDATION_REPORT.md. New series have no previous comparable measurement."
        },
        "unmeasured": ["complete eligible provider universe", "complete current owned AED inventories", "agency-specific payer denial rates with comparable denominators", "fully adjudicated physical headquarters", "station-equipment completeness", "confirmed purchasing authority coverage", "clinical comparability", "active medically eligible provider denominator", "private evidence populations", "freshness and end-user validation by field"],
        "detailSources": {"provider": "/data/providers/evidence-presence-{state}.json",
                          "providerDirectory": "/data/providers/{state}.json", "station": "/registry/neris-station-map/{state}.json"},
        "national": {k: national[k] for k in measures}, "states": jurisdictions,
        "countyColumns": measures, "counties": {k: [counts[m] for m in measures] for k, counts in areas.items()}
    }

def serialize(report):
    counties = report.pop("counties")
    header = json.dumps(report, indent=2)[:-2]
    entries = [f'    "{key}": ' + json.dumps(values, separators=(",", ":")) for key, values in counties.items()]
    return header + ',\n  "counties": {\n' + ',\n'.join(entries) + '\n  }\n}\n'

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    payload = serialize(measure())
    if args.check:
        if not REPORT.is_file() or REPORT.read_text() != payload:
            if REPORT.is_file():
                previous = read(REPORT)
                actual = json.loads(payload)
                changed = {key: {"committed": previous.get("national", {}).get(key), "built": value}
                           for key, value in actual["national"].items()
                           if previous.get("national", {}).get(key) != value}
                print("National coverage differences:", json.dumps(changed, sort_keys=True))
                for section in ("states", "counties"):
                    old_rows = previous.get(section, {})
                    new_rows = actual[section]
                    keys = sorted(key for key in old_rows.keys() | new_rows.keys()
                                  if old_rows.get(key) != new_rows.get(key))
                    print(f"Changed {section}: {len(keys)}", ", ".join(keys[:50]))
            # Preserve exact generated repair candidates in the existing always-uploaded
            # evidence-cycle artifact. Do not replace the committed baseline or pass CI.
            repair=ROOT/"generated-artifacts/evidence-cycle/coverage-repair"
            repair.mkdir(parents=True,exist_ok=True)
            candidate=repair/"DATA_COVERAGE_REPORT.json"
            candidate.write_text(payload)
            import importlib.util
            spec=importlib.util.spec_from_file_location("eligibility_repair",ROOT/"scripts/report-intelligence-coverage.py")
            module=importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            eligible=module.measure(DIST/"data/providers",coverage_path=candidate)
            (repair/"INTELLIGENCE_ELIGIBILITY_REPORT.json").write_text(module.serialize(eligible))
            raise SystemExit("Coverage changed. Exact regenerated candidates retained for review; CI remains failed.")
    else:
        REPORT.write_text(payload)
    print("Reconciled nationwide provider and station coverage", hashlib.sha256(payload.encode()).hexdigest())
