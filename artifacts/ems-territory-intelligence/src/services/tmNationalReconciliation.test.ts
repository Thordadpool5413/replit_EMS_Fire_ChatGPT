import assert from 'node:assert/strict';
import test from 'node:test';
import type { Agency } from '../types';
import type { DirectoryProvider } from './providerCatalog';
import { loadNationalDirectoryForReconciliation, reconcileDirectoryProviders } from './tmNationalReconciliation';

function provider(overrides: Partial<DirectoryProvider> = {}): DirectoryProvider {
  return {
    ref: { state: 'FL', source: 'registry', id: 'usfa:FL:12345' },
    name: 'Synthetic Fire Rescue',
    city: 'Sample City',
    zip: '00000',
    county: 'Sample County',
    kind: 'fire',
    ...overrides,
  };
}

function saved(overrides: Record<string, unknown> = {}): Agency {
  return {
    id: 'saved-provider',
    stateCode: 'FL',
    registryIdentity: {
      sourceName: 'USFA NFDR',
      identifier: '12345',
      stateCode: 'FL',
    },
    ...overrides,
  } as unknown as Agency;
}

test('links directory routes only by state-scoped canonical registry identity', () => {
  const result = reconcileDirectoryProviders([provider()], [saved()]);
  assert.equal(result.counts.linkedRoutes, 1);
  assert.equal(result.counts.savedProfilesMatched, 1);
  assert.equal(result.rows[0]?.status, 'linked');
});

test('does not promote a name-only candidate or a different-state identifier', () => {
  const nameOnly = saved({ registryIdentity: undefined, name: 'Synthetic Fire Rescue' });
  const wrongState = saved({
    registryIdentity: { sourceName: 'USFA NFDR', identifier: '12345', stateCode: 'GA' },
  });
  const result = reconcileDirectoryProviders([provider()], [nameOnly, wrongState]);
  assert.equal(result.counts.unmatchedRoutes, 1);
  assert.equal(result.counts.linkedRoutes, 0);
  assert.equal(result.counts.savedProfilesWithoutDirectoryMatch, 2);
});

test('keeps regional EMS namespaces unresolved and exposes duplicate identity conflicts', () => {
  const regional = provider({
    ref: { state: 'TX', source: 'regional-ems', id: 'TX-DSHS:license:123456' },
  });
  const duplicate = provider();
  const result = reconcileDirectoryProviders(
    [regional, provider(), duplicate],
    [saved(), saved({ id: 'duplicate-saved-provider' })],
  );
  assert.equal(result.counts.unresolvedRoutes, 1);
  assert.equal(result.counts.ambiguousRoutes, 2);
  assert.equal(result.counts.duplicateDirectoryRoutes, 1);
  assert.equal(result.counts.duplicateSavedIdentityKeys, 1);
});

test('keeps different source listings for the same canonical provider distinct', () => {
  const fireDepartment = saved({
    registryIdentity: {
      sourceName: 'USFA NFDR',
      identifier: '61091',
      stateCode: 'FL',
    },
  });
  const result = reconcileDirectoryProviders([
    provider({ ref: { state: 'FL', source: 'registry', id: 'usfa:FL:61091' } }),
    provider({ ref: { state: 'FL', source: 'neris', id: 'FD12035253' } }),
  ], [fireDepartment]);
  assert.equal(result.counts.linkedRoutes, 2);
  assert.equal(result.counts.duplicateDirectoryRoutes, 0);
  assert.equal(result.counts.uniqueSupportedKeys, 1);
});

test('loads states with bounded concurrency and reports partial catalogs honestly', async () => {
  let active = 0;
  let maxActive = 0;
  const result = await loadNationalDirectoryForReconciliation(
    ['FL', 'GA', 'TX', 'CA', 'NC', 'NY'],
    5,
    async (state) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      try {
        await new Promise((resolve) => setTimeout(resolve, 3));
        if (state === 'TX') throw new Error('synthetic unavailable');
        return [provider({ ref: { state, source: 'registry', id: `usfa:${state}:12345` } })];
      } finally {
        active -= 1;
      }
    },
  );
  assert.ok(maxActive <= 4);
  assert.equal(result.loadedStates, 5);
  assert.equal(result.expectedStates, 6);
  assert.deepEqual(result.failedStates, ['TX']);
  assert.equal(result.complete, false);
});

test('retains unmapped directory routes in the reconciliation output', () => {
  const result = reconcileDirectoryProviders([provider({ point: undefined })], []);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0]?.status, 'needs-match');
  assert.equal(result.rows[0]?.provider.point, undefined);
});

test('holds every duplicate, conflicting saved key and location-only FDID',()=>{
 const duplicate=reconcileDirectoryProviders([provider(),provider()],[saved()]);
 assert.deepEqual(duplicate.rows.map(r=>r.status),['ambiguous','ambiguous']);
 assert.equal(reconcileDirectoryProviders([provider()],[saved({fdid:'99999'})]).counts.linkedRoutes,0);
 const site=provider({ref:{state:'FL',source:'registry',id:'usfa:FL:location-123'}});
 assert.equal(reconcileDirectoryProviders([site],[saved()]).counts.unresolvedRoutes,1);
});
