import unittest
from recover_official_state_rosters import michigan_page, reconcile, name_key

class RosterTests(unittest.TestCase):
    def test_michigan_pagination_and_no_silent_row_loss(self):
        raw=b"<table><tr><td>04101</td><td>Ada Twp FD</td><td>Kent</td></tr></table><p>Displaying 1 - 1 of 1 item(s)</p><p>Page 1 of 1</p>"
        rows,receipt=michigan_page(raw,1)
        self.assertEqual(receipt,(1,1,1,1))
        self.assertEqual(rows[0]["fdid"],"04101")
        responsive=raw.replace(b"04101",b"Departmente ID: 04101").replace(b"Ada Twp FD",b"Departmente Name: Ada Twp FD").replace(b"Kent",b"County: Kent")
        self.assertEqual(michigan_page(responsive,1),(rows,receipt))
        self.assertRaises(ValueError,michigan_page,responsive.replace(b"04101",b"invalid"),1)
        self.assertRaises(ValueError,michigan_page,raw,2)
        self.assertRaises(ValueError,michigan_page,raw.replace(b"04101",b""),1)

    def test_exact_state_fdid_name_and_county_not_fuzzy_match(self):
        row={"fdid":"04101","departmentName":"Ada Twp FD","reportedCounty":"Kent"}
        reg=[["usfa:MI:04101","USFA","Ada Township Fire Department","MI","Ada","49301","26081"]]
        counties=[{"GEOID":"26081","NAME":"Kent County"},{"GEOID":"26005","NAME":"Allegan County"}]
        def run(rows):
            return reconcile("MI",rows,[],reg,[],{},{},counties)[0]
        self.assertEqual(run([row])[0]["providerKey"],"FDID:MI:04101")
        self.assertEqual(run([row])[0]["reportedCountyFips"],"26081")
        self.assertIsNone(run([{**row,"reportedCounty":"Allegan"}])[0]["providerKey"])
        self.assertIsNone(run([{**row,"departmentName":"Other Township FD"}])[0]["providerKey"])
        self.assertTrue(all(not x["providerKey"] for x in run([row,row])))
        self.assertNotEqual(name_key("North Ada FD"),name_key("Ada FD"))

    def test_utah_reported_pair_never_overrides_existing_alias(self):
        fdid={"fdid":"12345","departmentName":"Example Fire Department"}
        n={"nerisId":"FD49001001","departmentName":"Example Fire Department","reportedState":"UT",
           "reportedCounty":"Beaver","table":2,"row":1}
        reg=[["usfa:UT:12345","USFA","Example Fire Department","UT","Example","84713","49001"]]
        native=[{"id":n["nerisId"],"state":"UT","name":"Example Fire Department"}]
        counties=[{"GEOID":"49001","NAME":"Beaver County"}]
        def run(alias):
            return reconcile("UT",[fdid],[n],reg,native,alias,{},counties)
        result,held=run({})
        self.assertEqual(result[0]["disposition"],"documented_pair_no_merge")
        self.assertFalse(result[0]["canonicalMergeAuthorized"])
        self.assertFalse(held)
        result,held=run({"NERIS:FD49001001":"12345"})
        self.assertEqual(result[0]["disposition"],"verified_existing_alias")
        result,held=run({"NERIS:FD49001001":"54321"})
        self.assertEqual(result[0]["disposition"],"held_competing_canonical_alias")
        self.assertIsNone(result[0]["providerKey"])
        self.assertEqual(len(held),1)


    def test_michigan_blank_county_is_retained_not_inferred(self):
        html=b'<p>Displaying 1 - 1 of 1 items Page 1 of 1</p><table><tr><td>Departmente ID: 02806</td><td>Departmente Name: Cherry Capital Airport FD</td><td>County:</td></tr></table>'
        rows,receipt=michigan_page(html,1)
        self.assertEqual(receipt,(1,1,1,1))
        self.assertEqual(rows[0]["reportedCounty"],"")
        result,_=reconcile("MI",rows,[],[["usfa:MI:02806","USFA","Cherry Capital Airport FD","","","","26055"]],[],{},{},[])
        self.assertEqual(result[0]["disposition"],"held_missing_reported_county")
        self.assertIsNone(result[0]["providerKey"])

if __name__=="__main__":
    unittest.main()
