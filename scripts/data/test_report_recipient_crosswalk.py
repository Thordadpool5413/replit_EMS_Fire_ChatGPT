import unittest
from report_recipient_crosswalk import crosswalk, classify, REVIEW, read, SOURCE, bind_beneficiary_reviews, BENEFICIARY_REVIEWS
from copy import deepcopy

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

    def test_beneficiary_evidence_preserves_distinct_parties_and_amount_scope(self):
        reviews = read(BENEFICIARY_REVIEWS)
        bound = bind_beneficiary_reviews(self.rows, reviews)
        self.assertEqual(len(bound),5)
        self.assertEqual({r['state'] for r in bound},{'AZ','MA','CA','NY','WA'})
        yonkers = next(r for r in bound if r['state']=='NY')
        self.assertEqual(yonkers['signedFederalObligation'],'887061.81')
        self.assertEqual(yonkers['municipalDecision']['reportedAuthorization'],975768)
        self.assertEqual(yonkers['municipalDecision']['reportedMatch'],88706.19)
        self.assertTrue(all(r['commercialStatus'].startswith('non_target_') for r in bound if r['state'] in {'CA','NY','WA'}))
        regional = next(r for r in bound if r["state"]=="MA")
        self.assertEqual(len(regional["reportedBeneficiaries"]),3)
        self.assertIsNone(regional["reportedBeneficiaries"][2]["allocation"])
        self.assertTrue(all(not r["providerAssignmentAuthorized"] and not r["activeOpportunityAuthorized"] for r in bound))
        for key, value in [("signedFederalObligation","0"),("providerAssignmentAuthorized",True),("activeOpportunityAuthorized",True)]:
            invalid = deepcopy(reviews)
            invalid["records"][0][key]=value
            with self.assertRaises(ValueError):
                bind_beneficiary_reviews(self.rows, invalid)
        invalid = deepcopy(reviews)
        invalid["records"].append(invalid["records"][0])
        with self.assertRaises(ValueError):
            bind_beneficiary_reviews(self.rows, invalid)

if __name__ == "__main__":
    unittest.main()
