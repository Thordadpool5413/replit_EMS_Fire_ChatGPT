import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { prepareProviderImport, type ProviderImportProposal, type CountyIdentityMap } from '../artifacts/ems-territory-intelligence/src/services/providerImportDryRun';
import { loadPublicProviderProfile } from '../artifacts/ems-territory-intelligence/src/services/publicProviderProfile';
import type { DirectoryProvider } from '../artifacts/ems-territory-intelligence/src/services/providerCatalog';
import type { Agency } from '../artifacts/ems-territory-intelligence/src/types';

// Deliberately no --apply, database client, credentials or write-capable HTTP path.
const options: Record<string, string> = {};
for (let n = 2; n < process.argv.length; n += 2) {
  const flag = process.argv[n], value = process.argv[n + 1];
  if (!['--preview-origin', '--out'].includes(flag) || !value || value.startsWith('--') || options[flag]) {
    throw Error('Only --preview-origin <https://…replit.dev> and optional --out <generated-artifacts/subdirectory> are supported. No apply mode exists.');
  }
  options[flag] = value;
}
if (!options['--preview-origin']) throw Error('An explicit development --preview-origin is required.');
const origin = new URL(options['--preview-origin']);
assert.equal(origin.protocol, 'https:');
assert.ok(origin.hostname.endsWith('.replit.dev'), 'Only an explicit Replit development preview is allowed.');
assert.ok(!origin.username && !origin.password && !origin.port && !origin.search && !origin.hash && origin.pathname === '/');
const workspace = fileURLToPath(new URL('../', import.meta.url));
const app = path.join(workspace, 'artifacts/ems-territory-intelligence');
const output = path.resolve(workspace, options['--out'] ?? 'generated-artifacts/provider-import');
assert.ok(output.startsWith(path.join(workspace, 'generated-artifacts') + path.sep), 'Reports must stay under generated-artifacts/.');
const nativeFetch = globalThis.fetch;
const sha = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex');
async function existingSnapshot() {
  const rows: Agency[] = [], cursors = new Set<string>();
  let totalBytes = 0;
  let cursor: string | undefined;
  for (let page = 0; page < 1000; page++) {
    const url = new URL('/api/agencies', origin);
    url.searchParams.set('limit', '500');
    if (cursor) url.searchParams.set('after', cursor);
    const response = await nativeFetch(url, {
      method: 'GET', credentials: 'omit', redirect: 'error',
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000),
    });
    if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json')) throw Error('Saved-provider snapshot did not return successful JSON.');
    if (response.headers.get('x-atlas-directory') === 'restricted') throw Error('An anonymous request cannot verify saved records. Use the authorized workspace verification.');
    assert.ok(response.body, 'Snapshot response body is missing.');
    const reader = response.body.getReader(), chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.length; totalBytes += part.value.length;
      if (bytes > 10_000_000 || totalBytes > 256_000_000) {
        await reader.cancel();
        throw Error('Snapshot exceeded its bounded response budget; no proposal was produced.');
      }
      chunks.push(part.value);
    }
    const text = Buffer.concat(chunks).toString('utf8');
    const data = JSON.parse(text);
    assert.ok(Array.isArray(data.records) && data.records.length <= 500);
    for (const record of data.records) {
      assert.ok(record?.agency?.id === record.id && typeof record.id === 'string' && /^[A-Z]{2}$/.test(record.agency.stateCode));
      const a = record.agency;
      // Retain only collision-detection metadata, never persist the API records.
      rows.push({ id: a.id, stateCode: a.stateCode, name: a.name, city: a.city,
        registryIdentity: a.registryIdentity, publicRegistryLinks: a.publicRegistryLinks } as Agency);
    }
    assert.ok(data.nextCursor === null || typeof data.nextCursor === 'string' && data.nextCursor.length <= 300);
    if (data.nextCursor === null) {
      assert.equal(new Set(rows.map(r => r.id)).size, rows.length, 'Repeated saved record across pages.');
      return { rows, digest: sha(JSON.stringify(rows)) };
    }
    assert.ok(data.nextCursor && !cursors.has(data.nextCursor), 'Repeated or empty pagination cursor.');
    cursor = data.nextCursor; cursors.add(cursor);
  }
  throw Error('Saved-provider snapshot exceeded its page budget.');
}
const before = await existingSnapshot();
const sourceAssets = new Map<string, string>();
// Public source readers may read only shipped workspace assets, never the network.
globalThis.fetch = async input => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'https://snapshot.invalid');
  assert.equal(url.origin, 'https://snapshot.invalid', 'Source loader attempted external network access.');
  for (const root of [path.join(app, 'public'), path.join(app, 'dist/public')]) {
    const file = path.resolve(root, '.' + url.pathname);
    assert.ok(file.startsWith(root + path.sep));
    try {
      const bytes = await readFile(file), digest = sha(bytes);
      if (sourceAssets.has(file)) assert.equal(sourceAssets.get(file), digest, 'Source asset changed during planning.');
      sourceAssets.set(file, digest);
      return new Response(bytes);
    }
    catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
  }
  return new Response(null, { status: 404 });
};
const countyRows = JSON.parse(await readFile(path.join(workspace, 'scripts/fixtures/census-2026-county-identities.json'), 'utf8')).counties;
const counties: CountyIdentityMap = Object.fromEntries(countyRows.map((c: { GEOID: string; USPS: string; NAME: string }) => [c.GEOID, { state: c.USPS, name: c.NAME }]));
const states = [...new Set(countyRows.map((c: { USPS: string }) => c.USPS))].sort() as string[];
assert.equal(states.length, 51);
const catalogs = new Map<string, Buffer>();
const observations = [];
for (const state of states) {
  const bytes = await readFile(path.join(app, 'dist/public/data/providers', state + '.json'));
  catalogs.set(state, bytes);
  const rows = JSON.parse(bytes.toString()) as DirectoryProvider[];
  assert.ok(Array.isArray(rows) && rows.every(row => row.ref.state === state));
  for (const row of rows) observations.push({ row, profile: await loadPublicProviderProfile(row.ref) });
}
const proposals = prepareProviderImport(observations, before.rows, counties);
const after = await existingSnapshot();
assert.equal(before.digest, after.digest, 'Saved-provider directory changed during planning; discard and rerun.');
for (const [state, bytes] of catalogs) {
  assert.equal(sha(bytes), sha(await readFile(path.join(app, 'dist/public/data/providers', state + '.json'))), 'Directory build changed during planning.');
}
for (const [file, digest] of sourceAssets) assert.equal(sha(await readFile(file)), digest, 'Source asset changed during planning.');
const totals = { propose: 0, duplicate: 0, hold: 0 };
const reasons: Record<string, number> = {};
const byState: Record<string, typeof totals> = {};
const byCounty: Record<string, typeof totals> = {};
for (const row of proposals) {
  totals[row.disposition]++;
  reasons[row.reason] = (reasons[row.reason] ?? 0) + 1;
  (byState[row.state] ??= { propose: 0, duplicate: 0, hold: 0 })[row.disposition]++;
  (byCounty[row.state + ',' + (row.reportedCountyFips ?? '')] ??= { propose: 0, duplicate: 0, hold: 0 })[row.disposition]++;
}
const summary = {
  schemaVersion: 1, mode: 'review-only', databaseWrites: 0, createdAt: new Date().toISOString(),
  existingVisibleSavedRecords: before.rows.length, existingSnapshotSha256: before.digest,
  catalogSha256ByState: Object.fromEntries([...catalogs].map(([state, bytes]) => [state, sha(bytes)])),
  sourceAssetSha256: Object.fromEntries([...sourceAssets].map(([file, digest]) => [path.relative(app, file), digest])),
  totalSourceProfiles: proposals.length, totals, reasons, byState,
  limitations: [
    'Not an executable batch-create payload; no apply mode exists.',
    'Proposed entries are source-native identities, not independently confirmed current operators.',
    'No equipment, outcome, supplier, funding or service-area values are invented or copied from regional context.',
    'Public source evidence remains dynamically joined through native identity keys.',
    'Station rows are not input organization profiles and may not be imported as departments.',
    'Anonymous saved-record snapshot cannot rule out hidden/quarantined accounts. An authorized apply must recheck all IDs and source claims transactionally.',
    'No automatic task creation, outreach, database mutation or publication is permitted.',
  ],
};
await mkdir(output, { recursive: true });
async function publish(name: string, content: string) {
  await writeFile(path.join(output, name + '.tmp'), content);
  await rename(path.join(output, name + '.tmp'), path.join(output, name));
}
await publish('summary.json', JSON.stringify(summary, null, 2) + '\n');
await publish('proposals.jsonl', proposals.map((p: ProviderImportProposal) => JSON.stringify(p)).join('\n') + '\n');
await publish('county-review.csv', 'state,reported_county_fips,proposed_identities,existing_duplicates,held_for_review\n' +
  Object.entries(byCounty).sort(([a], [b]) => a.localeCompare(b)).map(([key, n]) => `${key},${n.propose},${n.duplicate},${n.hold}`).join('\n') + '\n');
console.log(JSON.stringify({ mode: summary.mode, databaseWrites: 0, existingVisibleSavedRecords: before.rows.length, totalSourceProfiles: proposals.length, totals, reasons, reportDirectory: path.relative(workspace, output) }));
