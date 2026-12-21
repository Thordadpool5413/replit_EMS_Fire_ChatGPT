import copy
import unittest
from verify_service_segmentation import verify_missouri_credentials, verify_texas_first_responder_registrations, verify_ohio_clinical_scope, verify_massachusetts_ambulance_scope, verify_kentucky_county_membership

class ServiceEditionTests(unittest.TestCase):
    def test_exact_national_and_state_edition(self):
        from verify_service_segmentation import verify_edition
        for state in ('all', 'FL'):
            summary = {'providers': 2}
            counties = {} if state == 'all' else {'12031': {'providers': 2}}
            review = {'total': {'matched': 1}, 'counties': {} if not counties else {'12031': {'matched': 1}}}
            edition = dict(schemaVersion=2, state=state, summary=summary, counties=counties, review=review)
            verify_edition(edition, state, summary, counties, review)
            for field in edition:
                incomplete = dict(edition)
                del incomplete[field]
                with self.assertRaises(AssertionError):
                    verify_edition(incomplete, state, summary, counties, review)
            for path in [('summary', 'providers'), ('review', 'total', 'matched')] + (
                [('review', 'counties', '12031', 'matched')] if counties else []
            ):
                wrong = copy.deepcopy(edition)
                target = wrong
                for key in path[:-1]:
                    target = target[key]
                target[path[-1]] += 1
                with self.assertRaises(AssertionError):
                    verify_edition(wrong, state, summary, counties, review)
            with self.assertRaises(AssertionError):
                verify_edition(dict(edition, unexpected=True), state, summary, counties, review)


class MissouriServiceDeliveryTests(unittest.TestCase):
    # Small fixture explicitly supplies no additional reviewed roster rows.
    def verify_fixture(self, p, s, a):
        return verify_missouri_credentials(p, s, a, {'observedOn':s['observedOn'],'records':[]}, {'observedOn':s['observedOn'],'sources':[]})

    def fixture(self):
        source={'observedOn':'2026-12-02','sources':[{'scope':'ground','identifierField':'service_license_number','url':'https://data.mo.gov/resource/e7p8-a69d.json','rows':[{'service_license_number':'1','service_classification':'Ground Ambulance','service_state':'MO'},{'service_license_number':'2','service_classification':'Ground Ambulance','service_state':'MO'}]}]}
        route='registry/usfa:MO:1'
        audit={'states':{'MO':[{'type':'credential','id':'ground:1','status':'mapped_exact_name_street_zip','candidates':[route]},{'type':'credential','id':'ground:2','status':'hold_no_exact_name_street_zip','candidates':[]}]}}
        obs={'transport':['Transport'],'original':'Ground Ambulance','source':'Missouri Bureau of EMS directory','url':source['sources'][0]['url'],'date':'2026-12-02','basis':'mo-credential-directory','credentialId':'1','credentialScope':'ground'}
        population=[{'ref':{'state':'MO','source':'registry','id':'usfa:MO:1'},'countyFips':'29001','serviceClassification':{'observations':[obs]}}]
        return population,source,audit

    def test_conservation_and_incremental_count(self):
        p,s,a=self.fixture()
        result=self.verify_fixture(p,s,a)
        self.assertEqual(result['sourceRows'],2)
        self.assertEqual(result['linkedRows'],1)
        self.assertEqual(result['heldRows'],1)
        self.assertEqual(result['newReportedTransportProfiles'],1)
        self.assertEqual(result['countiesWithCredentialProfiles'],1)
        p[0]['serviceClassification']['observations'].insert(0,{'basis':'neris-reported','transport':['Transport']})
        self.assertEqual(self.verify_fixture(p,s,a)['newReportedTransportProfiles'],0)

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
                self.verify_fixture(p,s,a)

    def test_reviewed_roster_crosswalk_checks_original_values(self):
        p,s,a=self.fixture()
        source=s['sources'][0];row=source['rows'][0]
        row.update(service_name='Sample EMS',service_street_1='1 Main St',service_city='Sample',service_postal_code='65000',service_county='Sample')
        npi='1609803097';route='registry/nppes:'+npi
        p[0]['ref']['id']='nppes:'+npi
        a['states']['MO'][0].update(status='mapped_reviewed_source_native_credential',candidates=[route])
        role_source='https://data.mo.gov/resource/e7p8-a69d.json?role'
        review={'observedOn':'2026-12-04','records':[{'rosterScope':'ground','credential':'1','sourceObservedOn':s['observedOn'],'role':'Medical Director','agency':'Sample EMS','sourceLocation':{'street':'1 Main St','city':'Sample','zip':'65000','county':'Sample','state':'MO'},'sourceUrl':role_source,'person':'Fixture role','registryKey':'NPI:'+npi,'nppes':{'npi':npi,'enumerationType':'organization','status':'A'}}]}
        direction={'observedOn':s['observedOn'],'sources':[{'scope':'ground','url':role_source,'rows':[dict(row,user_full_name='Fixture role',service_user_position='Medical Director')]}]}
        self.assertEqual(verify_missouri_credentials(p,s,a,review,direction)['reviewedClinicalRosterCredentialProfiles'],1)
        for fault in ('address','route','role','native-edition','link-source-date',
                      'review-before-source','invalid-review-date'):
            new_a,new_d,new_review=copy.deepcopy(a),copy.deepcopy(direction),copy.deepcopy(review)
            if fault=='address':new_d['sources'][0]['rows'][0]['service_street_1']='2 Main St'
            if fault=='route':new_a['states']['MO'][0]['candidates']=['registry/usfa:MO:1']
            if fault=='role':new_d['sources'][0]['rows'][0]['service_user_position']='Other'
            if fault=='native-edition':new_d['observedOn']='2026-12-03'
            if fault=='link-source-date':new_review['records'][0]['sourceObservedOn']='2026-12-03'
            if fault=='review-before-source':new_review['observedOn']='2026-12-01'
            if fault=='invalid-review-date':new_review['observedOn']='2026-12-32'
            with self.subTest(fault=fault),self.assertRaises(AssertionError):
                verify_missouri_credentials(p,s,new_a,new_review,new_d)

