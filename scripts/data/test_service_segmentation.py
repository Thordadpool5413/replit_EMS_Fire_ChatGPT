import copy
import unittest
from verify_service_segmentation import verify_missouri_credentials, verify_texas_first_responder_registrations, verify_ohio_clinical_scope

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

class TexasFirstResponderDeliveryTests(unittest.TestCase):
    def fixture(self):
        url='https://www.dshs.texas.gov/sites/default/files/CP-EMSTraumaSystems/compliance/docs/emsfirstresponderroster.xlsx'
        scope='https://www.dshs.texas.gov/sites/default/files/legislative/2021-Reports/EMS-Complaints-and-Investigations-Report-FY2021.pdf#page=18'
        def row(n, **overrides):
            return dict({'sourceKey':'TX-DSHS:registration:'+n,'identifier':n,'rosterKind':'first-responder','licenseType':'First Responder Organization','licenseRankAsReported':'First Responder','status':'Current','secondaryStatus':'','licenseDateConflict':False,'issuedOn':'2025-12-01','expiresOn':'2027-12-01'},**overrides)
        native=[row('100001'),row('100002',issuedOn=None),row('100003')]
        roster={'jurisdiction':'TX','retrievedAt':'2026-12-02','sources':{'first-responder':{'sourceUrl':url,'count':3}},'records':native}
        route='registry/usfa:TX:1'
        ledger={'records':[{'id':'TX/'+route+'/'+r['sourceKey'],'sourceState':'TX','status':'linked','routes':[{'state':'TX','route':route}]} for r in native[:2]]}
        obs={'transport':['Nontransport'],'original':'First Responder Organization','source':'Texas DSHS source roster','url':url,'date':'2026-12-02','basis':'tx-first-responder-registration','credentialId':'100001','credentialScope':'first-responder','credentialStatus':'Current','issued':'2025-12-01','expires':'2027-12-01','scopeSourceUrl':scope}
        population=[{'ref':{'state':'TX','source':'registry','id':'usfa:TX:1'},'countyFips':'48001','serviceClassification':{'observations':[obs]}}]
        return population,roster,ledger

    def test_independent_conservation(self):
        p,r,l=self.fixture()
        found=verify_texas_first_responder_registrations(p,r,l)
        self.assertEqual([found[k] for k in ('nativeFirstResponderRows','acceptedIdentityRows','deliveredRegistrationRows','acceptedRowsWithIncompleteOrConflictingTerm','unassociatedNativeRows','profiles','newReportedTransportProfiles','associatedCounties')],[3,2,1,1,1,1,1,1])
        p[0]['serviceClassification']['observations'].append({'basis':'neris-reported','clinical':['ALS'],'transport':['Transport']})
        self.assertEqual(verify_texas_first_responder_registrations(p,r,l)['newReportedTransportProfiles'],0)

    def test_held_rows_or_conflicting_scope_cannot_leak(self):
        for fault in ('held','incomplete','clinical','wrong-state','missing','duplicate','expiry'):
            p,r,l=self.fixture()
            obs=p[0]['serviceClassification']['observations']
            if fault=='held':obs[0]['credentialId']='100003'
            if fault=='incomplete':obs[0]['credentialId']='100002'
            if fault=='clinical':obs[0]['clinical']=['ALS']
            if fault=='wrong-state':p[0]['ref']['state']='LA'
            if fault=='missing':obs.clear()
            if fault=='duplicate':obs.append(copy.deepcopy(obs[0]))
            if fault=='expiry':obs[0]['expires']='2028-12-01'
            with self.subTest(fault=fault),self.assertRaises(AssertionError):
                verify_texas_first_responder_registrations(p,r,l)

