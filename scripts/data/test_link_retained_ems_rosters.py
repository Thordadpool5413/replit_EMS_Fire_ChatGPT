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

    def test_dba_excludes_competing_identities_and_preserves_unit_and_county(self):
        from link_retained_ems_rosters import operating_names
        provider=dict(name='Legal Inc',city='Example',county='23001',ref=dict(state='ME',source='registry',id='nppes:1982672119'))
        names={'NPI:1982672119':[('Example Ambulance',11),('Example Ambulance',12)]}
        data=dict(columns=['licenseId','name','city','county'],rows=[['0215','Example Ambulance','Example','Test']],exactNativeLinks=[])
        def links(ps):
            return list(operating_names('ME',data,ps,{'23001':'Test County'},names))
        self.assertEqual(links([provider])[0]['otherNameRow'],11)
        for change in [dict(city='Elsewhere'),dict(county='23002'),dict(countyConflict=True),dict(name='Example Ambulance')]:
            self.assertFalse(links([dict(provider,**change)]))
        names['NPI:1275835563']=[('Example Ambulance',21)]
        self.assertFalse(links([provider,dict(provider,ref=dict(provider['ref'],id='nppes:1275835563'))]))
        data['rows'].append(['0002','Example Ambulance','Example','Test'])
        self.assertFalse(links([provider]))

class CompanySpelling(unittest.TestCase):
    def test_company_numbers_and_protected_mappings(self):
        from link_retained_ems_rosters import company_pair
        self.assertEqual(company_pair('Essex Fire Engine Company Number 1','Saint Cloud'),
                         company_pair('Essex Fire Engine Co. #1','St. Cloud'))
        self.assertNotEqual(company_pair('Lisbon Fire Dept. Inc.', 'Lisbon'),
                            company_pair('The Lisbon Fire Department','Lisbon'))
        agency = dict(name='West Fire Company No. 2',city='West',ref=dict(state='CT',source='registry',id='usfa:CT:12345'))
        data = dict(columns=['licenseId','name','city'],rows=[['01','West Fire Co. #2','West']],exactNativeLinks=[])
        def find(*ps):
            return list(additional('CT', data, ps, {}, company=True))
        self.assertEqual(find(agency)[0]['key'],'FDID:CT:12345')
        for other in [dict(name='West Fire Company Number 1'),dict(city='East'),dict(countyConflict=True)]:
            self.assertFalse(find(dict(agency,**other)))
        self.assertFalse(find(agency,dict(agency,name='West Fire Company Number 2')))
        competitor = dict(name='Other Organization',city='West',ref=dict(state='CT',source='registry',id='nppes:1982672119'))
        self.assertFalse(list(additional('CT',data,[agency,competitor],{},company=True,
                                         aliases={'NPI:1982672119':[('West Fire Co. Number 2',17)]})))
        data['exactNativeLinks']=[dict(key='FDID:CT:12345',licenseId='02')]
        self.assertFalse(find(agency))

class DirectoryAliases(unittest.TestCase):
    def test_directory_requires_unique_corroborated_alias(self):
        from link_retained_ems_rosters import directory_names
        p=dict(name='West FD',city='West',county='23001',aliases=['West Fire & Rescue'],ref=dict(state='ME',source='registry',id='usfa:ME:12345'))
        d=dict(columns=['id','name','city','county'],rows=[['1','West Fire Rescue','West','Test']],exactNativeLinks=[])
        def match(*providers):
            return list(directory_names('ME',d,providers,{'23001':'Test County'},{}))
        self.assertEqual(match(p)[0]['directoryAlias'],'West Fire & Rescue')
        for change in [dict(county='23005'),dict(countyConflict=True),dict(city='East'),dict(aliases=[])]:
            self.assertFalse(match(dict(p,**change)))
        self.assertFalse(match(p,dict(p,ref=dict(p['ref'],id='nppes:1000000001'))))
        d['exactNativeLinks']=[dict(key='FDID:ME:12345',licenseId='0')]
        self.assertFalse(match(p))
        d['exactNativeLinks']=[]
        d['rows'].append(['2','West Fire and Rescue','West','Test'])
        self.assertFalse(match(p))
