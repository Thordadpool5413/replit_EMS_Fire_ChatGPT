import unittest
from link_retained_ems_rosters import additional


class RetainedRosterLinks(unittest.TestCase):
    def test_unique_expansion_and_county_limits(self):
        row = ['01', 'Example Twp Vol Fire Dept', 'Example', 'Test']
        agency = dict(name='Example Township Volunteer Fire Department', city='Example',
                      county='18001', ref=dict(state='IN',source='registry',id='usfa:IN:11111'))
        def matches(rows, providers):
            data = dict(columns=['licenseId','name','city','county'], rows=rows, exactNativeLinks=[])
            return list(additional('IN', data, providers, {'18001':'Test County'}))
        self.assertEqual(matches([row],[agency])[0]['key'],'FDID:IN:11111')
        self.assertFalse(matches([row,['02',*row[1:]]],[agency]))
        self.assertFalse(matches([row],[agency,agency]))
        for field in [dict(countyConflict=True), dict(county='18003'), dict(city='Other'), dict(name='Example Fire Department')]:
            self.assertFalse(matches([row],[dict(agency,**field)]))
        self.assertFalse(matches([row[:3]+['Other']],[agency]))
