import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { gzipSync, gunzipSync } from 'node:zlib';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { ProviderCapabilities } from '../components/profile/ProviderCapabilities';
import { parseDepartmentFacts, safeDepartmentWebsite, NERIS_DEPARTMENT_LAYER, NERIS_DEPARTMENT_REFERENCE } from './nerisDepartmentFactsContract';
import { departmentFactsForDisplay, loadNerisDepartmentFacts } from './nerisDepartmentFacts';
import { reconcileProviderEvidence } from './reconcileProviderEvidence';
import { countDepartment } from './departmentCoverage';
import type { ProviderEvidence } from '../data/providerProfileEvidence';

const fixture = {
  neris_id: 'FD12009171', state: 'FL', station_count: 63, unit_count: 156,
  firefighters_career_ft: 490, firefighters_career_pt: null, civilians_career_pt: 0,
  ems_services: 'ALS TRANSPORT, BLS TRANSPORT', fire_services: null,
  website: 'https://www.brevardfire.com/', export_date: Date.UTC(2026, 10, 29),
};
const retrieved = '2026-11-29T22:00:00Z';
test('retains source counts, explicit zero and capabilities without converting missing fields to zero', () => {
  const { id, row } = parseDepartmentFacts(fixture, 'FL');
  assert.equal(row.counts.unit_count, 156);
  assert.equal(row.counts.civilians_career_pt, 0);
  assert.equal(Object.hasOwn(row.counts, 'firefighters_career_pt'), false);
  const displayed = departmentFactsForDisplay(id, row, retrieved);
  assert.equal(displayed.metrics.length, 4);
  assert.equal(displayed.metrics.find((m) => m.label === 'Full-time firefighters')?.value, 490);
  assert.match(displayed.metrics.find((m) => /registered units/.test(m.label))!.context!, /not an AED or monitor inventory/);
  assert.equal(displayed.capabilities[0].value, 'ALS TRANSPORT, BLS TRANSPORT');
  assert.equal(displayed.capabilities[1].url, fixture.website);
  assert.equal(displayed.metrics.some((m) => /survival|aed|denial/i.test(m.label)), false);
});
test('rejects a different state, station identity, bad counts and unsupported dates', () => {
  for (const patch of [{ state: 'GA' }, { neris_id: 'ST12009171' }, { unit_count: -1 },
    { unit_count: '5' }, { unit_count: 1.2 }, { export_date: '2026-11-29' }])
    assert.throws(() => parseDepartmentFacts({ ...fixture, ...patch }, 'FL'));
  const empty = parseDepartmentFacts({ neris_id: fixture.neris_id, state: 'FL', export_date: null }, 'FL').row;
  assert.deepEqual(departmentFactsForDisplay(fixture.neris_id, empty, retrieved), { metrics: [], capabilities: [] });
});
test('institutional website links cannot execute code or carry URL credentials', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,hello', 'https://user:pass@example.org', 'ftp://example.org', '\nhttps://example.org'])
    assert.equal(safeDepartmentWebsite(url), undefined);
  assert.equal(safeDepartmentWebsite('http://example.org'), 'http://example.org/');
});
test('all confirmed observations survive evidence merging and appear in the shared profile renderer', () => {
  const projected = departmentFactsForDisplay(fixture.neris_id, parseDepartmentFacts(fixture, 'FL').row, retrieved);
  const base: ProviderEvidence = { registryKey: 'FDID:FL:19182', registryName: 'Brevard County Fire Rescue' };
  const evidence = reconcileProviderEvidence([
    { ...base, operations: projected.metrics, serviceCapabilities: projected.capabilities },
    { ...base, serviceCapabilities: projected.capabilities },
  ])!;
  assert.equal(evidence.serviceCapabilities?.length, 2);
  const coverage = countDepartment(undefined, evidence, false);
  assert.equal(coverage.departmentFacts, 1);
  assert.equal(coverage.capabilities, 1);
  assert.equal(coverage.aed, 0);
  const html = renderToStaticMarkup(createElement(ProviderCapabilities, { evidence }));
  assert.match(html, /ALS TRANSPORT, BLS TRANSPORT/);
  assert.match(html, /www\.brevardfire\.com/);
  assert.match(html, /FD12009171/);
  assert.equal(reconcileProviderEvidence([base, { ...base, registryKey: 'FDID:GA:OTHER' }]), undefined);
});
test('loader enforces native same-state department membership and supports retries and gzip decoding', async () => {
  const original = globalThis.fetch;
  const root = new URL('../../public/registry/', import.meta.url);
  const directory = JSON.parse(await readFile(new URL('neris-stations/index.json', root), 'utf8'));
  const chunk = directory.chunks.find((c: { state: string }) => c.state === 'FL');
  const catalog = JSON.parse(await readFile(new URL('neris-stations/' + chunk.file, root), 'utf8'));
  const id = catalog[0].id as string;
  const row = parseDepartmentFacts({ ...fixture, neris_id: id }, 'FL').row;
  const json = JSON.stringify({ [id]: row, FD99000001: row });
  const packed = gzipSync(json);
  const hash = (v: string | Uint8Array) => createHash('sha256').update(v).digest('hex');
  const file = 'FL-' + hash(packed).slice(0, 12) + '.json.gz';
  const index = {
    schemaVersion: 1, sourceUrl: NERIS_DEPARTMENT_LAYER, referenceUrl: NERIS_DEPARTMENT_REFERENCE,
    retrievedAt: retrieved, sourceModifiedAt: retrieved,
    states: { FL: { file, sha256: hash(packed), decodedSha256: hash(json), directorySha256: chunk.sha256, sourceRows: 2 } },
  };
  let corrupt = true, requests = 0;
  globalThis.fetch = async (input) => {
    requests++;
    const path = String(input);
    if (path.endsWith('neris-department-facts/index.json')) return Response.json(index);
    if (path.endsWith(file)) return new Response(corrupt ? new Uint8Array([1, 2]) : packed);
    if (path.includes('/neris-stations/')) return new Response(await readFile(new URL('neris-stations/' + path.split('/').pop(), root)));
    throw Error('Unexpected fetch ' + path);
  };
  try {
    assert.deepEqual(await loadNerisDepartmentFacts('FL', ['NPI:1234567890']), { metrics: [], capabilities: [] });
    assert.equal(requests, 0);
    await assert.rejects(loadNerisDepartmentFacts('FL', ['NERIS:' + id]), /checksum/);
    corrupt = false;
    const result = await loadNerisDepartmentFacts('FL', ['NERIS:' + id, 'NERIS:' + id]);
    assert.equal(result.metrics.length, 4);
    assert.equal(result.capabilities.length, 2);
    assert.equal(result.native?.length, 1);
    const native = result.native![0];
    assert.equal(native.nativeKey, 'NERIS:' + id);
    assert.equal(native.jurisdiction, 'FL');
    assert.deepEqual(native.counts, row.counts);
    assert.deepEqual(native.capabilities, row.capabilities);
    assert.equal(native.counts.civilians_career_pt, 0);
    assert.equal(Object.hasOwn(native.counts, 'firefighters_career_pt'), false);
    assert.equal(native.exportDate, row.exportDate);
    assert.equal(native.exportDateReported, true);
    assert.equal(native.sourceModifiedAt, retrieved);
    assert.equal(native.sha256, hash(packed));
    assert.equal(native.directorySha256, chunk.sha256);
    assert.deepEqual(await loadNerisDepartmentFacts('FL', ['NERIS:FD99000001']), { metrics: [], capabilities: [] });
    assert.deepEqual(await loadNerisDepartmentFacts('AK', ['NERIS:' + id]), { metrics: [], capabilities: [] });
  } finally { globalThis.fetch = original; }
});

