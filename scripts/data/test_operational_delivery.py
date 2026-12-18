import unittest
from validate_operational_delivery import native_projection, compare_native_projection

class NativeOperationalDeliveryTest(unittest.TestCase):
    def test_nfirs_zero_and_held_group_cannot_be_changed(self):
        group,rows=native_projection({
            'kind':'nfirs-incidents','state':'FL','nativeId':'12345','row':[4,0],
            'shard':'data/providers/nfirs-FL.json','referenceUrl':'https://example.org/nfirs'})
        self.assertEqual(group,'nfirs-native-metrics')
        self.assertEqual(rows[1]['nativeOperationalSource.rescueEmsReports'],0)
        compare_native_projection({group:rows},{group:rows})
        with self.assertRaises(AssertionError):
            compare_native_projection({}, {group:rows})
        with self.assertRaises(AssertionError):
            compare_native_projection({group:rows},{group:[rows[0],{**rows[1],'value':False}]})

    def test_neris_missing_timestamp_is_not_epoch_zero(self):
        group,rows=native_projection({
            'kind':'neris-incidents','state':'FL','nativeId':'FD12000001','row':[3,None,0],
            'provenance':{'shard':'registry/neris-incidents/FL.json.gz','sourceUrl':'https://example.org/source',
                'referenceUrl':'https://example.org/ref','retrievedAt':'2026-11-29T12:00:00Z',
                'sourceModifiedAt':'2026-11-28T12:00:00Z','sha256':'a'*64,'decodedSha256':'b'*64,'directorySha256':'c'*64}})
        self.assertEqual(group,'neris-native-metrics')
        row=rows[0]
        self.assertNotIn('nativeOperationalSource.firstCallEpochMs',row)
        self.assertFalse(row['nativeOperationalSource.firstCallReported'])
        self.assertTrue(row['nativeOperationalSource.lastCallReported'])
        self.assertEqual(row['nativeOperationalSource.lastCallEpochMs'],0)
        self.assertEqual(row['reportingPeriod'],'Public release retrieved 2026-11-29')

if __name__=='__main__': unittest.main()
