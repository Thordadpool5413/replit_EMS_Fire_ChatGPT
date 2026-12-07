import json
from pathlib import Path
import tempfile
import unittest
from acquire_fema_award_identity import (request_body, classify, verify_pages, run, LIMIT)

AWARD = "EMW-2024-FG-001"
ITEM = {"sourceId":"FL/1/a","sourceState":"FL","sourceStatus":"identity_unresolved",
        "fiscalYear":2024,"femaAwardNumber":AWARD,"femaRecipient":"CITY TEST",
        "femaSourceUrl":"https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/a"}

def record(**changes):
    return dict({"Award ID":AWARD,"generated_internal_id":"ASST_NON_TEST_70",
                 "Recipient Name":"CITY TEST","Recipient UEI":"ABC123DEF456",
                 "Recipient DUNS Number":"012345678",
                 "Recipient Location":{"location_country_code":"USA","state_code":"FL"},
                 "Awarding Sub Agency":"Federal Emergency Management Agency",
                 "primary_assistance_listing":{"cfda_number":"97.044"}}, **changes)

def page(rows, n=1, more=False):
    return {"spending_level":"awards","limit":LIMIT,"page_metadata":{"page":n,"hasNext":more},"results":rows}

class AwardIdentityTests(unittest.TestCase):
    def test_request_exact_grant_scope(self):
        body = request_body(AWARD, 1, "2026-12-07")
        self.assertEqual(body["filters"]["award_ids"], ['"'+AWARD+'"'])
        self.assertEqual(body["filters"]["program_numbers"], ["97.044"])
        self.assertFalse(body["subawards"])
        self.assertEqual(body["filters"]["time_period"][0]["start_date"], "2007-10-01")
    def test_exact_award_not_provider(self):
        rows = verify_pages([page([record()])], AWARD)
        receipt = classify(ITEM, rows, [ITEM])
        self.assertEqual(receipt["evidenceStatus"], "exact_award_recipient_evidence")
        self.assertEqual(receipt["federalCandidates"][0]["historicalDuns"], "012345678")
        self.assertFalse(receipt["operatingProviderVerified"])
        self.assertFalse(receipt["exceptionClosed"])
    def test_conflicting_context_and_nonunique_source(self):
        wrong = record(**{"Recipient Location":{"location_country_code":"USA","state_code":"GA"}})
        self.assertEqual(classify(ITEM, [wrong], [ITEM])["evidenceStatus"], "award_context_requires_review")
        self.assertEqual(classify(ITEM, [record()], [ITEM,dict(ITEM,fiscalYear=2025)])["evidenceStatus"], "ambiguous_native_award")
        self.assertEqual(classify(ITEM, [record()], [ITEM,dict(ITEM,femaRecipient="OTHER RECIPIENT")])["evidenceStatus"], "ambiguous_native_award")
        self.assertEqual(classify(ITEM, [record(),record(generated_internal_id="ASST_NON_OTHER")], [ITEM])["evidenceStatus"], "ambiguous_native_award")
    def test_bad_identifier_page_and_duplicate_fail_closed(self):
        for pages in ([page([record(**{"Award ID":"OTHER"})])],
                      [page([record(),record()])],
                      [page([record()],more=True)],
                      [page([record()],n=2)]):
            with self.assertRaises(ValueError):
                verify_pages(pages, AWARD)
    def test_cache_resumption_and_valid_empty(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            work=root/"work.jsonl"
            work.write_text(json.dumps({"dataset":"funding-afg","sourceId":ITEM["sourceId"],
                "sourceState":"FL","status":"identity_unresolved",
                "retainedIdentityReview":{"awardNumber":AWARD,"fiscalYear":2024,
                "recipient":"CITY TEST","sourceUrl":ITEM["femaSourceUrl"]}})+"\n")
            calls=[]
            def fake(body):
                calls.append(body)
                return page([])
            first=run(work,root/"result.json",root/"cache",1,24,fetcher=fake)
            second=run(work,root/"result.json",root/"cache",1,24,fetcher=fake)
            self.assertEqual(len(calls),1)
            self.assertEqual(first["evidenceStatuses"],{"no_exact_award_returned":1})
            self.assertEqual(second["newAwardQueries"],0)
            self.assertEqual(second["providerRelationshipsClosed"],0)
    def test_unavailable_not_empty_and_retriable(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            work=root/"work.jsonl"
            work.write_text(json.dumps({"dataset":"funding-afg","sourceId":ITEM["sourceId"],
                "sourceState":"FL","status":"identity_unresolved","retainedIdentityReview":
                {"awardNumber":AWARD,"fiscalYear":2024,"recipient":"CITY TEST","sourceUrl":ITEM["femaSourceUrl"]}})+"\n")
            def fail(body):
                raise OSError("offline")
            result=run(work,root/"result.json",root/"cache",1,24,fetcher=fail)
            self.assertEqual(result["evidenceStatuses"],{"acquisition_unavailable":1})
            self.assertEqual(result["failedAwardQueries"],1)
            recovered=run(work,root/"result.json",root/"cache",1,24,fetcher=lambda body:page([record()]))
            self.assertEqual(recovered["evidenceStatuses"],{"exact_award_recipient_evidence":1})

if __name__ == "__main__":
    unittest.main()
