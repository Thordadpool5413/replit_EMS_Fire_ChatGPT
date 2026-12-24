"""Export every built provider's outstanding evidence fields and verify geographic rollups.

This is a research queue, not a certification or an acquisition result.
The input ledger must be generated from the same checked production build.
"""
import argparse
import json
from collections import Counter
from pathlib import Path

STATUSES = ("documented", "provisional", "unknown", "conflict", "sourceReportedOutside")
PRESENT = dict(zip(STATUSES, ("presentDocumented", "presentProvisional", "presentUnknown", "presentConflict", "presentOutside")))
SCOPES = ("directory", "medical", "billing", "transport", "namedDirector")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, sort_keys=True, separators=(",", ":")) + "\n", encoding="utf-8")


def scope_progress(metrics, scopes, present, state=None):
    """Screen source presence only. Neither applicability nor clinical completeness is certified."""
    result = {}
    for scope, status in scopes.items():
        fields = {field for field, group in metrics.items() if group == scope}
        if not fields:
            continue
        restricted = {"officialMoCredential": "MO", "waLocallySetAmbulanceRates": "WA"}
        outside = {f for f in fields if f in restricted and state and restricted[f] != state and f not in present}
        fields -= outside
        observed = fields & present
        target = (9 * len(fields) + 9) // 10
        result[scope] = dict(status=status, observed=len(observed), tracked=len(fields), outsideJurisdiction=sorted(outside),
                             missing=sorted(fields - present),
                             additionalTo90=max(0, target - len(observed)) if fields and status == "documented" else None)
    return result


