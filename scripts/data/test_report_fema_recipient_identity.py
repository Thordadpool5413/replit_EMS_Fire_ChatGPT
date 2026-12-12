import json
import tempfile
import unittest
from pathlib import Path
from report_fema_recipient_identity import RecipientCandidateIndex,native_award_review,full_held_review

def provider(id,name,county,city,aliases=()):
    return {"ref":{"state":"FL","source":"registry","id":id},"name":name,"county":county,"city":city,"aliases":list(aliases)}

class IndexedFemaReviewTests(unittest.TestCase):
    def setUp(self):
        self.index=RecipientCandidateIndex("FL",[
            provider("A","Lake Fire Department","12009","Lake",["Lake Fire Company"]),
            provider("B","Lake Rescue District","12009","Lake"),
            provider("C","Pine Fire Department","12009","Lake"),
            provider("D","Lake Fire Company",None,"Lake"),
            provider("E","Lake Fire Department","12011","Lake"),
        ])
    def test_candidates_require_explicit_geography_for_token_lookup(self):
        self.assertEqual([x["route"] for x in self.index.match("Lake Fire Company","12009","Lake")],["registry/A","registry/D","registry/B"])
        self.assertEqual([x["route"] for x in self.index.match("Lake Fire Company")],["registry/A","registry/D"])
        self.assertFalse(any(x["sameCounty"] for x in self.index.match("Lake Fire Company",None,"Lake")))
        self.assertEqual(self.index.match("Fire Department","12009","Lake"),[])
        self.assertEqual(self.index.match("Lake Fire Company","12011","Lake")[1]["route"],"registry/D")
    def award(self,**overrides):
        return {"id":"FL/0/award-1","sourceState":"FL","sourceCounty":"12009","status":"identity_unresolved","label":"Lake Fire Company",
                "fundingObservation":{"sourceUrl":"https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/award-1","awardNumber":"EMW-1","fiscalYear":2024},**overrides}
    def transaction(self,**overrides):
        row={"sourceId":"FL/0/award-1","femaSourceUrl":self.award()["fundingObservation"]["sourceUrl"],"recipientState":"FL","recipientCountyFips":"12009","nativeObservationKey":"exact-1",
             "values":{"recipient_uei":"ABCDEFGHIJKL","recipient_name":"LAKE FIRE COMPANY","recipient_city_name":"LAKE","award_id_fain":"EMW-1"}}
        return {**row,**overrides}
    def test_exact_native_bindings_and_conflicting_counties(self):
        r=native_award_review(self.award(),[self.transaction()],self.index)
        self.assertEqual(r["recipientUeis"],["ABCDEFGHIJKL"])
        self.assertTrue(r["localityCandidateBasis"])
        self.assertEqual(r["verifiedRoutes"],[])
        self.assertEqual(r["indexedCandidateCount"],3)
        conflict=native_award_review(self.award(),[self.transaction(),self.transaction(recipientCountyFips="12011",nativeObservationKey="exact-2")],self.index)
        self.assertTrue(conflict["nativeIdentityConflict"])
        self.assertFalse(conflict["localityCandidateBasis"])
        self.assertEqual(conflict["indexedCandidateCount"],2)
        with self.assertRaises(AssertionError):native_award_review(self.award(),[self.transaction(recipientState="GA")],self.index)
    def test_population_and_missing_archive_rows_are_not_promoted(self):
        row=self.award()
        other=self.award(id="FL/1/award-2",label="Unknown recipient",fundingObservation={"sourceUrl":"https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/award-2","awardNumber":"EMW-2","fiscalYear":2023})
        national={"national":{"funding-afg":{"records":2,"identity_unresolved":2}}}
        with tempfile.TemporaryDirectory() as tmp:
            out=Path(tmp)
            result=full_held_review(national,{"dataset":"funding-afg","records":[row,other]},{"FL":self.index},[self.transaction()],out)
            self.assertEqual(result["metrics"]["heldRecords"],2)
            self.assertEqual(result["metrics"]["withRetainedUei"],1)
            self.assertEqual(result["newProviderRelationships"],0)
            rows=[json.loads(line) for line in (out/"held-award-worklists/FL.jsonl").read_text().splitlines()]
            self.assertEqual([r["currentDisposition"] for r in rows],["identity_unresolved","identity_unresolved"])
            self.assertEqual(rows[1]["recipientUeis"],[])
            self.assertEqual(rows[1]["indexedCandidateCount"],0)