class OhioClinicalScopeTests(unittest.TestCase):
    def fixture(self):
        url='https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list'
        roster={'stateCode':'OH','sourceName':'Ohio Department of Public Safety Division of EMS','sourceUrl':url,'sourceDate':'2026-12-01','records':[{'identifier':'01-123','serviceLevel':'Paramedic'},{'identifier':'02-456','serviceLevel':'EMT'},{'identifier':'03-789','serviceLevel':'AEMT'}]}
        route='registry/usfa:OH:1'
        ledger={'records':[{'id':'state-ems/STATE-EMS:OH:agency-code:'+r['identifier'],'status':'linked' if n==0 else 'held','sourceState':'OH','routes':[{'state':'OH','route':route}] if n==0 else []} for n,r in enumerate(roster['records'])]}
        obs={'basis':'oh-roster-clinical-scope','original':'Paramedic','clinical':['Paramedic','ALS'],'source':roster['sourceName'],'url':url,'date':roster['sourceDate'],'credentialId':'01-123','scopeSourceUrl':'https://codes.ohio.gov/ohio-revised-code/section-4766.01'}
        population=[{'ref':{'state':'OH','source':'registry','id':'usfa:OH:1'},'countyFips':'39001','serviceClassification':{'observations':[obs]}}]
        return population,roster,ledger

    def test_conservation(self):
        p,r,l=self.fixture()
        result=verify_ohio_clinical_scope(p,r,l)
        self.assertEqual([result[k] for k in ('nativeAgencyRows','acceptedAgencyRows','eligibleNativeRows','deliveredAgencyRows','newAlsProfiles','newBlsProfiles','associatedCounties')],[3,1,2,1,1,0,1])
        p[0]['serviceClassification']['observations'].append({'basis':'neris-reported','clinical':['ALS']})
        self.assertEqual(verify_ohio_clinical_scope(p,r,l)['newAlsProfiles'],0)

    def test_bad_delivery_rejected(self):
        for fault in ('transport','wrong-level','wrong-provider','held','missing','duplicate'):
            p,r,l=self.fixture()
            obs=p[0]['serviceClassification']['observations']
            if fault=='transport':obs[0]['transport']=['Transport']
            if fault=='wrong-level':obs[0]['clinical']=['Paramedic','BLS']
            if fault=='wrong-provider':p[0]['ref']['id']='usfa:OH:2'
            if fault=='held':obs[0]['credentialId']='02-456'
            if fault=='missing':obs.clear()
            if fault=='duplicate':obs.append(copy.deepcopy(obs[0]))
            with self.subTest(fault=fault),self.assertRaises(AssertionError):
                verify_ohio_clinical_scope(p,r,l)

class VendorArithmeticTests(unittest.TestCase):
    def test_independent_denominators_and_conflict_controls(self):
        from verify_service_segmentation import vendor_expected,check_vendor_scope,valid_day
        def provider(id,county):
            return {'ref':{'state':'FL','source':'registry','id':id},'countyFips':county}
        def row(manufacturer=None,brand=None,day='2026-12-01',status='In service reported'):
            return {'category':'monitor','manufacturer':manufacturer,'brand':brand,'status':status,'source':{'date':day}}
        a,b,c=provider('a','12009'),provider('b','12009'),provider('c','12095')
        a['associatedCounties']=[{'fips':'12095'}]
        snapshot={'population':[a,b,c],'providers':[
            dict(a,evidenceKey='FL/registry/a',equipment=[row('ZOLL'),row('Physio-Control'),row('ZOLL Medical Corporation')]),
            dict(b,evidenceKey='FL/registry/b',equipment=[row('Philips','ZOLL'),row('Unknown','Philips')]),
            dict(c,evidenceKey='FL/registry/c',equipment=[row('ZOLL',day='2027-01-01'),row('ZOLL',day='2026-02-30'),row('Philips',status='Purchase approved')])
        ]}
        expected=vendor_expected(snapshot,'2026-12-12',{'12009':'FL','12095':'FL','12127':'FL'})
        m=expected['national']['monitor']
        self.assertEqual((m['denominator'],m['datedInServiceProfiles'],m['recognizedMakerProfiles'],m['unrecognizedMakerOnlyProfiles'],m['withoutDatedInServiceProfiles'],m['mixedMakerProfiles']),(3,2,1,1,1,1))
        self.assertEqual(dict(m['vendors']),{'ZOLL':1,'Stryker / Physio-Control':1})
        self.assertEqual(expected['counties']['FL/12095']['monitor']['denominator'],2)
        self.assertEqual(expected['counties']['FL/12127']['monitor']['denominator'],0)
        actual=copy.deepcopy(expected['national'])
        for counts in actual.values():
            counts['vendors']=[{'name':name,'profiles':n,'percent':n/counts['denominator']*100,'percentOfRecognizedMakerProfiles':n/counts['recognizedMakerProfiles']*100} for name,n in counts['vendors'].items()]
        check_vendor_scope(expected['national'],actual)
        actual['monitor']['vendors'][0]['percentOfRecognizedMakerProfiles']=33.333
        with self.assertRaises(AssertionError):check_vendor_scope(expected['national'],actual)
        self.assertFalse(valid_day('2026-02-30'))
        with self.assertRaises(AssertionError):vendor_expected(snapshot,'2026-12-12',{'12009':'GA','12095':'FL'})

if __name__=='__main__': unittest.main()