test('shipped department facts reconcile to all 51 catalogs and their reported field coverage', async () => {
  const root = new URL('../../public/registry/', import.meta.url);
  const index = JSON.parse(await readFile(new URL('neris-department-facts/index.json', root), 'utf8'));
  const directory = JSON.parse(await readFile(new URL('neris-stations/index.json', root), 'utf8'));
  const hash = (v: Uint8Array) => createHash('sha256').update(v).digest('hex');
  assert.equal(Object.keys(index.states).length, 51);
  assert.deepEqual(Object.keys(index.states).sort(), directory.chunks.map((c: { state: string }) => c.state).sort());
  for (const chunk of directory.chunks) {
    const descriptor = index.states[chunk.state];
    assert.match(descriptor.file, new RegExp('^' + chunk.state + '-[a-f0-9]{12}\\.json\\.gz$'));
    const catalogBytes = await readFile(new URL('neris-stations/' + chunk.file, root));
    assert.equal(hash(catalogBytes), descriptor.directorySha256);
    assert.equal(descriptor.directorySha256, chunk.sha256);
    const known = new Set(JSON.parse(catalogBytes.toString()).map((d: { id: string }) => d.id));
    const packed = await readFile(new URL('neris-department-facts/' + descriptor.file, root));
    assert.equal(hash(packed), descriptor.sha256);
    const unpacked = gunzipSync(packed);
    assert.equal(hash(unpacked), descriptor.decodedSha256);
    const rows = Object.entries(JSON.parse(unpacked.toString())) as [string, ReturnType<typeof parseDepartmentFacts>['row']][];
    assert.equal(rows.length, descriptor.sourceRows);
    const linked = rows.filter(([id]) => known.has(id));
    assert.equal(linked.length, descriptor.matchedRows);
    assert.equal(linked.filter(([, row]) => Object.keys(row.counts).length).length, descriptor.withCounts);
    assert.equal(linked.filter(([, row]) => Object.keys(row.capabilities).length).length, descriptor.withCapabilities);
    assert.equal(linked.filter(([, row]) => row.website).length, descriptor.withWebsite);
    for (const [id, row] of rows) departmentFactsForDisplay(id, row, index.retrievedAt);
  }
});
