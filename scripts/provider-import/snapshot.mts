import assert from 'node:assert/strict';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { prepareProviderImport, type CountyIdentityMap } from '../../artifacts/ems-territory-intelligence/src/services/providerImportDryRun';
import { loadPublicProviderProfile } from '../../artifacts/ems-territory-intelligence/src/services/publicProviderProfile';
import { createSourceNativeAgency } from '../../artifacts/ems-territory-intelligence/src/services/sourceNativeAgency';
import type { Agency } from '../../artifacts/ems-territory-intelligence/src/types';
import type { DirectoryProvider } from '../../artifacts/ems-territory-intelligence/src/services/providerCatalog';
import { classifyBatch, digest, type Metadata } from './contract.mjs';

export async function sourceSnapshot(root: string, existing: Metadata[]) {
  const hashes: Record<string, string> = {};
  async function pinned(file: string) {
    const resolved = await realpath(file);
    assert.ok(resolved.startsWith(root + path.sep));
    const bytes = await readFile(resolved);
    const name = path.relative(root, resolved), hash = digest(bytes);
    assert.ok(!hashes[name] || hashes[name] === hash, 'Asset changed during planning.');
    hashes[name] = hash;
    return bytes;
  }
  const originalFetch = globalThis.fetch;
  const app = path.join(root, 'artifacts/ems-territory-intelligence');
  globalThis.fetch = async input => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'https://snapshot.invalid');
    assert.equal(url.origin, 'https://snapshot.invalid', 'Source loading must be local only.');
    for (const base of ['public', 'dist/public']) {
      const dir = path.join(app, base), file = path.resolve(dir, '.' + url.pathname);
      assert.ok(file.startsWith(dir + path.sep));
      try { return new Response(await pinned(file)); }
      catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
    }
    return new Response(null, { status: 404 });
  };
  try {
    const fixture = path.join(root, 'scripts/fixtures/census-2026-county-identities.json');
    const countyRows = JSON.parse((await pinned(fixture)).toString()).counties as { GEOID: string; USPS: string; NAME: string }[];
    const counties: CountyIdentityMap = Object.fromEntries(countyRows.map(c => [c.GEOID, { state: c.USPS, name: c.NAME }]));
    const states = [...new Set(countyRows.map(c => c.USPS))].sort();
    assert.equal(states.length, 51);
    const observations = [];
    for (const state of states) {
      const rows = JSON.parse((await pinned(path.join(app, 'dist/public/data/providers', state + '.json'))).toString()) as DirectoryProvider[];
      assert.ok(Array.isArray(rows) && rows.every(row => row.ref.state === state));
      for (const row of rows) observations.push({ row, profile: await loadPublicProviderProfile(row.ref) });
    }
    const proposals = prepareProviderImport(observations, existing as unknown as Agency[], counties);
    const candidates = proposals.filter(p => p.disposition === 'propose').map(p => {
      assert.ok(p.identity);
      return createSourceNativeAgency(p.identity, []);
    });
    // Also catch same-name/city collisions among new records, beyond canonical deduplication.
    const classified = classifyBatch(candidates, existing);
    const rejectedIds = new Set(classified.held);
    const heldRows = proposals.filter(p => p.disposition === 'hold' ||
      p.plannedAccountId && rejectedIds.has(p.plannedAccountId)).map(p => ({
        ref: p.ref, state: p.state, reportedCountyFips: p.reportedCountyFips, canonicalKey: p.canonicalKey,
        reason: p.disposition === 'hold' ? p.reason : 'Import-time native identity or name/city collision; review required.',
      }));
    const reasons: Record<string, number> = {};
    for (const p of proposals) reasons[p.reason] = (reasons[p.reason] ?? 0) + 1;
    if (classified.held.length) reasons['Import-time native identity or name/city collision; review required.'] = classified.held.length;
    return {
      profiles: classified.insert, hashes, reasons, heldRows, sourceProfiles: proposals.length,
      holds: proposals.filter(p => p.disposition === 'hold').length + classified.held.length,
      duplicates: proposals.filter(p => p.disposition === 'duplicate').length + classified.skipped.length,
    };
  } finally { globalThis.fetch = originalFetch; }
}
