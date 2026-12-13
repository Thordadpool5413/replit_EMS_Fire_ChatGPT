import assert from 'node:assert/strict';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { loadReconciliationSourceLedger, reconciliationSourceLedgerHref } from './providerCatalogAssets';
import { loadStationSourceRecords, filterStationSourceRecords } from './stationHistory';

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


test('state ledger fetch is scoped, exact and never falls back to national data',async t=>{
 const records=[{id:'source-only',sourceScopeStates:['FL'],routes:[]},{id:'route-only',routes:[{state:'FL',route:'registry/example'}]}];
 const data={schemaVersion:1,dataset:'funding-other',state:'FL',records};
 const request=t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array(gzipSync(JSON.stringify(data)))));
 assert.deepEqual(await loadReconciliationSourceLedger('funding-other',undefined,'FL'),records);
 assert.equal(request.mock.calls[0].arguments[0],'/data/providers/reconciliation-scope-FL-funding-other.json.gz');
 await assert.rejects(loadReconciliationSourceLedger('funding-other',undefined,'GA'),/Unexpected reconciliation source ledger/);
 await assert.rejects(loadReconciliationSourceLedger('funding-other'),/Unexpected reconciliation source ledger/);
 request.mock.mockImplementation(async()=>new Response('unavailable',{status:500}));
 const count=request.mock.calls.length;
 await assert.rejects(loadReconciliationSourceLedger('funding-other',undefined,'FL'),/unavailable/);
 assert.equal(request.mock.calls.length,count+1);
 assert.throws(()=>reconciliationSourceLedgerHref('funding-other','../FL'),/Invalid reconciliation state/);
});

test('historical station regional load uses the exact state shard and does not convert route geography to source geography',async t=>{
 const records=[{id:'FL/1',sourceState:'FL',sourceCounty:'12009',status:'identity_unresolved',stationObservation:{name:'Original local site'}},
 {id:'GA/2',sourceState:'GA',sourceCounty:'13121',status:'linked',stationObservation:{name:'Out-of-state source with a verified FL route'}}];
 const data={schemaVersion:1,dataset:'historical-stations',state:'FL',records};
 const request=t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array(gzipSync(JSON.stringify(data)))));
 const result=await loadStationSourceRecords('FL',new AbortController().signal);
 assert.deepEqual(result,records);
 assert.equal(request.mock.calls[0].arguments[0],'/data/providers/reconciliation-scope-FL-historical-stations.json.gz');
 assert.deepEqual(filterStationSourceRecords(result,'FL','12009').map(row=>row.id),['FL/1']);
 assert.equal(filterStationSourceRecords(result,'FL','13121').length,0);
 await assert.rejects(loadStationSourceRecords('GA'),/Unexpected reconciliation source ledger/);
 request.mock.mockImplementation(async()=>new Response('unavailable',{status:500}));
 const prior=request.mock.calls.length;
 await assert.rejects(loadStationSourceRecords('FL'),/unavailable/);
 assert.equal(request.mock.calls.length,prior+1);
});
