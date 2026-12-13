import unittest
from copy import deepcopy
from equipment_lifecycle_worklist import build_worklist, field_values, PATH_GROUP

class EquipmentLifecycleWorklist(unittest.TestCase):
    def fixture(self):
        p={"ref":{"state":"ME","source":"registry","id":"usfa:ME:123"},"name":"Example provider","associatedCounties":[{"fips":"23001"}]}
        other={"ref":{"state":"AK","source":"registry","id":"usfa:AK:123"},"name":"Other provider","associatedCounties":[]}
        row={"category":"monitor","status":"Proposed purchase","source":{"url":"https://example.gov/plan","date":"2026-10-01","label":"Plan"},"assetContext":{"scope":"response-fleet","quantityBasis":"requested","capitalProject":{"projectId":"p","sourceRecordId":"r","scopeId":"scope","availableFundingAmount":0}}}
        snapshot={"population":[p,other],"providers":[dict(p,equipment=[row])],"providerCount":1,"equipmentRecordCount":1}
        fields=[{"group":"equipment","field":x,"occurrences":0} for x in PATH_GROUP]
        return snapshot,fields
    def test_complete_original_path_cohort_and_independent_population(self):
        snapshot,fields=self.fixture()
        result=build_worklist(snapshot,fields,2)
        self.assertEqual(result["originalEquipmentPaths"],34)
        self.assertEqual(result["assetLifecycleObservations"],1)
        self.assertEqual(result["assetLifecycleProviders"],1)
        self.assertEqual(result["jurisdictions"],2)
        self.assertEqual(result["byState"]["AK"]["equipmentRecords"],0)
        obs=result["observations"][0]
        self.assertEqual(obs["providerRoute"],"ME/registry/usfa:ME:123")
        self.assertEqual(obs["directoryCountyAssociations"],["23001"])
        self.assertEqual(obs["nativeProjectId"],"p")
        self.assertEqual(obs["sourceReview"],"pending")
        self.assertEqual(obs["runtimeReview"],"pending")
        by_path={x["path"]:x for x in result["paths"]}
        balance=by_path["equipment:assetContext.capitalProject.availableFundingAmount"]
        self.assertEqual(balance["structuredRowsWithValue"],1)
        self.assertEqual(balance["projectedOccurrences"],0)
        self.assertFalse(balance["consumerCertified"])
        self.assertFalse(by_path["equipment:warrantyEnds"]["sourceAbsenceEstablished"])
        self.assertEqual(by_path["equipment:warrantyEnds"]["structuredRowsWithValue"],0)
    def test_array_paths_and_zero_not_missing(self):
        self.assertEqual(field_values({"assetContext":{"allocations":[{"stationNumber":"3"},{"label":"Engine 5"}]}},"assetContext.allocations[].stationNumber"),["3"])
        self.assertEqual(field_values({"quantity":0},"quantity"),[0])
        self.assertEqual(field_values({"quantity":None},"quantity"),[])
    def test_observation_duplicates_do_not_merge_and_bad_routes_fail(self):
        snapshot,fields=self.fixture()
        row=snapshot["providers"][0]["equipment"][0]
        snapshot["providers"][0]["equipment"].append(deepcopy(row))
        snapshot["equipmentRecordCount"]=2
        result=build_worklist(snapshot,fields,2)
        self.assertEqual(result["assetLifecycleObservations"],2)
        self.assertEqual(result["assetLifecycleProviders"],1)
        self.assertNotEqual(result["observations"][0]["observationKey"],result["observations"][1]["observationKey"])
        snapshot["providers"][0]["associatedCounties"]=[]
        with self.assertRaises(AssertionError):
            build_worklist(snapshot,fields,2)
    def test_missing_original_registry_path_fails_closed(self):
        snapshot,fields=self.fixture()
        with self.assertRaises(AssertionError):
            build_worklist(snapshot,fields[:-1],2)

if __name__ == "__main__":
    unittest.main()
