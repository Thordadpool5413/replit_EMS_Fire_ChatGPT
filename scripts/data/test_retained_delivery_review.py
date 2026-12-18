import gzip
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from retained_delivery_review import HeldDelivery, investigate_inputs


class DeliveryReviewTests(unittest.TestCase):
    def test_candidates_do_not_assign_county_and_state_records_match_exactly(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "FL.json").write_text(json.dumps([{"ref":{"state":"FL","source":"registry","id":"1"},"county":"12001"}]))
            row = {"id":"example","status":"ambiguous","sourceState":"FL","sourceScopeStates":["FL"],
                   "verifiedRouteCounties":[],"counties":[],"candidates":[{"state":"FL","route":"registry/1"}]}
            file = root / "reconciliation-scope-FL-stations.json.gz"
            def check(rows):
                file.write_bytes(gzip.compress(json.dumps({"state":"FL","dataset":"stations","records":rows}).encode()))
                review = HeldDelivery(root, ["FL"], {"12001":"FL"})
                review.verify("stations", [row], {"ambiguous"})
                return review.totals
            self.assertEqual(check([row])["exactStateRows"], 1)
            for rows in ([], [row,row], [dict(row,reason="changed")]):
                with self.assertRaises(AssertionError):
                    check(rows)
            row["counties"] = ["12001"]
            with self.assertRaises(AssertionError):
                check([row])

    def test_populated_and_unpopulated_inputs_are_distinct(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "build-loader-reads.json").write_text(json.dumps({"sourceCommit":"s",
                "retainedPathReview":{"funding":{"rows":2,"fields":{"amount":1}}}}))
            (root / "reconciliation-source-historical-stations.json").write_text('{"records":[]}')
            items = [{"investigationStatus":"source_specific_review_required","group":"funding","field":f}
                     for f in ("amount","publishedOn")]
            investigate_inputs(root,root,"s",items)
            self.assertEqual(items[0]["investigationStatus"],"populated_input_requires_projection_review")
            self.assertEqual(items[1]["investigationStatus"],"unpopulated_in_checked_adapter_inputs")
            with self.assertRaises(AssertionError):
                investigate_inputs(root,root,"stale",items)
