import unittest
from collections import Counter,defaultdict
from intelligence_completion_matrix import classify_group,verify_family,alternate,index_source_ledger,verify_public_family_ids,STATUSES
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
    def test_ledger_route_membership_preserves_shared_physician_and_held_rows(self):
        dataset="physician-annual"
        ledger={"dataset":dataset,"records":[
            {"id":"a","status":"linked","routes":[{"state":"IA","route":"registry/one"},{"state":"FL","route":"registry/two"}]},
            {"id":"b","status":"identity_unresolved","candidates":[{"state":"IA","route":"registry/one"}]},
        ]}
        national={k:0 for k in STATUSES}
        national.update(records=2,observations=2,linked=1,identity_unresolved=1)
        exact=defaultdict(Counter);alternatives=defaultdict(Counter);ids=defaultdict(lambda:defaultdict(set))
        result=index_source_ledger(dataset,ledger,national,exact,alternatives,ids)
        self.assertEqual(result["linkedRecords"],1)
        self.assertEqual(result["verifiedRouteAssociations"],2)
        self.assertEqual(exact[("IA","registry/one")][dataset],1)
        self.assertEqual(ids[("FL","registry/two")][dataset],{"a"})
        self.assertFalse(alternatives)
        with self.assertRaises(AssertionError):
            index_source_ledger(dataset,ledger,dict(national,linked=2),defaultdict(Counter),defaultdict(Counter),defaultdict(lambda:defaultdict(set)))
    def test_native_ids_cannot_be_substituted_or_duplicated(self):
        self.assertEqual(verify_public_family_ids({"a","b"},["b","a"]),2)
        for actual in [["a","c"],["a","a"],["a"],["a","b","c"],["a",None]]:
            with self.assertRaises(AssertionError):verify_public_family_ids({"a","b"},actual)
if __name__=="__main__":unittest.main()
