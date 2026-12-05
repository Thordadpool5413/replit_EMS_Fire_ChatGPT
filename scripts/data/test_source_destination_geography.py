import json
import tempfile
import unittest
from pathlib import Path
from report_source_destination_exceptions import RetainedGeographyEvidence

class GeographyEvidence(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name)
        self.e=RetainedGeographyEvidence(self.root,{'TX','NM','OH','VA','AK','FL','GA'}, {'48001':'TX','48003':'TX','13001':'GA','12001':'FL'})
    def tearDown(self):self.temp.cleanup()
    def put(self,path,value):
        p=self.root/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(value))
    def row(self,state,route,id=None):
        return {'id':id or state+'/'+route,'status':'geography_unresolved','sourceState':state,'routes':[{'state':state,'route':route}]}
    def assess(self,row,dataset='provider-geography'):
        r=self.e.assess(dataset,row);self.assertFalse(r['countyAssignmentChanged']);return r
    def test_conflict_is_not_promoted(self):
        self.put('locations/TX.json',[{'key':'FDID:TX:1','state':'TX','status':'mapped','sourceCounty':'48001','countyFips':'48003'}]);r=self.assess(self.row('TX','registry/usfa:TX:1'));self.assertEqual(r['classification'],'conflicting_county_evidence');self.assertEqual((r['registryCounty'],r['locatedCounty']),('48001','48003'))
    def test_cross_state_license_does_not_become_texas_location(self):
        key='TX-DSHS:license:123456';self.put('state-ems-review/TX-review.json',{'records':[{'sourceKey':key,'state':'NM','mailingCounty':'OUT OF STATE/UNKNOWN'}]});r=self.assess(self.row('TX','regional-ems/'+key));self.assertEqual(r['classification'],'out_of_jurisdiction_mailing');self.assertEqual(r['mailingState'],'NM')
    def test_practice_original_geography_not_headquarters(self):
        key='NPI:1234567890:secondary:fixture';a={'state':'GA','city':'Example','street':'100 Main St'};self.put('nppes-secondary/12.json',[{'sourceKey':key,'parentNpi':'1234567890','address':a}]);self.put('nppes-secondary-geocode/12.json',[{'sourceKey':key,'parentNpi':'1234567890','address':a,'geocodeStatus':'no-unique-match','censusCountyAsReported':None}]);row=self.row('FL','registry/nppes:1234567890',key);row['sourceState']='GA';row['counties']=['12001'];r=self.assess(row,'nppes-practices');self.assertEqual(r['classification'],'practice_no_supported_county');self.assertEqual(r['sourceAddressState'],'GA');self.assertNotIn('candidateCounty',r)
    def test_exact_source_county_candidate_remains_held(self):
        self.put('locations/TX.json',[{'key':'NPI:1234567890','state':'TX','status':'mapped','sourceCounty':'48001','countyFips':'48001'}]);r=self.assess(self.row('TX','registry/nppes:1234567890'));self.assertEqual(r['classification'],'registry_county_candidate')
    def test_unavailable_source_is_explicit(self):
        self.assertEqual(self.assess(self.row('TX','registry/nppes:1234567890'))['classification'],'registry_location_missing')
    def test_duplicate_source_key_fails_closed(self):
        record={'key':'NPI:1234567890','state':'TX','status':'mapped','sourceCounty':'48001','countyFips':'48001'};self.put('locations/TX.json',[record,record]);self.assertRaises(AssertionError,self.e.assess,'provider-geography',self.row('TX','registry/nppes:1234567890'))
    def test_ohio_city_not_county(self):
        self.put('state-ems/OH.json',{'records':[{'identifier':'25-E190','city':'Example'}]});self.assertEqual(self.assess(self.row('OH','state-ems/25-E190'))['classification'],'city_only_roster')
    def test_outside_reported_jurisdiction(self):
        self.put('neris-stations/VA.json',[{'id':'FD1','address':['Foreign address']}]);self.put('neris-station-map/VA.json',[{'parentId':'FD1','countyBasis':'outside-reported-state-boundaries','parentNameConflict':False}]);self.assertEqual(self.assess(self.row('VA','neris/FD1'))['classification'],'outside_reported_jurisdiction')
    def test_unrelated_record_unchanged(self):
        self.assertIsNone(self.e.assess('funding-afg',self.row('TX','registry/nppes:1234567890')))
if __name__=='__main__':unittest.main()
