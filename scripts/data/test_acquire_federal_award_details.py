import unittest
from acquire_federal_award_details import detail_batch, transaction_history

ID="CONT_AWD_EXAMPLE_9700_-NONE-_-NONE-"
ROW={"id":ID,"recipient":"Example Contractor","county":"12009"}
SNAPSHOT={"schemaVersion":1,"source":"USAspending","byState":{"FL":{"awards":[ROW]}}}
PACK={"schemaVersion":1,"source":"USAspending","records":[]}
def payload():
    return {"generated_unique_award_id":ID,"category":"contract","recipient":{"recipient_name":"Example Contractor",
             "location":{"location_country_code":"USA","state_code":"FL","county_code":"009"}}}
class AwardDetailsTests(unittest.TestCase):
    def test_exact_detail_and_resumption(self):
        p,r=detail_batch(SNAPSHOT,PACK,1,lambda _:payload())
        self.assertEqual(r["newRetained"],1)
        self.assertEqual(r["providerRelationshipsClosed"],0)
        p2,r2=detail_batch(SNAPSHOT,p,1,lambda _:self.fail("Already retained"))
        self.assertEqual(p2,p)
        self.assertEqual(r2["attempted"],0)
    def test_conflict_does_not_become_an_award(self):
        wrong=payload()
        wrong["recipient"]["location"]["county_code"]="021"
        p,r=detail_batch(SNAPSHOT,PACK,1,lambda _:wrong)
        self.assertEqual(p["records"],[])
        self.assertEqual(r["remaining"],1)
        self.assertEqual(len(r["failures"]),1)
    def test_signed_transaction_and_native_ids(self):
        def fetch(url,body):
            self.assertEqual(body["award_id"],ID)
            return {"page_metadata":{"page":1,"hasNext":False},"results":[
                {"id":"TX-1","federal_action_obligation":100},
                {"id":"TX-2","federal_action_obligation":-25}]}
        r=transaction_history(ID,fetch)
        self.assertEqual(r["status"],"retrieved")
        self.assertEqual(r["transactionRows"],2)
        self.assertEqual(r["pages"][0]["results"][1]["federal_action_obligation"],-25)
    def test_duplicate_and_capped_transactions(self):
        with self.assertRaises(ValueError):
            transaction_history(ID,lambda *_:{"page_metadata":{"page":1,"hasNext":False},"results":[{"id":"T"},{"id":"T"}]})
        r=transaction_history(ID,lambda *_:{"page_metadata":{"page":1,"hasNext":True},"results":[{"id":"T"}]},max_pages=1,limit=1)
        self.assertEqual(r["status"],"partial_page_cap")
if __name__=="__main__":
    unittest.main()
