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
