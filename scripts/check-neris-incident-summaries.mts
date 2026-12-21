/** Offline public-snapshot integrity check. No database or external network access. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import {
  NERIS_INCIDENT_LAYER, NERIS_INCIDENT_REFERENCE, validIncidentRow, type NerisIncidentIndex, type NerisIncidentRow,
} from '../artifacts/ems-territory-intelligence/src/services/nerisIncidentContract';
const root = fileURLToPath(new URL('../artifacts/ems-territory-intelligence/public/registry/', import.meta.url));
const index = JSON.parse(await readFile(resolve(root, 'neris-incidents/index.json'), 'utf8')) as NerisIncidentIndex;
const directory = JSON.parse(await readFile(resolve(root, 'neris-stations/index.json'), 'utf8')) as {
  chunks: { state: string; file: string; sha256: string }[];
};
assert.equal(index.schemaVersion, 1);
assert.equal(index.sourceUrl, NERIS_INCIDENT_LAYER);
assert.equal(index.referenceUrl, NERIS_INCIDENT_REFERENCE);
assert.ok(Number.isFinite(Date.parse(index.retrievedAt)));
assert.ok(Number.isFinite(Date.parse(index.sourceModifiedAt)));
assert.deepEqual(Object.keys(index.states).sort(), directory.chunks.map((c) => c.state).sort());
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex');
let linked = 0, unmatched = 0, reportRows = 0;
for (const chunk of directory.chunks) {
  const shard = index.states[chunk.state];
  assert.match(shard.file, new RegExp('^' + chunk.state + '-[a-f0-9]{12}\\.json\\.gz$'));
  const catalog = await readFile(resolve(root, 'neris-stations', chunk.file));
  assert.equal(hash(catalog), shard.directorySha256);
  assert.equal(shard.directorySha256, chunk.sha256);
  const known = new Set((JSON.parse(catalog.toString()) as { id: string }[]).map((d) => d.id));
  const compressed = await readFile(resolve(root, 'neris-incidents', shard.file));
  assert.equal(hash(compressed), shard.sha256);
  const decoded = gunzipSync(compressed);
  assert.equal(hash(decoded), shard.decodedSha256);
  const data = JSON.parse(decoded.toString()) as Record<string, NerisIncidentRow>;
  const entries = Object.entries(data);
  assert.equal(entries.length, shard.departments);
  for (const [id, row] of entries) {
    assert.match(id, /^FD\d{8}$/);
    assert.ok(validIncidentRow(row));
  }
  const matched = entries.filter(([id]) => known.has(id)).length;
  assert.equal(matched, shard.linkedDepartments);
  assert.equal(entries.reduce((sum, [, row]) => sum + row[0], 0), shard.reportRows);
  linked += matched;
  unmatched += entries.length - matched;
  reportRows += shard.reportRows;
}
console.log(JSON.stringify({ jurisdictions: directory.chunks.length, linkedDepartments: linked,
  unmatchedDepartments: unmatched, sourceReportRows: reportRows, integrity: 'passed' }));
