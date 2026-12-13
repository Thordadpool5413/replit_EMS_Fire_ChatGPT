import assert from 'node:assert/strict';
import test from 'node:test';
import { canonicalImportPreview, isTransientProviderReadError, sourceRevisionMatches, withBoundedProviderRetry } from './canonicalProviderImport';
import type { ProviderImportObservation } from './providerImportDryRun';
import { assertAgencyImportIdentities } from '../../../api-server/src/lib/agencyImportIdentity';
import type { Agency } from '../types';
import { requireAgencyWorkspace } from '../../../api-server/src/middlewares/agencyWorkspaceAccess';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DepartmentResults } from '../components/DepartmentDirectory';
import { createSourceNativeAgency } from './sourceNativeAgency';
import { snapshotSavedRegistryIdentityClaim } from './registryAccountLink';

const observation = (): ProviderImportObservation => ({
  row: { ref: { state: 'FL', source: 'neris', id: 'FD12009171' }, name: 'Synthetic Fire', city: 'Synthetic City', zip: '32901', county: '12009', kind: 'fire' },
  profile: { name: 'Synthetic Fire', state: 'Florida', stateCode: 'FL', kind: 'Fire department',
    countyFips: '12009', source: { name: 'NERIS', url: 'https://services5.arcgis.com/' },
    identifier: 'FD12009171', identity: { sourceName: 'NERIS', identifier: 'FD12009171', stateCode: 'FL',
      name: 'Synthetic Fire', sourceUrl: 'https://services5.arcgis.com/', retrievedAt: '2026-11-30T00:00:00Z' } },
});
test('canonical import includes NERIS departments and uses the county discovery identity', () => {
  const result = canonicalImportPreview('FL', [observation()], [], { '12009': 'Brevard County' });
  assert.equal(result.bySource.NERIS.eligible, 1);
  assert.equal(result.countyTotals['12009'].NERIS, 1);
  assert.equal(result.candidates[0].source, 'NERIS');
  assert.equal(result.candidates[0].identity?.countyFips, '12009');
});
test('canonical import rejects foreign county placement, stations and NPPES account promotion', () => {
  const item = observation(); item.row.county = '06037'; item.profile!.countyFips = '06037';
  const result = canonicalImportPreview('FL', [item], [], { '06037': 'Los Angeles County' });
  assert.equal(result.totals.eligible, 0);
  assert.equal(result.candidates[0].countyFips, undefined);
  const station = observation(); station.row.ref.id += 'S001'; station.profile!.identity!.identifier += 'S001';
  assert.equal(canonicalImportPreview('FL', [station], [], { '12009': 'Brevard' }).totals.eligible, 0);
  assert.throws(() => canonicalImportPreview('CA', [observation()], [], {}), /state mismatch/);
  const regional = observation();
  regional.row.ref = { state: 'FL', source: 'regional-ems', id: 'TX-DSHS:synthetic-review-only' };
  regional.profile = undefined;
  const held = canonicalImportPreview('FL', [regional], [], { '12009': 'Brevard' });
  assert.equal(held.candidates[0].source, 'Regional EMS');
  assert.equal(held.bySource['Regional EMS'].excluded, 1);
  assert.equal(held.bySource.USFA.total, 0);
});
test('server import blocks identity collisions, occupied IDs and possible duplicate organizations without leaking records', () => {
  const native = observation().profile!.identity!;
  const first = { id: 'first', name: native.name, city: 'Synthetic City', stateCode: 'FL', registryIdentity: native };
  assert.doesNotThrow(() => assertAgencyImportIdentities([first], []));
  assert.doesNotThrow(() => assertAgencyImportIdentities([first], [first]));
  assert.throws(() => assertAgencyImportIdentities([{ ...first, id: 'second' }], [first]), /another saved record/);
  assert.throws(() => assertAgencyImportIdentities([first], [{ ...first, registryIdentity: { ...native, identifier: 'FD12009172' } }]), /occupied/);
  const other = { ...first, id: 'other', registryIdentity: { ...native, identifier: 'FD12009172' } };
  assert.throws(() => assertAgencyImportIdentities([other], [first]), /possible existing/);
  assert.throws(() => assertAgencyImportIdentities([first, { ...first, id: 'second' }], []), /another saved record/);
  assert.throws(() => assertAgencyImportIdentities([{ ...first, stateCode: 'CA' }], []), /invalid/);
  assert.throws(() => assertAgencyImportIdentities([{ ...first, registryIdentity: { ...native, identifier: 'FD12009171S001' } }], []), /invalid/);
});
test('public projections cannot forge server identity and existing confirmed links suppress proposed duplicates', () => {
  const item = observation(), native = item.profile!.identity!;
  const saved = { id: 'saved', stateCode: 'FL', name: native.name, registryIdentity: native };
  const result = canonicalImportPreview('FL', [item], [saved as Agency], { '12009': 'Brevard' });
  assert.equal(result.totals.duplicate, 1);
  assert.equal(result.totals.eligible, 0);
  assert.throws(() => assertAgencyImportIdentities([{ ...saved, id: 'new', publicRegistryLinks: { keys: [], blocked: false } }], [saved]), /another saved record/);
  assert.throws(() => assertAgencyImportIdentities([{ ...saved, id: 'new' }], [{
    ...saved, sourceRecordAssociations: [{ sourceName: 'NERIS', decision: 'confirmed', sourceUrl: 'https://invalid.example' }],
  }]), /another saved record/);
  assert.throws(() => assertAgencyImportIdentities([{ ...saved, id: 'new' }], [{
    id: 'hidden', stateCode: 'FL', registryIdentity: native, dataProvenanceTier: 'generated_prospect',
  }]), /another saved record/);
});
test('identity-only saved claims from filtered rows still block duplicate national candidates', () => {
  const item = observation(), native = item.profile!.identity!;
  const filtered = snapshotSavedRegistryIdentityClaim({
    id: 'filtered-row', name: native.name, city: 'Synthetic City', stateCode: 'FL', registryIdentity: native,
  } as Agency);
  const duplicate = canonicalImportPreview('FL', [item], [], { '12009': 'Brevard' }, [filtered]);
  assert.equal(duplicate.totals.duplicate, 1);
  assert.equal(duplicate.totals.eligible, 0);

  const conflicting = canonicalImportPreview('FL', [item], [], { '12009': 'Brevard' }, [
    filtered, { ...filtered, id: 'second-filtered-row' },
  ]);
  assert.equal(conflicting.totals.ambiguous, 1);
  assert.equal(conflicting.totals.eligible, 0);

  const disputed = snapshotSavedRegistryIdentityClaim({
    id: 'disputed-filtered-row',
    name: native.name,
    city: 'Synthetic City',
    stateCode: 'FL',
    registryIdentity: native,
    sourceRecordAssociations: [{
      id: 'neris-conflict',
      sourceName: 'NERIS',
      sourceRecordId: 'FD12009172',
      sourceUrl: 'https://services5.arcgis.com/',
      decision: 'confirmed',
      matchBasis: 'review fixture',
      sourceDate: '2026-11-30',
      retrievedAt: '2026-11-30T00:00:00Z',
      decidedAt: '2026-11-30T00:00:00Z',
      sourceFields: { stateCode: 'FL', nerisId: 'FD12009172' },
    }],
  } as unknown as Agency);
  assert.equal(disputed.hasUnresolvedIdentity, true);
  const held = canonicalImportPreview('FL', [item], [], { '12009': 'Brevard' }, [disputed]);
  assert.equal(held.totals.ambiguous, 1);
  assert.equal(held.totals.eligible, 0);
});
test('stale or malformed release markers fail closed', () => {
  const current = 'a'.repeat(40);
  assert.equal(sourceRevisionMatches({ schemaVersion: 1, sourceCommitSha: current }, current), true);
  assert.equal(sourceRevisionMatches({ schemaVersion: 1, sourceCommitSha: 'b'.repeat(40) }, current), false);
  assert.equal(sourceRevisionMatches({ schemaVersion: 1, sourceCommitSha: 'short' }, current), false);
});
test('bounded source retries recover transient reads but never retry identity or content errors', async () => {
  let attempts = 0, retrySignals = 0;
  const recovered = await withBoundedProviderRetry(async () => {
    attempts++;
    if (attempts === 1) throw Object.assign(new Error('signal timed out'), { name: 'TimeoutError' });
    return 'complete';
  }, 'FL NERIS evidence', () => { retrySignals++; }, async () => {});
  assert.equal(recovered, 'complete');
  assert.equal(attempts, 2);
  assert.equal(retrySignals, 1);

  attempts = 0;
  await assert.rejects(withBoundedProviderRetry(async () => {
    attempts++;
    throw new Error('Invalid department directory');
  }, 'FL provider directory', () => { retrySignals++; }, async () => {}), /failed after 1 attempt/);
  assert.equal(attempts, 1);

  attempts = 0;
  await assert.rejects(withBoundedProviderRetry(async () => {
    attempts++;
    throw Object.assign(new Error('signal timed out'), { name: 'TimeoutError' });
  }, 'FL NERIS evidence', () => { retrySignals++; }, async () => {}), /failed after 2 attempts.*No partial review was accepted/);
  assert.equal(attempts, 2);
  assert.equal(isTransientProviderReadError(Object.assign(new Error('bad identity'), { name: 'IdentityError' })), false);
});
test('import authorization rejects anonymous and cross-origin requests before any write handler', () => {
  for (const [headers, expected] of [
    [{ 'sec-fetch-site': 'same-origin' }, 401],
    [{ 'sec-fetch-site': 'cross-site', origin: 'https://other.example' }, 403],
  ] as const) {
    let status = 0, continued = false;
    const req = { method: 'POST', headers, isAuthenticated: () => false } as unknown as Parameters<typeof requireAgencyWorkspace>[0];
    const res = { set() {}, status(code: number) { status = code; return this; }, json() {} } as unknown as Parameters<typeof requireAgencyWorkspace>[1];
    requireAgencyWorkspace(req, res, () => { continued = true; });
    assert.equal(status, expected);
    assert.equal(continued, false);
  }
});
test('county results expose public profiles without saved accounts and only link uniquely matched saved profiles', () => {
  const item = observation(), client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['department-results', 'FL'], { records: [item.row], failed: [] });
  const saved = createSourceNativeAgency(item.profile!.identity!, []);
  const render = (agencies: Agency[]) => renderToStaticMarkup(React.createElement(QueryClientProvider,
    { client }, React.createElement(DepartmentResults, {
      scope: { state: 'FL', countyFips: '12009', city: '', zip: '', category: 'all', query: '' },
      states: ['FL'], agencies, onOpen: () => {},
    })));
  const publicOnly = render([]);
  assert.match(publicOnly, /Open provider profile for Synthetic Fire/);
  assert.doesNotMatch(publicOnly, /Open saved profile/);
  assert.match(render([saved]), /Open saved profile/);
  assert.doesNotMatch(render([saved, { ...saved, id: 'conflicting-owner' }]), /Open saved profile/);
  client.clear();
});
