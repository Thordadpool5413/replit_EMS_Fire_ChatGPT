import assert from 'node:assert/strict';
import test from 'node:test';
import type { Agency } from '../types';
import type { ProviderImportObservation } from './providerImportDryRun';
import { prepareProviderImport } from './providerImportDryRun';
import { publicAgencyProfilePayload } from '../../../api-server/src/lib/publicAgencyProfile';
import { snapshotSavedRegistryIdentityClaim } from './registryAccountLink';

const counties = { '12009': { state: 'FL', name: 'Brevard County' } };
function fixture(): ProviderImportObservation {
  return {
    row: { ref: { state: 'FL', source: 'neris', id: 'FD12009171' }, name: 'Synthetic Fire Department', city: 'Synthetic City', zip: '32901', county: '12009', kind: 'fire' },
    profile: { name: 'Synthetic Fire Department', kind: 'Fire department', state: 'Florida', stateCode: 'FL', countyFips: '12009',
      source: { name: 'NERIS', url: 'https://services5.arcgis.com/' }, identifier: 'FD12009171',
      identity: { sourceName: 'NERIS', identifier: 'FD12009171', stateCode: 'FL', name: 'Synthetic Fire Department', city: 'Synthetic City', sourceUrl: 'https://services5.arcgis.com/', retrievedAt: '2026-11-29T00:00:00Z' },
    },
  };
}
test('dry run proposes identity and exact county only, without inventing metrics or mutating input', () => {
  const item = fixture(), before = JSON.stringify(item);
  const [result] = prepareProviderImport([item], [], counties);
  assert.equal(result.disposition, 'propose');
  assert.equal(result.countyFips, '12009');
  assert.equal(result.identity?.countyName, 'Brevard County');
  assert.ok(result.plannedAccountId);
  assert.equal('equipment' in result, false);
  assert.equal('quality' in result, false);
  assert.equal(JSON.stringify(item), before);
});
test('missing, disputed, ZIP-only and different-state counties remain held and unassigned', () => {
  for (const change of ['missing', 'disputed', 'ZIP', 'foreign', 'profile-mismatch', 'withheld']) {
    const item = fixture();
    if (change === 'missing') item.row.county = '';
    if (change === 'disputed') item.row.countyConflict = { registry: '12009', streetMatch: '12095' };
    if (change === 'ZIP') item.row.countyBasis = 'Census 2020 ZIP area';
    if (change === 'foreign') item.row.county = '06037';
    if (change === 'profile-mismatch') item.profile!.countyFips = '12095';
    if (change === 'withheld') item.profile!.withholdGeography = true;
    const [result] = prepareProviderImport([item], [], counties);
    assert.equal(result.disposition, 'hold', change);
    assert.equal(result.countyFips, null, change);
    assert.equal(result.identity, undefined);
  }
});
test('station and NPPES billing candidates cannot be silently promoted to departments', () => {
  const station = fixture();
  station.row.ref.id = 'ST123456';
  station.profile!.identity!.identifier = 'ST123456';
  assert.match(prepareProviderImport([station], [], counties)[0].reason, /Station/);
  const npi = fixture();
  npi.row.ref = { state: 'FL', source: 'registry', id: 'nppes:1234567893' };
  Object.assign(npi.profile!.identity!, { sourceName: 'NPPES', identifier: '1234567893', name: 'Synthetic Ambulance', sourceUrl: 'https://npiregistry.cms.hhs.gov/provider-view/1234567893' });
  assert.match(prepareProviderImport([npi], [], counties)[0].reason, /Billing identity/);
});
test('exact public links suppress duplicates; multiple owners, occupied IDs and unresolved saved identities are held', () => {
  const item = fixture(), proposed = prepareProviderImport([item], [], counties)[0];
  const linked = publicAgencyProfilePayload({ id: 'existing', name: 'Synthetic Fire Department', stateCode: 'FL',
    sourceRecordAssociations: [{ sourceName: 'NERIS', sourceRecordId: 'FD12009171', sourceUrl: 'https://services5.arcgis.com/', decision: 'confirmed', matchBasis: 'private match', decidedAt: '2026-11-29T00:00:00Z', sourceFields: { stateCode: 'FL', nerisId: 'FD12009171' } }],
  }) as unknown as Agency;
  assert.equal(prepareProviderImport([item], [linked], counties)[0].disposition, 'duplicate');
  assert.match(prepareProviderImport([item], [linked, { ...linked, id: 'second' }], counties)[0].reason, /Multiple saved/);
  assert.match(prepareProviderImport([item], [{ id: proposed.plannedAccountId!, stateCode: 'FL' } as Agency], counties)[0].reason, /occupied/);
  assert.match(prepareProviderImport([item], [{ id: 'legacy', stateCode: 'FL', name: 'Unknown' } as Agency], counties)[0].reason, /unresolved/);
  const repeated = prepareProviderImport([item, fixture()], [], counties);
  assert.ok(repeated.every(row => row.disposition === 'hold'));
});

test('identity-only snapshots preserve duplicate and conflict holds for rows removed from the visible workspace list', () => {
  const item = fixture(), native = item.profile!.identity!;
  const hiddenDuplicate = snapshotSavedRegistryIdentityClaim({
    id: 'filtered-row', name: native.name, city: 'Synthetic City', stateCode: 'FL',
    registryIdentity: native,
  } as Agency);
  const duplicate = prepareProviderImport([item], [], counties, [hiddenDuplicate])[0];
  assert.equal(duplicate.disposition, 'duplicate');
  assert.match(duplicate.reason, /already claims/);

  const conflictingOwner = { ...hiddenDuplicate, id: 'second-filtered-row' };
  const conflict = prepareProviderImport([item], [], counties, [hiddenDuplicate, conflictingOwner])[0];
  assert.equal(conflict.disposition, 'hold');
  assert.match(conflict.reason, /Multiple saved accounts/);

  const unresolved = { ...hiddenDuplicate, id: 'unresolved-filtered-row', identityKeys: [], hasUnresolvedIdentity: true };
  const unresolvedHold = prepareProviderImport([item], [], counties, [unresolved])[0];
  assert.equal(unresolvedHold.disposition, 'hold');
  assert.match(unresolvedHold.reason, /unresolved identity/);
});

test('an existing saved owner cannot clear a withheld location or a billing-only listing', () => {
  const source = fixture();
  const owner = { id: 'saved', name: source.row.name, stateCode: 'FL', city: source.row.city,
    registryIdentity: source.profile!.identity } as Agency;
  source.profile!.withholdGeography = true;
  const input = JSON.stringify(owner);
  const [conflict] = prepareProviderImport([source], [owner], counties);
  assert.equal(conflict.disposition, 'hold');
  assert.match(conflict.reason, /county or address/);
  assert.equal(conflict.countyFips, null);
  assert.equal(conflict.identity, undefined);
  assert.equal(JSON.stringify(owner), input);

  const billing = fixture();
  billing.row.ref = { state: 'FL', source: 'registry', id: 'nppes:1234567893' };
  Object.assign(billing.profile!.identity!, { sourceName: 'NPPES', identifier: '1234567893',
    name: 'Synthetic Ambulance', sourceUrl: 'https://npiregistry.cms.hhs.gov/provider-view/1234567893' });
  const [held] = prepareProviderImport([billing], [{ ...owner, registryIdentity: billing.profile!.identity }], counties);
  assert.equal(held.disposition, 'hold');
  assert.match(held.reason, /Billing identity/);
  assert.equal(held.identity, undefined);
});
