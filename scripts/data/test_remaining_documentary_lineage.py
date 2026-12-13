import unittest
from verify_remaining_documentary_lineage import all_worklist_paths,reconcile_candidates

class DocumentaryLineageTest(unittest.TestCase):
    def test_fixed_scope(self):
        self.assertEqual(len(all_worklist_paths()),111)
    def test_candidate_disposition_and_exact_values(self):
        row={'key':'NPI:123','state':'FL','countyFips':'12009','address':{'street':'10 Main St'},
             'match':{'method':'native','latitude':28.1,'longitude':-80.6}}
        current={row['key']:{**row,'status':'mapped'}}
        self.assertEqual(reconcile_candidates([row],current)[0]['publicationDisposition'],'exact_candidate_values_in_current_snapshot')
        changed={row['key']:{**current[row['key']],'countyFips':'12011'}}
        result=reconcile_candidates([row],changed)[0]
        self.assertEqual(result['publicationDisposition'],'different_current_evidence_requires_selection_review')
        self.assertEqual(result['differentFields'],['countyFips'])
        self.assertFalse(result['functionalDeliveryCertified'])
        self.assertEqual(reconcile_candidates([row],{})[0]['publicationDisposition'],'identity_not_in_current_snapshot_requires_review')
        self.assertEqual(reconcile_candidates([row],{row['key']:{**row,'status':'no-match'}})[0]['publicationDisposition'],'candidate_not_currently_mapped_requires_release_decision')
        with self.assertRaises(ValueError):
            reconcile_candidates([row,row],current)