def reconcile(report, ledger_dir, output_dir):
    definitions = report["metricDefinitions"]
    metrics = {m["id"]: m["scope"] for m in definitions}
    require(len(metrics) == len(definitions) and set(metrics.values()) <= set(SCOPES), "Invalid metric definitions")
    states = report["states"]
    county_columns = report["countyColumns"]
    counties = {fips: dict(zip(county_columns, row)) for fips, row in report["counties"].items()}
    require(all(len(row) == len(county_columns) for row in report["counties"].values()), "Invalid county row")
    require(len(states) == report["geography"]["statesIncludingDC"] and len(counties) == report["geography"]["countyEquivalentsAudited"], "Geography count mismatch")
    require({p.stem for p in ledger_dir.glob("*.json")} == set(states), "Missing or unexpected state ledger")
    areas = {"national": Counter()}
    areas.update({st: Counter() for st in states})
    areas.update({fips: Counter() for fips in counties})
    areas.update({"unassigned:" + st: Counter() for st in states})
    seen = set()
    source_keys = set()
    summaries = {}
    for st in sorted(states):
        ledger = load(ledger_dir / (st + ".json"))
        rows = {}
        progress = {}
        for key, entry in sorted(ledger.items()):
            require(key not in seen, "Duplicate provider: " + key)
            seen.add(key)
            native = entry["nativeSourceKeys"]
            require(key in native and len(set(native)) == len(native) and not source_keys.intersection(native), "Invalid source crosswalk: " + key)
            source_keys.update(native)
            places = entry["counties"]
            require(len(places) == len(set(places)) and all(c in counties for c in places), "Invalid county mapping: " + key)
            scopes = entry["scope"]
            require(set(scopes) == set(SCOPES) and all(s in STATUSES for s in scopes.values()), "Invalid scope: " + key)
            present = set(entry["presentMetrics"])
            require(len(present) == len(entry["presentMetrics"]) and present <= set(metrics), "Invalid evidence fields: " + key)
            progress[key] = scope_progress(metrics, scopes, present, st)
            pending = []
            outside = []
            for metric, scope in metrics.items():
                if metric not in present:
                    (outside if scopes[scope] == "sourceReportedOutside" else pending).append(metric)
            for area in ["national", st, *(places or ["unassigned:" + st])]:
                counter = areas[area]
                counter["profiles"] += 1
                for scope, status in scopes.items():
                    counter[scope + "." + status] += 1
                for metric, scope in metrics.items():
                    status = scopes[scope]
                    counter[metric + "." + status] += 1
                    if metric in present:
                        counter[metric + "." + PRESENT[status]] += 1
            rows[key] = {"kind": entry["kind"], "counties": places, "scope": scopes,
                         "scopeReviewRequired": sorted(s for s, v in scopes.items() if v in ("unknown", "provisional", "conflict")),
                         "nativeSourceKeys": native, "presentMetrics": sorted(present),
                         "missingPotentialMetrics": sorted(pending), "missingOutsideReportedScope": sorted(outside),
                         "countyAssignmentRequired": not places}
        write(output_dir / "scope-progress" / (st + ".json"), {
            "scope": "Tracked field presence only. Unknown or disputed applicability cannot qualify as complete.",
            "providers": progress})
        write(output_dir / "providers" / (st + ".json"), rows)
        summaries[st] = {"profiles": len(rows), "profilesWithPotentialGaps": sum(bool(r["missingPotentialMetrics"]) for r in rows.values()),
                         "unassignedCounty": sum(r["countyAssignmentRequired"] for r in rows.values())}

    def compare(area, expected):
        actual = areas[area]
        require(actual["profiles"] == expected["profiles"], "Profile count mismatch: " + area)
        for scope in SCOPES:
            for status in STATUSES:
                column = scope + "." + status
                require(actual[column] == expected[column], "Scope mismatch: " + area + " " + column)
        for metric in metrics:
            for status in STATUSES:
                for column in (metric + "." + status, metric + "." + PRESENT[status]):
                    require(actual[column] == expected[column], "Evidence mismatch: " + area + " " + column)
            potential = sum(actual[metric + "." + s] for s in STATUSES[:-1])
            present = sum(actual[metric + "." + PRESENT[s]] for s in STATUSES[:-1])
            target = (95 * potential + 99) // 100
            for name, value in (("potential", potential), ("presentPotential", present), ("target95Presence", target), ("gapTo95Presence", max(0, target - present))):
                require(value == expected[metric + "." + name], "Target mismatch: " + area + " " + metric + "." + name)

    def flatten(area):
        return {"profiles": area["profiles"],
                **{scope + "." + k: v for scope, values in area["scopes"].items() for k, v in values.items()},
                **{metric + "." + k: v for metric, values in area["metrics"].items() for k, v in values.items()}}

    compare("national", flatten(report["national"]))
    require(len(seen) == report["national"]["profiles"] and len(source_keys) == report["sourceRouteCount"], "National crosswalk count mismatch")
    for st, summary in states.items():
        compare(st, flatten(summary))
        compare("unassigned:" + st, flatten(report["unassignedByState"][st]))
    for fips, summary in counties.items():
        compare(fips, summary)
    def gaps(area):
        return {m: {"potential": area[m + ".potential"], "present": area[m + ".presentPotential"],
                    "gapTo95Presence": area[m + ".gapTo95Presence"],
                    "missingPotential": area[m + ".potential"] - area[m + ".presentPotential"]} for m in metrics}
    write(output_dir / "summary.json", {"snapshotDate": report["snapshotDate"], "certification": report["certification"],
          "sourceRouteCount": len(source_keys), "profiles": len(seen), "states": summaries,
          "nationalGaps": gaps(flatten(report["national"])), "stateGaps": {s: gaps(flatten(a)) for s, a in states.items()},
          "countyGaps": {c: {"profiles": a["profiles"], "metrics": gaps(a)} for c, a in counties.items()},
          "unassignedCountyGaps": {s: gaps(flatten(a)) for s, a in report["unassignedByState"].items()},
          "note": "Missing evidence is not zero activity. Outside reported scope is not independent legal exclusion. County counts overlap. Evidence presence is not completeness."})
    print(f"Verified research queue: {len(seen)} profiles, {len(states)} jurisdictions, {len(counties)} county equivalents, {len(metrics)} metrics")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, default=Path("INTELLIGENCE_ELIGIBILITY_REPORT.json"))
    parser.add_argument("--ledger-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    reconcile(load(args.report), args.ledger_dir, args.output)