class KentuckyCountyMembershipTests(unittest.TestCase):
    def test_native_county_suffix_and_census_fips(self):
        county_lookup={'ADAIR':'21001','ALLEN':'21003'}
        profile={'countyName':'Adair County','countyFips':'21001','associatedCounties':[]}
        self.assertTrue(verify_kentucky_county_membership(profile,'Adair',county_lookup))
        self.assertTrue(verify_kentucky_county_membership(profile,' adair county ',county_lookup))
        self.assertFalse(verify_kentucky_county_membership(profile,'Allen',county_lookup))
        self.assertFalse(verify_kentucky_county_membership(profile,'',county_lookup))
        self.assertFalse(verify_kentucky_county_membership(profile,'Unknown County',county_lookup))
        self.assertFalse(verify_kentucky_county_membership({**profile,'countyFips':'21003'},'Adair',county_lookup))
        self.assertFalse(verify_kentucky_county_membership({**profile,'countyName':'Allen County'},'Adair',county_lookup))
        self.assertTrue(verify_kentucky_county_membership(
            {**profile,'countyName':'Allen County','countyFips':'21003','associatedCounties':[{'name':'Adair County','fips':'21001'}]},'Adair',county_lookup))

class MassachusettsAmbulanceScopeTests(unittest.TestCase):
    def fixture(self):
        url='https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts'
        name='Massachusetts Department of Public Health, Office of Emergency Medical Services'
        def row(id,expiry):
            return {'identifier':id,'stateCode':'MA','licenseStatus':'Current','serviceLevel':'BLS','issuedAt':'2025-01-01','expiresAt':expiry}
        roster={'stateCode':'MA','sourceName':name,'sourceUrl':url,'exportUrl':'https://healthprofessionlicensing-api.mass.gov/api-public/export/data/license/196','exportFile':'Ambulance_Service_License_Data_Export_fixture.csv','scope':'Current Ambulance Service License records with a Massachusetts-reported organization address.','sourceDate':'2026-11-28','publishedTotal':2,'records':[row('AMB-0001','2027-01-01'),row('AMB-0002','2026-01-01')]}
        route='registry/usfa:MA:1'
        ledger={'records':[{'id':'state-ems/STATE-EMS:MA:license:'+r['identifier'],'status':'linked','sourceState':'MA','routes':[{'state':'MA','route':route}]} for r in roster['records']]}
        obs={'basis':'ma-ambulance-license-scope','original':'BLS','clinical':['BLS'],'transport':['Transport'],'source':name,'url':url,'date':roster['sourceDate'],'credentialId':'AMB-0001','credentialStatus':'Current','issued':'2025-01-01','expires':'2027-01-01','scopeSourceUrl':'https://malegislature.gov/Laws/GeneralLaws/PartI/TitleXVI/Chapter111C/Section1'}
        population=[{'ref':{'state':'MA','source':'registry','id':'usfa:MA:1'},'countyFips':'25001','serviceClassification':{'observations':[obs]}}]
        return population,roster,ledger

    def test_scope_conservation(self):
        p,r,l=self.fixture();out=verify_massachusetts_ambulance_scope(p,r,l)
        self.assertEqual([out[k] for k in ('nativeLicenseRows','eligibleNativeRows','deliveredLicenseRows','termConflictsHeld','newTransportProfiles')],[2,1,1,1,1])
        for fault in ('wrong-scope','expired','wrong-provider','missing'):
            p,r,l=self.fixture();obs=p[0]['serviceClassification']['observations']
            if fault=='wrong-scope':obs[0]['transport']=['Nontransport']
            if fault=='expired':obs[0]['credentialId']='AMB-0002'
            if fault=='wrong-provider':p[0]['ref']['id']='usfa:MA:2'
            if fault=='missing':obs.clear()
            with self.subTest(fault=fault),self.assertRaises(AssertionError):
                verify_massachusetts_ambulance_scope(p,r,l)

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
