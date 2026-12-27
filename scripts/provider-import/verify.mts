import assert from 'node:assert/strict';
import { readFile, writeFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDevelopment, digest, type Review } from './contract.mjs';
import type { Agency } from '../../artifacts/ems-territory-intelligence/src/types';

// Anonymous, development-only GET verification. Never writes to the API/database.
const [directory, preview] = process.argv.slice(2);
assertDevelopment(process.env, 'development', preview);
const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)));
const output = await realpath(path.resolve(root, directory));
assert.ok(output.startsWith(path.join(root, 'generated-artifacts') + path.sep));
const review = JSON.parse(await readFile(path.join(output, 'review.json'), 'utf8')) as Review;
const bytes = await readFile(path.join(output, 'profiles.json'), 'utf8');
assert.equal(digest(bytes), review.payloadHash);
const expected = new Map((JSON.parse(bytes) as Agency[]).map(p => [p.id, p]));
const states = [...new Set([...expected.values()].map(p => p.stateCode))].sort();
const byState: Record<string, number> = {}, seen = new Set<string>();
let requests = 0, totalBytes = 0, cursor: string | null = null, pages = 0;
async function get(route: string) {
  const response = await fetch(new URL(route, preview), {
    credentials: 'omit', redirect: 'error', headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(60_000),
  });
  if (response.headers.get('x-atlas-directory') === 'restricted') throw Error('An anonymous request cannot verify saved records. Use the authorized workspace verification.');
  requests++;
  assert.equal(response.status, 200, `Public GET failed: ${route}`);
  assert.ok(response.headers.get('content-type')?.startsWith('application/json'));
  const text = await response.text();
  totalBytes += Buffer.byteLength(text);
  assert.ok(text.length < 10_000_000 && totalBytes < 500_000_000, 'Verification response budget exceeded.');
  return JSON.parse(text);
}
do {
  const query = new URLSearchParams({ limit: '500', ...(cursor ? { after: cursor } : {}) });
  const data = await get('/api/agencies?' + query);
  assert.ok(Array.isArray(data.records) && data.records.length <= 500);
  for (const row of data.records) {
    const p = expected.get(row.id);
    // Count only the reviewed import; do not retain unrelated saved records.
    if (!p) continue;
    assert.ok(!seen.has(row.id), 'Repeated saved identity across pages.');
    seen.add(row.id);
    assert.equal(row.revision, 1, 'Imported identity was unexpectedly modified.');
    assert.equal(row.agency.id, p.id);
    assert.equal(row.agency.stateCode, p.stateCode);
    assert.equal(row.agency.countyFips, p.countyFips);
    assert.equal(row.agency.registryIdentity?.identifier, p.registryIdentity?.identifier);
    assert.equal(row.agency.registryIdentity?.sourceName, p.registryIdentity?.sourceName);
    assert.ok(row.agency.publicRegistryLinks?.keys?.length, 'Native evidence link is missing.');
    for (const field of ['fieldNotes', 'followUpTasks', 'sourceFacts', 'sourceRecordAssociations', '_factReviews', '_administrativeImport'])
      assert.ok(!(field in row.agency), 'Private field reached anonymous directory: ' + field);
    byState[p.stateCode] = (byState[p.stateCode] ?? 0) + 1;
  }
  assert.ok(data.nextCursor === null || typeof data.nextCursor === 'string' && data.nextCursor !== cursor);
  cursor = data.nextCursor;
  assert.ok(++pages <= 300);
} while (cursor);
assert.equal(seen.size, expected.size, 'Some imported profiles are missing from the public API.');
for (const state of states) {
  const data = await get('/api/agencies?' + new URLSearchParams({ stateCode: state, limit: '1' }));
  assert.ok(data.records.length === 1 && data.records[0].agency.stateCode === state);
  const p = [...expected.values()].find(p => p.stateCode === state)!;
  const detail = await get('/api/agencies/' + encodeURIComponent(p.id));
  assert.equal(detail.agency.id, p.id);
  assert.equal(detail.agency.countyFips, p.countyFips);
  assert.ok(detail.agency.publicRegistryLinks?.keys?.length);
}
const summary = {
  environment: 'development', databaseWrites: 0, authenticated: false,
  expectedProfiles: expected.size, publiclyVisibleProfiles: seen.size, states: states.length,
  counties: new Set([...expected.values()].map(p => p.countyFips)).size, pages, requests,
  byState, geographyMatches: true, nativeEvidenceLinksPresent: true, privateFieldsRedacted: true,
  verifiedAt: new Date().toISOString(),
};
await writeFile(path.join(output, 'public-api-verification.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary));
