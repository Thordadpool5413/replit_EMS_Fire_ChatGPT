import unittest
from validate_source_value_delivery import leaves,check_values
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
if __name__=='__main__':unittest.main()
