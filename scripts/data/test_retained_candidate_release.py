import unittest
from review_retained_candidate_release import reconcile, existing_location_review
import json

def row(state='FL', mapped=False, x=1):
    return {'state':state,'status':'mapped' if mapped else 'no-match',
            'countyFips':'12009' if mapped else '', 'sourceCounty':'',
            'match':{'latitude':1,'longitude':x} if mapped else None}

class RetainedCandidateReleaseTest(unittest.TestCase):
    def test_overlap_conflict_and_net_coverage(self):
        before={'a':row(),'b':row(mapped=True),'c':row(),'d':row(mapped=True),'e':row()}
        after={'a':row(mapped=True),'b':row(mapped=True,x=2),'c':row(),'d':row(),'e':row()}
        r=reconcile(before,after,{'first':['a','b','c'],'second':['a','c','e']},{'c'},{'e'})
        self.assertEqual(r['positiveCandidateObservations'],6)
        self.assertEqual(r['distinctPositiveCandidateIdentities'],4)
        self.assertEqual(r['repeatedPositiveCandidateObservations'],2)
        self.assertEqual(r['identitiesInMultipleProfiles'],2)
        self.assertEqual(r['newUsableIdentities'],1)
        self.assertEqual(r['lostUsableIdentities'],1)
        self.assertEqual(r['changedExistingUsableLocations'],1)
        self.assertEqual(r['netUsableChange'],0)
        self.assertEqual(r['positiveCandidateDispositions']['held_qualified_source_conflict'],1)
        self.assertEqual(r['positiveCandidateDispositions']['held_stale_phone_parent'],1)
        self.assertEqual(len(r['byState']),51)
        self.assertEqual(sum(r['positiveCandidateDispositions'].values()),4)
    def test_unknown_and_duplicate_candidates_fail_closed(self):
        before={'a':row()}
        for keys in (['a','a'],['unknown']):
            with self.assertRaises(ValueError):
                reconcile(before,before,{'first':keys},set(),set())
    def test_non_candidate_gain_visible(self):
        r=reconcile({'a':row()},{'a':row(mapped=True)},{},set(),set())
        self.assertEqual(r['newUsableOutsidePositiveCandidateUnion'],1)

    def test_existing_location_decisions_use_only_closed_aggregate_labels(self):
        before={'private-id-a':row(mapped=True),'private-id-b':row(mapped=True),'private-id-c':row(mapped=True),'private-id-d':row(mapped=True)}
        after={'private-id-a':row(),'private-id-b':row(mapped=True,x=2),'private-id-c':row(),'private-id-d':row(mapped=True)}
        backend={'legacyNerisAudit':[
            {'key':'private-id-a','accepted':False,'reason':'legacy-point-disagrees-with-native-address'},
            {'key':'private-id-b','accepted':False,'reason':'private-reason-sentinel'},
        ],'qualifiedSourceConflicts':[{'key':'private-id-a'}],'stalePhoneDonorsWithheld':[],'selected':[{'key':'private-id-b'}]}
        r=existing_location_review(before,after,backend)
        self.assertEqual(r['lost']['count'],2)
        self.assertEqual(r['changed']['count'],1)
        self.assertEqual(r['lost']['byDecision']['legacy_withdrawn_and_source_conflict'],1)
        self.assertEqual(r['lost']['byDecision']['other_requires_investigation'],1)
        self.assertEqual(r['changed']['byDecision']['legacy_withdrawn_replacement_selected'],1)
        self.assertEqual(r['changed']['byLegacyReason']['other_retained_reason'],1)
        self.assertNotIn('private-id-',json.dumps(r))
        self.assertNotIn('private-reason-sentinel',json.dumps(r))


