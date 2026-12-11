import copy
import unittest
from verify_service_segmentation import verify_missouri_credentials

class MissouriServiceDeliveryTests(unittest.TestCase):
    def fixture(self):
        source={'observedOn':'2026-12-02','sources':[{'scope':'ground','identifierField':'service_license_number','url':'https://data.mo.gov/resource/e7p8-a69d.json','rows':[{'service_license_number':'1','service_classification':'Ground Ambulance','service_state':'MO'},{'service_license_number':'2','service_classification':'Ground Ambulance','service_state':'MO'}]}]}
        route='registry/usfa:MO:1'
        audit={'states':{'MO':[{'type':'credential','id':'ground:1','status':'mapped_exact_name_street_zip','candidates':[route]},{'type':'credential','id':'ground:2','status':'hold_no_exact_name_street_zip','candidates':[]}]}}
        obs={'transport':['Transport'],'original':'Ground Ambulance','source':'Missouri Bureau of EMS directory','url':source['sources'][0]['url'],'date':'2026-12-02','basis':'mo-credential-directory','credentialId':'1','credentialScope':'ground'}
        population=[{'ref':{'state':'MO','source':'registry','id':'usfa:MO:1'},'countyFips':'29001','serviceClassification':{'observations':[obs]}}]
        return population,source,audit

    def test_conservation_and_incremental_count(self):
        p,s,a=self.fixture()
        result=verify_missouri_credentials(p,s,a)
        self.assertEqual(result['sourceRows'],2)
        self.assertEqual(result['linkedRows'],1)
        self.assertEqual(result['heldRows'],1)
        self.assertEqual(result['newReportedTransportProfiles'],1)
        self.assertEqual(result['countiesWithCredentialProfiles'],1)
        p[0]['serviceClassification']['observations'].insert(0,{'basis':'neris-reported','transport':['Transport']})
        self.assertEqual(verify_missouri_credentials(p,s,a)['newReportedTransportProfiles'],0)

    def test_wrong_route_lost_or_invented_values_fail(self):
        for kind in ('wrong-state','missing','wrong-clinical','held','duplicate'):
            p,s,a=self.fixture()
            obs=p[0]['serviceClassification']['observations']
            if kind=='wrong-state': p[0]['ref']['state']='FL'
            if kind=='missing': obs.clear()
            if kind=='wrong-clinical': obs[0]['clinical']=['ALS']
            if kind=='held': obs[0]['credentialId']='2'
            if kind=='duplicate': obs.append(copy.deepcopy(obs[0]))
            with self.subTest(kind=kind),self.assertRaises(AssertionError):
                verify_missouri_credentials(p,s,a)

if __name__=='__main__': unittest.main()
