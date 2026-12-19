import unittest
import verify_documentary_lineage as lineage


class HistoricalReplay(unittest.TestCase):
    def test_only_unchanged_unresolved_bytes_can_match(self):
        proof = lineage.read(lineage.ROOT/'scripts/fixtures/documentary-replay-baseline.json')
        path, (_, size, digest, _) = next(iter(proof['files'].items()))
        row = dict(path=path, bytes=size, sha256=digest,
                   disposition='retained_bytes_observed_lineage_still_unresolved')
        rejected = [dict(row, path='other'), dict(row, bytes=0),
                    dict(row, sha256='changed'), dict(row, disposition='tiger')]
        self.assertEqual(lineage.reconcile_replay(rejected, proof), 0)
        self.assertEqual(lineage.reconcile_replay([row], dict(proof, verifierSha256='changed')), 0)
        self.assertEqual(lineage.reconcile_replay([row], proof), 1)
        self.assertFalse(row['functionalDeliveryCertified'])
        self.assertEqual(lineage.reconcile_replay([row], proof), 0)
