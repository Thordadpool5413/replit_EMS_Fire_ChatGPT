import unittest
import json
import tempfile
from pathlib import Path
from federal_field_investigation import audit_federal_field_paths, classify_unobserved


class FederalFieldInvestigation(unittest.TestCase):
    def test_exact_attached_and_independent_fields(self):
        contract = {"id": "CONT_AWD_A", "fields": {"totalObligation": 0},
                    "annualObservations": [{"values": {"action_date": "2026-01-01"}}]}
        grant = {"femaSourceUrl": "https://example.gov/grant", "reviewedPurchase": {"requestedQuantity": 2}}
        path = "federalAwardDetail.fields.totalObligation"
        unseen = "federalGrantDetail.reviewedPurchase.requestedQuantity"
        declared = {"retained-awards:" + path: {"field": path, "group": "retained-awards"},
                    "funding:" + unseen: {"field": unseen, "group": "funding"}}
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            def put(name, data):
                (root / name).write_text(json.dumps(data))
            put("federal-award-details.json", {"records": [contract], "heldCountyConflicts": [
                {"id": "CONT_AWD_B", "annualObservations": [{"values": {"action_date": "2025-01-01"}}]}]})
            put("federal-afg-award-details.json", {"records": [grant]})
            put("federal-afg-archive.json", {"records": []})
            event = {"source": {"url": "https://www.usaspending.gov/award/CONT_AWD_A"}, "federalAwardDetail": contract}
            put("awards-FL.json", {"byProvider": {"FDID:FL:12345": [event]}})
            field = {"states": {"FL": {"mapped": {"retained-awards:" + path: 1}}}}
            audit = audit_federal_field_paths(root, ["FL"], field, declared)
            a = audit["paths"]["retained-awards:" + path]
            g = audit["paths"]["funding:" + unseen]
            self.assertEqual((a["independentEditionOccurrences"], a["attachedProviderOccurrences"]), (1, 1))
            self.assertEqual((g["independentEditionOccurrences"], g["attachedProviderOccurrences"]), (1, 0))
            self.assertEqual(classify_unobserved(declared["funding:" + unseen], g)["investigationStatus"],
                             "independent_federal_evidence_without_provider_value")
            with self.assertRaisesRegex(AssertionError, "field projection mismatch"):
                audit_federal_field_paths(root, ["FL"], {"states": {"FL": {"mapped": {}}}}, declared)
            del event["federalAwardDetail"]
            put("awards-FL.json", {"byProvider": {"FDID:FL:12345": [event]}})
            with self.assertRaisesRegex(AssertionError, "Missing or changed"):
                audit_federal_field_paths(root, ["FL"], field, declared)

    def test_conditional_fields_not_falsely_closed(self):
        self.assertEqual(classify_unobserved({"group": "brief-status", "field": "unavailable[]"}, None)["investigationStatus"],
                         "conditional_source_failure_diagnostic")
        self.assertEqual(classify_unobserved({"group": "equipment", "field": "warrantyEnds"}, None)["investigationStatus"],
                         "source_specific_review_required")
        for group in ("neris-native-metrics", "nfirs-native-metrics"):
            for field in ("clinicalObservation.numerator", "denialPayer", "comparison", "format", "source.excerpt"):
                self.assertEqual(classify_unobserved({"group":group,"field":field},None)["investigationStatus"],
                                 "not_applicable_to_native_incident_contract")
            self.assertEqual(classify_unobserved({"group":group,"field":"nativeOperationalSource.firstCallEpochMs"},None)["investigationStatus"],
                             "source_specific_review_required")
        self.assertEqual(classify_unobserved({"group":"operations","field":"clinicalObservation.numerator"},None)["investigationStatus"],
                         "source_specific_review_required")


if __name__ == "__main__":
    unittest.main()
