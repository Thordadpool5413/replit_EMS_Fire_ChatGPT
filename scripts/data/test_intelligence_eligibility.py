import importlib.util
import unittest
from datetime import date
from pathlib import Path
spec=importlib.util.spec_from_file_location('eligibility',Path(__file__).resolve().parents[1]/'report-intelligence-coverage.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
class EligibilityTest(unittest.TestCase):
    def sample(self,kind='fire',values=(),billing=(),roles=0,transport=(),src=None,quality=()):
        row={'ref':{'state':'TX','source':'registry','id':'usfa:TX:00101'},'kind':kind,'county':'','otherPlaces':[]}
        record={'key':'FDID:TX:00101','level':None,'taxonomies':None,'issued':None,'expires':None,'credentialStatus':None,'dateConflict':False}
        fact={'sources':[record]+list(src or []),'medicalCapabilities':[{'value':x} for x in values],
            'namedMedicalRoles':roles,'resolvedMedicalRoles':0,'structuredClinicalMeasures':list(quality),
            'billingNpis':list(billing),'medicareTransportNpis':list(transport),'namedLeadership':False,
            'sourcedCurrentDeviceRows':0,'datedInventoryObservationRows':0}
        presence=set()
        if roles:presence.add('medicalOversight')
        if quality:presence.add('providerClinicalObservation')
        return mod.classify(row,fact,presence,date(2026,12,2))
    def test_unknown_is_not_negative(self):
        self.assertEqual(self.sample()[0]['medical'],'unknown')
        self.assertEqual(self.sample('ems')[0]['medical'],'provisional')
        self.assertEqual(self.sample(values=['NO MEDICAL'])[0]['medical'],'sourceReportedOutside')
    def test_fire_classification_does_not_erase_source_ems(self):
        self.assertEqual(self.sample(values=['BLS NO TRANSPORT'])[0]['medical'],'documented')
        self.assertEqual(self.sample(values=['ALS TRANSPORT'])[0]['transport'],'documented')
        self.assertEqual(self.sample(values=['NO MEDICAL, ALS NO TRANSPORT'])[0]['medical'],'conflict')
        self.assertEqual(self.sample(values=['NO MEDICAL'],roles=1)[0]['medical'],'conflict')
        self.assertEqual(self.sample('combined',values=['NO MEDICAL'])[0]['medical'],'conflict')
        self.assertEqual(self.sample(values=['UNKNOWN'])[0]['medical'],'unknown')
    def test_npi_not_payer_enrollment_or_transport(self):
        scope,flags,*_=self.sample(billing=['1234567890'])
        self.assertEqual(scope['billing'],'documented')
        self.assertNotEqual(scope['medical'],'documented')
        self.assertFalse(flags['positiveTransport'])
    def test_credential_term_not_current_operation(self):
        s={'key':'TX-DSHS:registration:000001','level':None,'taxonomies':None,'issued':'2025-01-01','expires':'2027-01-01','credentialStatus':'Current','dateConflict':False}
        scope,flags,*_=self.sample(src=[s])
        self.assertEqual(scope['medical'],'documented');self.assertTrue(flags['currentCredentialTerm'])
        self.assertNotEqual(scope['transport'],'documented')
        s['dateConflict']=True
        self.assertFalse(self.sample(src=[s])[1]['currentCredentialTerm'])
    def test_outcome_denominator_and_zero_numerator(self):
        q={'kind':'outcome','numerator':0,'denominator':10,'reportingPeriod':'2025','cohort':'treated patients','sourceUrl':'https://example.test'}
        self.assertTrue(self.sample(quality=[q])[1]['clinicalCohortDenominator'])
        q['denominator']=None
        self.assertFalse(self.sample(quality=[q])[1]['clinicalCohortDenominator'])
    def test_threshold_keeps_unknown_and_conflict(self):
        from collections import Counter
        c=mod.metric_counts(Counter(documented=10,unknown=8,provisional=1,conflict=1,sourceReportedOutside=2,**{'present:documented':9}))
        self.assertEqual(c['potential'],20);self.assertEqual(c['target95Presence'],19);self.assertEqual(c['gapTo95Presence'],10)
if __name__=='__main__':unittest.main()
