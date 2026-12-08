import unittest
from intelligence_completion_matrix import classify_group,verify_family,alternate
class CompletionMatrixTests(unittest.TestCase):
    def test_missing_is_not_source_absence(self):
        groups=["funding","award-edition","fact-funding"]
        self.assertEqual(classify_group(groups,{}),"projection_not_observed")
        self.assertEqual(classify_group(groups,{"award-edition":1}),"metadata_only")
        self.assertEqual(classify_group(groups,{"fact-funding":2}),"summary_only")
        self.assertEqual(classify_group(groups,{"funding":2,"award-edition":1}),"observation_projection_present")
    def test_exact_source_counts(self):
        self.assertEqual(verify_family(3,2,1),{"linked":3,"projected":2,"alternate":1})
        for args in [(3,2,0),(1,2,0),(0,0,1),(-1,0,0),(True,1,0)]:
            with self.assertRaises(AssertionError):verify_family(*args)
    def test_alternatives_are_scope_specific(self):
        self.assertTrue(alternate("wa-contractors",{"reason":"same_rate_setting_profile"}))
        self.assertTrue(alternate("historical-stations",{"stationIdentity":{"scope":"historical-site-identity-only"}}))
        self.assertFalse(alternate("historical-stations",{"stationIdentity":{"scope":"historical-site-measures"}}))
        self.assertFalse(alternate("funding-other",{"reason":"same_rate_setting_profile"}))
if __name__=="__main__":unittest.main()
