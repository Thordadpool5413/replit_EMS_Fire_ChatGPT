import unittest
from validate_source_value_delivery import leaves,check_values,check_medicaid_projection
class OriginalValues(unittest.TestCase):
    def setUp(self):
        self.source={'family':[{'count':0,'approved':False,'amount':'0','nested':[{'value':4},{'value':6}],'withheld':'not public'}]}
        self.allowed={'family':{'count','approved','amount','nested[].value'}}
        self.receipt=[{'groupId':'family','fields':[f for f in leaves(self.source['family'][0]) if f['field'] in self.allowed['family']], 'sourceRecordId':'src:'+'a'*64,'associationId':'assoc:'+'b'*64,'observationId':'obs:'+'c'*64,'revisionId':'rev:'+'d'*64}]
    def check(self):return check_values(self.source,self.receipt,self.allowed)
    def test_preserve_types_and_positions(self):self.assertEqual(self.check(),{'rows':1,'values':5})
    def test_changed_number(self):
        self.receipt[0]['fields'][0]['value']=1
        with self.assertRaises(AssertionError):self.check()
    def test_false_not_zero(self):
        self.receipt[0]['fields'][1]['value']=0
        with self.assertRaises(AssertionError):self.check()
    def test_missing_row(self):
        self.receipt=[]
        with self.assertRaises(AssertionError):self.check()
    def test_extra_duplicate(self):
        self.receipt.append(self.receipt[0])
        with self.assertRaises(AssertionError):self.check()
    def test_wrong_array_position(self):
        self.receipt[0]['fields'][3]['path']='nested[2].value'
        with self.assertRaises(AssertionError):self.check()
    def test_unknown_field(self):
        self.receipt[0]['fields'].append({'field':'withheld','path':'withheld','value':'not public'})
        with self.assertRaises(AssertionError):self.check()
class PracticeScope(unittest.TestCase):
    def test_operating_and_billing_scope_checked_independently(self):
        group='secondary-practice-details'
        allowed={group:{'relationship','parentSourceDate'}}
        for relationship,scope in [('linked_operating_identity','geography'),('linked_billing_identity','billing-organization')]:
            source={group:[{'relationship':relationship,'parentSourceDate':'2026-11-09 monthly release'}]}
            receipt={'groupId':group,'fields':list(leaves(source[group][0])),'scope':scope,'sourceRecordId':'src:'+'a'*64,'associationId':'assoc:'+'b'*64,'observationId':'obs:'+'c'*64,'revisionId':'rev:'+'d'*64}
            self.assertEqual(check_values(source,[receipt],allowed),{'rows':1,'values':2})
            receipt['scope']='provider'
            with self.assertRaisesRegex(AssertionError,'Incorrect secondary practice relationship scope'):
                check_values(source,[receipt],allowed)
class FemaProjection(unittest.TestCase):
    def test_native_values_and_scope(self):
        from validate_source_value_delivery import expected_afg_projection,check_afg_projection
        row={'id':'FL/0/a','label':'Example Fire Company','fundingObservation':{'awardNumber':'award-1','fiscalYear':2025,'awardAmount':0,'sourceUrl':'https://example.gov/a'}}
        value=expected_afg_projection(row)
        actual={'funding':[dict(value)],'retained-awards':[dict(value)]}
        self.assertEqual(check_afg_projection([value],actual),1)
        actual['funding'][0]['amount']=False
        with self.assertRaises(AssertionError):check_afg_projection([value],actual)
        actual['funding'][0]['amount']=0
        actual['retained-awards'][0]['documentId']='wrong'
        with self.assertRaises(AssertionError):check_afg_projection([value],actual)
        with self.assertRaises(AssertionError):check_afg_projection([],actual)
        row['fundingObservation']['awardAmount']=None
        self.assertNotIn('amount',expected_afg_projection(row))

class MedicaidProjection(unittest.TestCase):
    def test_exact_native_values_and_scope(self):
        row={'npi':'1234567890','year':'2024','claimLines':0,'paidCents':-125,'sourceUrl':'https://opendata.hhs.gov/datasets/medicaid-provider-spending','scope':'billing-organization'}
        self.assertEqual(check_medicaid_projection([row],[dict(row)]),1)
        for altered in (dict(row,paidCents=-1),dict(row,claimLines=False),dict(row,scope='provider'),dict(row,sourceUrl='https://example.org/other')):
            with self.assertRaises(AssertionError):
                check_medicaid_projection([row],[altered])
        for actual in ([],[row,row]):
            with self.assertRaises(AssertionError):
                check_medicaid_projection([row],actual)

if __name__=='__main__':unittest.main()
