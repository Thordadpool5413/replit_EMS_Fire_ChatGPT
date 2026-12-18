import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import {
  incidentQuery, parseIncidentPage, validIncidentRow, NERIS_INCIDENT_LAYER, NERIS_INCIDENT_REFERENCE,
} from './nerisIncidentContract';
import { incidentMetrics, loadNerisIncidentMetrics } from './nerisIncidentSummaries';

const first = Date.UTC(2025, 11, 2);
const last = Date.UTC(2026, 8, 29);
const aggregate = {
  neris_id_dept: 'FD12001041', department_state: 'Florida', report_rows: 1081, first_call: first, last_call: last,
};
test('query requests only bounded department aggregates, never incident locations or records', () => {
  const q = incidentQuery('Florida', 1000);
  assert.equal(q.get('returnGeometry'), 'false');
  assert.equal(q.get('resultOffset'), '1000');
  assert.equal(q.get('resultRecordCount'), '1000');
  assert.equal(q.get('groupByFieldsForStatistics'), 'neris_id_dept,department_state');
  assert.equal(q.has('outFields'), false);
  assert.equal(q.get('where'), "department_state = 'Florida'");
  assert.throws(() => incidentQuery("Florida' OR 1=1"));
  assert.throws(() => incidentQuery('Florida', -1));
  assert.throws(() => incidentQuery('Florida', 0.5));
});
test('strict parsing retains source dates and the transfer-limit flag', () => {
  assert.deepEqual(parseIncidentPage({ features: [{ attributes: aggregate }], exceededTransferLimit: true }, 'Florida'),
    { rows: [aggregate], more: true });
  assert.deepEqual(parseIncidentPage({ features: [] }, 'Florida'), { rows: [], more: false });
});
test('an HTTP-200 ArcGIS error or non-progressing page is not an empty successful import', () => {
  for (const data of [{ error: { code: 400 }, features: [] }, {}, null,
    { features: [], exceededTransferLimit: true }, { features: [], exceededTransferLimit: 'false' }])
    assert.throws(() => parseIncidentPage(data, 'Florida'));
});
test('foreign states, missing identities, negative and unreported counts cannot become provider facts', () => {
  for (const update of [{ department_state: 'Ohio' }, { neris_id_dept: '' }, { neris_id_dept: 'ST12001041' },
    { report_rows: null }, { report_rows: 0 }, { report_rows: -1 }, { report_rows: 1.5 },
    { first_call: last, last_call: first }, { first_call: '2026-01-01' }])
    assert.throws(() => parseIncidentPage({ features: [{ attributes: { ...aggregate, ...update } }] }, 'Florida'));
});
test('metrics are source observations, not fabricated annual volume or clinical outcomes', () => {
  const [m] = incidentMetrics([1081, first, last], '2026-11-29T12:00:00.000Z');
  assert.equal(m.value, 1081);
  assert.equal(m.reportingPeriod, '2025-12-02 – 2026-09-29');
  assert.match(m.context!, /not unique incidents or complete annual call volume/);
  assert.match(m.context!, /not a clinical outcome/);
  assert.equal(m.source.url, NERIS_INCIDENT_REFERENCE);
  assert.equal(validIncidentRow([0, first, last]), false);
  assert.equal(validIncidentRow([5, null, null]), true);
  assert.match(incidentMetrics([5, null, null], '2026-11-29T12:00:00Z')[0].reportingPeriod!, /retrieved/);
});
test('loader uses same-state native IDs and verified shards, recovers after failure, and never combines department totals', async () => {
  const original = globalThis.fetch;
  const root = new URL('../../public/registry/', import.meta.url);
  const directory = JSON.parse(await readFile(new URL('neris-stations/index.json', root), 'utf8'));
  const descriptor = directory.chunks.find((c: { state: string }) => c.state === 'FL');
  const departments = JSON.parse(await readFile(new URL('neris-stations/' + descriptor.file, root), 'utf8'));
  const ids = departments.slice(0, 2).map((d: { id: string }) => d.id) as string[];
  const json = JSON.stringify({ [ids[0]]: [1081, first, last], [ids[1]]: [83, null, 0], FD99000001: [9999, first, last] });
  const packed = gzipSync(json);
  const sha = (v: string | Uint8Array) => createHash('sha256').update(v).digest('hex');
  const file = 'FL-' + sha(packed).slice(0, 12) + '.json.gz';
  const manifest = {
    schemaVersion: 1, sourceUrl: NERIS_INCIDENT_LAYER, referenceUrl: NERIS_INCIDENT_REFERENCE,
    retrievedAt: '2026-11-29T12:00:00Z', sourceModifiedAt: '2026-11-28T12:00:00Z',
    states: { FL: { file, sha256: sha(packed), decodedSha256: sha(json), directorySha256: descriptor.sha256,
      departments: 3, linkedDepartments: 2, reportRows: 11163 } },
  };
  let fail = true;
  const calls: string[] = [];
  globalThis.fetch = async (input) => {
    const path = String(input);
    calls.push(path);
    if (path.endsWith('neris-incidents/index.json')) return Response.json(manifest);
    if (path.endsWith(file)) return new Response(fail ? 'corrupt' : json);
    if (path.includes('registry/neris-stations/')) {
      const name = path.split('/').pop()!;
      return new Response(await readFile(new URL('neris-stations/' + name, root)));
    }
    throw Error('Unexpected request ' + path);
  };
  try {
    assert.deepEqual(await loadNerisIncidentMetrics('FL', ['NPI:1234567890']), []);
    assert.equal(calls.length, 0, 'unmatched providers must not trigger broad source searches');
    await assert.rejects(loadNerisIncidentMetrics('FL', ['NERIS:' + ids[0]]), /checksum/);
    fail = false;
    const metrics = await loadNerisIncidentMetrics('FL', ids.map((id) => 'NERIS:' + id));
    assert.equal(metrics.length, 2);
    assert.deepEqual(metrics.map((m) => m.value), [1081, 83]);
    assert.match(metrics[0].context!, new RegExp(ids[0]));
    assert.deepEqual(metrics[0].nativeOperationalSource, {
      kind: 'neris-incidents', nativeKey: 'NERIS:' + ids[0], jurisdiction: 'FL',
      reportRows: 1081, firstCallReported: true, lastCallReported: true,
      firstCallEpochMs: first, lastCallEpochMs: last,
      sourceModifiedAt: manifest.sourceModifiedAt, retrievedAt: manifest.retrievedAt,
      sourceUrl: NERIS_INCIDENT_LAYER, shard: file, sha256: sha(packed),
      decodedSha256: sha(json), directorySha256: descriptor.sha256,
    });
    assert.equal(metrics[1].nativeOperationalSource?.nativeKey, 'NERIS:' + ids[1]);
    const partial=metrics[1].nativeOperationalSource;
    assert.ok(partial?.kind==='neris-incidents');
    assert.equal(partial.firstCallReported, false);
    assert.equal(partial.firstCallEpochMs, undefined);
    assert.equal(partial.lastCallReported, true);
    assert.equal(partial.lastCallEpochMs, 0);
    assert.deepEqual(await loadNerisIncidentMetrics('FL', ['NERIS:FD99000001']), []);
    assert.deepEqual(await loadNerisIncidentMetrics('AK', ['NERIS:' + ids[0]]), []);
    await assert.rejects(loadNerisIncidentMetrics('../FL', []), /state/);
  } finally {
    globalThis.fetch = original;
  }
});
