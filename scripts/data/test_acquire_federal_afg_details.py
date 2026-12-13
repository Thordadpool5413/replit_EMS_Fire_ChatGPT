import json
import tempfile
import unittest
from pathlib import Path
from acquire_federal_afg_details import batch,validate_direct,candidate_id

FAIN="EMW-2022-FG-00033"
ITEM={"femaAwardNumber":FAIN,"femaRecipient":"ST LUCIE COUNTY FIRE DISTRICT","sourceState":"FL"}
def payload():
    return {"generated_unique_award_id":candidate_id(FAIN),"fain":FAIN,"category":"grant",
      "recipient":{"recipient_name":ITEM["femaRecipient"],"location":{"location_country_code":"USA","state_code":"FL"}},
      "awarding_agency":{"subtier_agency":{"name":"Federal Emergency Management Agency"}},
      "cfda_info":[{"cfda_number":"97.044"}]}
class DirectTests(unittest.TestCase):
    def test_context_is_required(self):
        self.assertEqual(validate_direct(payload(),ITEM),candidate_id(FAIN))
        for change in ({"fain":"OTHER"},{"category":"contract"},{"cfda_info":[]},{"recipient":{"recipient_name":"OTHER"}}):
            with self.assertRaises(ValueError):validate_direct(dict(payload(),**change),ITEM)
    def test_resume_exact_source_without_closure(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"work.jsonl"
            p.write_text(json.dumps({"dataset":"funding-afg","sourceId":"FL/0/a","sourceState":"FL","status":"ambiguous",
             "retainedIdentityReview":{"awardNumber":FAIN,"recipient":ITEM["femaRecipient"],"fiscalYear":2022,
             "sourceUrl":"https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/a"}})+"\n")
            result,receipt=batch(p,{"schemaVersion":1,"source":"USAspending","records":[]},1,fetcher=lambda _:payload())
            self.assertEqual(receipt["newRetained"],1)
            self.assertFalse(result["records"][0]["exceptionClosed"])
            self.assertFalse(result["records"][0]["operatingProviderVerified"])
            resumed,second=batch(p,result,1,fetcher=lambda _:self.fail("Already acquired"))
            self.assertEqual(resumed,result);self.assertEqual(second["attempted"],0)
if __name__=="__main__":unittest.main()
