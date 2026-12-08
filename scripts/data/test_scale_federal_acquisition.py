import unittest
from scale_federal_acquisition import select_grants,acquire_contracts,acquire_histories
def grant(i,state="FL",year=2024):
    return {"sourceId":state+"/"+str(i),"sourceState":state,"femaAwardNumber":f"EMW-{year}-FG-{i:05}","fiscalYear":year}
class ScalingTests(unittest.TestCase):
    def test_stable_state_windows_and_no_repeated_source(self):
        rows=[grant(1),grant(2),grant(3),grant(4,"GA"),grant(5,"GA")]
        wanted,_,counts=select_grants(rows,{"FL/1":{}},2,0)
        self.assertEqual([x["sourceId"] for x in wanted],["FL/2","GA/4","GA/5"])
        second,_,_=select_grants(rows,{"FL/1":{},"FL/2":{}},2,2)
        self.assertEqual([x["sourceId"] for x in second],["FL/3"])
        self.assertEqual(counts,{"FL":3,"GA":2})
    def test_duplicate_native_awards_stay_held(self):
        wanted,excluded,_=select_grants([grant(1),grant(1,"GA")],{},4,0)
        self.assertEqual(wanted,[]);self.assertEqual(excluded["ambiguousNativeId"],2)
    def test_contract_failed_record_does_not_block_next(self):
        ids=["CONT_AWD_"+x for x in ("FIRST","SECOND")]
        snapshot={"schemaVersion":1,"source":"USAspending","byState":{"FL":{"awards":[{"id":x,"recipient":"A","county":"12009"} for x in ids]}}}
        def fetch(url):
            if ids[0] in url:raise OSError("unavailable")
            return {"generated_unique_award_id":ids[1],"category":"contract","recipient":{"recipient_name":"A","location":{"location_country_code":"USA","state_code":"FL","county_code":"009"}}}
        result,attempts=acquire_contracts(snapshot,{"records":[]},377,2,fetch)
        self.assertEqual([x["id"] for x in result["records"]],[ids[1]])
        self.assertEqual(len(attempts),2)
if __name__=="__main__":unittest.main()
