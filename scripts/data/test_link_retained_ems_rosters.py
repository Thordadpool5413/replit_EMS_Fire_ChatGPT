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

    def test_expansion_preserves_legal_name_and_city(self):
        data=dict(columns=['licenseId','name','city'], rows=[['01','Example EMS Inc','Test']],exactNativeLinks=[])
        org=dict(name='Example Emergency Medical Services Inc',city='Test',ref=dict(state='MT',source='registry',id='nppes:1154478618'))
        self.assertEqual(len(list(additional('MT',data,[org],{}))),1)
        self.assertFalse(list(additional('MT',data,[dict(org,name='Example Emergency Medical Services')],{})))
        self.assertFalse(list(additional('MT',data,[dict(org,city='Elsewhere')],{})))

    def test_only_municipal_prefix_repeating_locality_and_no_unit_loss(self):
        from link_retained_ems_rosters import pair
        self.assertEqual(pair('City of Example Fire Dept', 'Example'), pair('Example FD', 'Example'))
        self.assertNotEqual(pair('Town of Example Fire Dept', 'Other'), pair('Example FD', 'Other'))
        self.assertNotEqual(pair('Example Engine Co 2','Example'),pair('Example Engine Company 1','Example'))