class SelectiveMapTest(unittest.TestCase):
    def setUp(self):
        from review_retained_candidate_release import selective_additions
        self.compare = selective_additions
        self.old = {}
        self.new = {}
        self.backend = {'legacyNerisAudit': [], 'selected': [],
                        'qualifiedSourceConflicts': [], 'stalePhoneDonorsWithheld': []}
        for key in ('new', 'old', 'moved', 'lost', 'county', 'conflict', 'inferred', 'held'):
            item = dict(row(mapped=True), key=key, name='Private example', sourceDate=None,
                        source='USFA', address={'street':'Private example'})
            item['match']['method']='nad-address-point'
            self.old[key] = item if key in ('old','moved','lost') else {**item,**row()}
            self.new[key] = item
            if key in ('new','inferred','held'):
                self.backend['selected'].append({'key':key,'method':'nad-address-point','nativeWitnessCount':1})
        self.new['moved'] = dict(self.new['moved'], match={'longitude':2,'latitude':1})
        self.new['lost'] = {**self.new['lost'], **row()}
        self.new['county'] = dict(self.new['county'],sourceCounty='12999')
        self.new['conflict'] = {**self.new['conflict'], **row()}
        self.new['inferred']['primaryAddressEvidence'] = {'association':'inferred'}
        self.backend['qualifiedSourceConflicts'] = [{'key':'conflict'}]
        self.backend['legacyNerisAudit'] = [{'key':'lost','accepted':False}]

    def check(self):
        return self.compare(self.old, self.new, self.backend, set(self.new), {'held'})

    def test_keep_existing_where_replay_loses_or_moves_points(self):
        additions, excluded, residual = self.check()
        self.assertEqual(set(additions), {'new'})
        compared = {**self.old, **additions}
        self.assertTrue(all(compared[k] == self.old[k] for k in self.old if k != 'new'))
        self.assertEqual(excluded, {'inferredOrUnclassified':1})
        self.assertEqual(residual, {'sourceCounty':1,'licenseCounty':1,'qualifiedConflict':1,
                                    'withdrawnLegacyPoint':1})
        self.assertNotIn('Private example',json.dumps([excluded,residual]))

    def test_mismatched_source_or_empty_witness_fails_closed(self):
        self.new['new']['name'] = 'Changed'
        with self.assertRaises(ValueError):
            self.check()
        self.new['new']['name'] = 'Private example'
        self.backend['selected'][0]['nativeWitnessCount'] = 0
        with self.assertRaises(ValueError):
            self.check()

    def test_no_release_of_existing_holds_or_address_overrides(self):
        self.old['new']['status']='review'
        self.assertFalse(self.check()[0])
        self.old['new']['status']='no-match'
        self.new['new']['address']={'street':'Changed'}
        self.assertFalse(self.check()[0])
        self.new['new']['primaryAddressEvidence']={'association':'source-native',
                                                     'originalAddress':self.old['new']['address']}
        self.assertEqual(set(self.check()[0]),{'new'})
        self.backend['stalePhoneDonorsWithheld']=[{'key':'new'}]
        self.assertFalse(self.check()[0])

    def test_license_county_holds_are_separate_from_registry_holds(self):
        from review_retained_candidate_release import license_holds
        records=[{'identifier':'1','headquartersState':'FL','county':'Example','name':'Test'}]
        counties=[{'NAME':'Example County','GEOID':'12009'}]
        key='STATE-EMS:FL:license:1'
        item=dict(row(mapped=True),source='State EMS',name='Test')
        self.assertEqual(license_holds({key:item},records,counties),set())
        item['countyFips']='12011'
        self.assertEqual(license_holds({key:item},records,counties),{key})
        with self.assertRaises(ValueError):
            license_holds({key:item},records*2,counties)
        with self.assertRaises(ValueError):
            license_holds({key:item},records,[])


class LocationStabilityTest(unittest.TestCase):
    def test_same_coordinate_does_not_override_a_changed_or_inferred_binding(self):
        from review_retained_candidate_release import supported_overlap
        keys={'safe','address','inferred','withdrawn','moved','lost','licensed','missing','unknown'}
        old={k:dict(row(mapped=True),address={'street':'1 Example Rd'}) for k in keys}
        new={k:dict(v) for k,v in old.items()}
        new['address']['address']={'street':'1 Example Rd NW'}
        new['inferred']['primaryAddressEvidence']={'association':'inferred'}
        new['unknown']['primaryAddressEvidence']={'association':'source-native','method':'unknown'}
        new['missing']['address']=None
        new['moved']=row(mapped=True,x=2)
        new['lost']=row()
        backend={'legacyNerisAudit':[{'key':'withdrawn','accepted':False}]}
        stable, extra = supported_overlap(old,new,keys,{'licensed'},backend)
        self.assertEqual(stable,{'safe'})
        self.assertEqual(extra,{'withdrawn','inferred','address','missing','unknown'})

    def test_matching_direct_component_proof_remains_supported(self):
        from review_retained_candidate_release import supported_overlap
        old={'a':dict(row(mapped=True),address={'street':'1 Example Rd'})}
        proof={'method':'nppes-primary-address-components','association':'source-native'}
        new={'a':dict(old['a'],primaryAddressEvidence=proof)}
        self.assertEqual(supported_overlap(old,new,{'a'},set(),{'legacyNerisAudit':[]}),({'a'},set()))
