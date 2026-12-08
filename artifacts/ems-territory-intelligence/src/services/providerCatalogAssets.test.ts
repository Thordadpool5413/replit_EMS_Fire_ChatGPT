import assert from 'node:assert/strict';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { loadReconciliationSourceLedger, reconciliationSourceLedgerHref } from './providerCatalogAssets';
import { loadStationSourceRecords } from './stationHistory';

test('historical stations use the same compressed ledger as the source inspector', async t => {
  const records = [{ id: 'fixture-1', status: 'linked', stationObservation: { name: 'Historical station' } }];
  const ledger = { schemaVersion: 1, dataset: 'historical-stations', records };
  const gzip = new Uint8Array(gzipSync(JSON.stringify(ledger)));
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(gzip));

  assert.deepEqual(await loadStationSourceRecords(), records);
  assert.deepEqual(await loadReconciliationSourceLedger('historical-stations'), records);
  assert.equal(reconciliationSourceLedgerHref('historical-stations'), '/data/providers/reconciliation-source-historical-stations.json.gz');
  assert.ok(request.mock.calls.every(call => call.arguments[0] === reconciliationSourceLedgerHref('historical-stations')));

  await assert.rejects(loadReconciliationSourceLedger('funding-afg'), /Unexpected reconciliation source ledger/);
  request.mock.mockImplementation(async () => Response.json({ ...ledger, records: [{ id: 'fixture-1' }] }));
  await assert.rejects(loadStationSourceRecords(), /Incomplete historical station observations/);
});
