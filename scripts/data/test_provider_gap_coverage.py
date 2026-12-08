import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("provider_gaps", Path(__file__).resolve().parents[1] / "report-provider-gap-coverage.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


class ProviderGapTest(unittest.TestCase):
    def fixture(self):
        scopes = {s: "documented" for s in mod.SCOPES}
        pending = dict(scopes, medical="unknown")
        outside = dict(scopes, medical="sourceReportedOutside")
        ledger = {
            "A": {"kind": "combined", "counties": ["01001", "01003"], "scope": scopes, "nativeSourceKeys": ["A", "A-alias"], "presentMetrics": ["clinical"]},
            "B": {"kind": "ems", "counties": ["01001"], "scope": pending, "nativeSourceKeys": ["B"], "presentMetrics": []},
            "C": {"kind": "fire", "counties": [], "scope": outside, "nativeSourceKeys": ["C"], "presentMetrics": []},
        }
        def area(keys):
            rows = [ledger[k] for k in keys]
            sc = {s: {v: sum(row["scope"][s] == v for row in rows) for v in mod.STATUSES} for s in mod.SCOPES}
            m = dict(sc["medical"])
            m.update({mod.PRESENT[v]: sum(row["scope"]["medical"] == v and "clinical" in row["presentMetrics"] for row in rows) for v in mod.STATUSES})
            m["potential"] = len(rows) - m["sourceReportedOutside"]
            m["presentPotential"] = sum(m[mod.PRESENT[v]] for v in mod.STATUSES[:-1])
            m["target95Presence"] = (95 * m["potential"] + 99) // 100
            m["gapTo95Presence"] = max(0, m["target95Presence"] - m["presentPotential"])
            return {"profiles": len(rows), "scopes": sc, "metrics": {"clinical": m}}
        def flatten(a):
            return {"profiles": a["profiles"], **{s + "." + k: v for s, values in a["scopes"].items() for k, v in values.items()}, **{"clinical." + k: v for k, v in a["metrics"]["clinical"].items()}}
        national = area(["A", "B", "C"])
        return ledger, {
            "snapshotDate": "2026-12-02", "certification": {"status": "not_certified"}, "sourceRouteCount": 4,
            "metricDefinitions": [{"id": "clinical", "scope": "medical"}], "national": national,
            "states": {"AL": national}, "unassignedByState": {"AL": area(["C"])},
            "geography": {"statesIncludingDC": 1, "countyEquivalentsAudited": 2},
            "countyColumns": list(flatten(national)),
            "counties": {"01001": list(flatten(area(["A", "B"])).values()), "01003": list(flatten(area(["A"])).values())},
        }

    def run_fixture(self, ledger, report):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            mod.write(root / "ledger" / "AL.json", ledger)
            mod.reconcile(report, root / "ledger", root / "output")
            return mod.load(root / "output" / "providers" / "AL.json"), mod.load(root / "output" / "summary.json")

    def test_unknown_and_outside_are_not_conflated_and_counties_overlap(self):
        rows, summary = self.run_fixture(*self.fixture())
        self.assertEqual(rows["A"]["missingPotentialMetrics"], [])
        self.assertEqual(rows["B"]["missingPotentialMetrics"], ["clinical"])
        self.assertEqual(rows["B"]["scopeReviewRequired"], ["medical"])
        self.assertEqual(rows["C"]["missingOutsideReportedScope"], ["clinical"])
        self.assertTrue(rows["C"]["countyAssignmentRequired"])
        self.assertEqual(summary["profiles"], 3)
        self.assertEqual(summary["nationalGaps"]["clinical"]["gapTo95Presence"], 1)
        self.assertEqual(summary["countyGaps"]["01001"]["profiles"], 2)
        self.assertEqual(summary["countyGaps"]["01003"]["profiles"], 1)

    def test_mismatched_county_fails(self):
        ledger, report = self.fixture()
        ledger["B"]["counties"] = ["01003"]
        with self.assertRaisesRegex(ValueError, "Profile count mismatch"):
            self.run_fixture(ledger, report)

    def test_duplicate_native_source_fails(self):
        ledger, report = self.fixture()
        ledger["B"]["nativeSourceKeys"].append("A-alias")
        with self.assertRaisesRegex(ValueError, "Invalid source crosswalk"):
            self.run_fixture(ledger, report)


if __name__ == "__main__":
    unittest.main()
