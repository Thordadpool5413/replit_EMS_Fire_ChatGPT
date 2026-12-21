import unittest
from recover_official_state_evidence import parse_crosswalk, classify_crosswalk, parse_idaho, verify_idaho


class OfficialStateEvidenceTests(unittest.TestCase):
    def test_exact_pairs_and_unparsed_lines(self):
        mn, held = parse_crosswalk("MN", "Last Updated: 06/17/2026\nGrand Lake Volunteer Fire Department    69128   FD27137255\n\fAnother Agency  12345  \n")
        self.assertEqual((mn[0]["fdid"], mn[0]["nerisId"], mn[0]["page"]), ("69128", "FD27137255", 1))
        self.assertEqual(len(held), 2)
        wv, held = parse_crosswalk("WV", "FD54 097 445   Adrian VFD    49101    Upshur\n")
        self.assertEqual((wv[0]["fdid"], wv[0]["nerisId"], wv[0]["reportedCounty"]), ("49101", "FD54097445", "Upshur"))
        self.assertFalse(held)

    def test_native_crosswalk_conflicts_never_merge(self):
        rows, _ = parse_crosswalk("MN", "Grand Lake Volunteer Fire Department 69128 FD27137255\n")
        old = [["usfa:MN:69128", "USFA", "Grand Lake Volunteer Fire Department", "MN", "Example", "55801", "27137"]]
        new = [{"id": "FD27137255", "name": "Grand Lake Volunteer Fire Department", "state": "MN", "address": ["", "", "Example"]}]
        results = classify_crosswalk("MN", rows, old, new, {}, {})
        self.assertEqual(results[0]["disposition"], "official_pair_with_both_native_identities")
        self.assertFalse(results[0]["canonicalMergeAuthorized"])
        self.assertEqual(classify_crosswalk("MN", rows, old, new, {"NERIS:FD27137255": "69128"}, {})[0]["disposition"], "existing_alias_confirmed_by_authority")
        self.assertEqual(classify_crosswalk("MN", rows, old, new, {"NERIS:FD27137255": "69129"}, {})[0]["disposition"], "conflicting_existing_alias")
        self.assertTrue(all(r["disposition"] == "conflicting_official_pair" for r in classify_crosswalk("MN", rows + [{**rows[0], "fdid": "69129"}], old, new, {}, {})))

    def test_idaho_exact_sections_and_no_silent_missing_rows(self):
        text = "FY2027 EMS Agency Vehicle and\nVehicles\n1. Agency A    Patient Transport    $230,000.00\nEquipment\n1. Agency B    Monitor/AED    $32,500.00\n"
        rows = parse_idaho(text)
        self.assertEqual([r["awardCents"] for r in rows], [23000000, 3250000])
        self.assertEqual(rows[1]["purpose"], "Monitor/AED")
        with self.assertRaises(ValueError):
            parse_idaho(text.replace("1. Agency B", "2. Agency B"))
        with self.assertRaises(ValueError):
            verify_idaho(rows, rows)


if __name__ == "__main__":
    unittest.main()
