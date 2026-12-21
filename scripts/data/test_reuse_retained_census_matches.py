import unittest
from reuse_retained_census_matches import recover


class RetainedCensusRange(unittest.TestCase):
    def setUp(self):
        address = dict(street='407 W AVENUE', city='HIGHLAND', state='KS', zip='66035')
        self.pending = dict(key='prospect', status='no-match', state='KS', address=address,
                            sourceCounty='', source='NPPES', match=None, countyFips='')
        self.first = dict(self.pending, key='one', source='USFA', status='mapped',
                          countyFips='20043', sourceCounty='20043',
                          match=dict(method='census-address-range', latitude=39.86, longitude=-95.27,
                                     matchedAddress='407 WEST AVE, HIGHLAND, KS, 66035'))
        self.second = dict(self.first, key='two', source='NPPES')

    def test_exact_consensus_does_not_transfer_identity(self):
        rows = [self.first, self.second, self.pending]
        self.assertEqual(list(recover(rows)), [(self.pending, rows[:2])])
        self.assertIsNone(self.pending['match'])
        self.assertEqual(self.pending['key'], 'prospect')

    def test_conflicts_and_partial_addresses_are_held(self):
        for change in [dict(source='USFA'), dict(countyFips='20111'), dict(sourceCounty='20111'),
                       dict(match=dict(self.second['match'], latitude=39.87)),
                       dict(address=dict(self.second['address'],street='407 WEST AVE STE 2')),
                       dict(address=dict(self.second['address'],zip='66034'))]:
            self.assertFalse(list(recover([self.first, dict(self.second, **change), self.pending])))
        self.assertFalse(list(recover([self.first,self.second,dict(self.pending,sourceCounty='20111')])))
        self.assertFalse(list(recover([self.first,self.second,dict(self.pending,status='historical')])))
