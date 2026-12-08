import unittest
from report_recipient_crosswalk import crosswalk, classify, REVIEW, read, SOURCE

class RecipientCrosswalkTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = read(SOURCE)["records"]

    def test_full_native_population_and_no_inferred_links(self):
        identities, decisions, summary = crosswalk(self.rows)
        self.assertEqual((summary["uniqueUeis"], summary["transactions"], summary["jurisdictions"]), (1280,1376,50))
        self.assertEqual(summary["researchClasses"]["municipal_name_candidate"],913)
        self.assertEqual(summary["researchClasses"]["district_name_candidate"],63)
        self.assertEqual(summary["narrowMunicipalNameCandidates"],842)
        self.assertEqual(summary["distinctParentObservations"],57)
        self.assertFalse(summary["priorBaselineMethodologyVerified"])
        self.assertEqual(summary["newProviderLinksPromoted"],0)
        self.assertEqual(summary["newActiveOpportunities"],0)
        self.assertEqual(len(decisions),1)
        self.assertEqual(decisions[0]["sourceId"],REVIEW["sourceId"])
        self.assertEqual(decisions[0]["organizationalRelationship"]["operator"],"Fort Worth Fire Department")
        self.assertIsNone(decisions[0]["providerRoute"])
        self.assertEqual(decisions[0]["beneficiaryStatus"],"not_independently_established")
        self.assertTrue(all(o["opportunityStatus"]=="historical_context_only" for i in identities for o in i["observations"]))

    def test_duplicate_and_changed_review_fail_closed(self):
        with self.assertRaises(ValueError):
            crosswalk(self.rows + [self.rows[0]])
        changed = dict(REVIEW, sourceId="wrong")
        with self.assertRaises(ValueError):
            crosswalk(self.rows, review=changed)

    def test_built_join_requires_exact_native_coverage(self):
        r = self.rows[0]
        v = r["values"]
        worklist = [{"uei":v["recipient_uei"],"observations":[{
            "nativeTransactionKey":r["nativeObservationKey"],
            "sourceId":r["sourceId"],"currentDisposition":"linked",
            "currentRoutes":["existing-route"],"candidateRoutes":[{"route":"research-only"}],"candidateCount":1
        }]}]
        ids, _, summary = crosswalk([r],worklist,review=None)
        self.assertTrue(summary["builtWorklistJoined"])
        self.assertEqual(ids[0]["observations"][0]["existingRoutes"],["existing-route"])
        self.assertEqual(summary["newProviderLinksPromoted"],0)
        worklist[0]["observations"][0]["sourceId"]="wrong"
        with self.assertRaises(ValueError):
            crosswalk([r],worklist,review=None)

    def test_name_does_not_establish_organization(self):
        self.assertEqual(classify(["CITY OF EXAMPLE"]),"municipal_name_candidate")
        self.assertEqual(classify(["RURAL FIRE DISTRICT"]),"district_name_candidate")
        self.assertEqual(classify(["VOLUNTEER FIRE COMPANY"]),"other_recipient")

if __name__ == "__main__":
    unittest.main()
