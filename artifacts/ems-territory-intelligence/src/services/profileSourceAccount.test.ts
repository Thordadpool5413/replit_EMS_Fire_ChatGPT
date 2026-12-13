import test from 'node:test';
import assert from 'node:assert/strict';
import { createSourceNativeAgency } from './sourceNativeAgency';
import { resolveProfileSourceAccount } from './profileSourceAccount';
import type { RegistryIdentity } from './registryAccountLink';
import type { Agency } from '../types';

const identity: RegistryIdentity = {
  sourceName: 'USFA NFDR',
  identifier: '61091',
  stateCode: 'FL',
  name: 'Fixture Fire Department',
  sourceUrl: 'https://apps.usfa.fema.gov/registry/search',
  retrievedAt: '2026-11-01T00:00:00.000Z',
};
const account = createSourceNativeAgency(identity, []);

test('private profile data resolves only through the unique exact registry identity', () => {
  assert.deepEqual(resolveProfileSourceAccount(identity, [account]), { status: 'linked', agency: account });
  const sameName = { ...account, id: 'other', registryIdentity: { ...identity, identifier: '61092' } };
  assert.equal(resolveProfileSourceAccount(identity, [sameName]).status, 'review');
  assert.equal(resolveProfileSourceAccount(identity, [account, { ...account, id: 'other' }]).status, 'ambiguous');
});

test('name candidates and conflicting registry claims are held for review', () => {
  const possible = { ...account, id: 'legacy', registryIdentity: undefined };
  assert.equal(resolveProfileSourceAccount(identity, [possible]).status, 'review');
  const conflict = {
    ...account,
    sourceRecordAssociations: [{
      id: 'conflict',
      sourceName: 'USFA NFDR',
      sourceRecordId: 'FL:61092',
      sourceUrl: identity.sourceUrl,
      decision: 'confirmed',
      matchBasis: 'fixture',
      sourceDate: null,
      retrievedAt: identity.retrievedAt,
      decidedAt: '2026-11-01T00:00:00.000Z',
      sourceFields: { fdid: '61092', stateCode: 'FL' },
    }],
  } as Agency;
  assert.equal(resolveProfileSourceAccount(identity, [conflict]).status, 'review');
});

test('different states or namespaces never expose a saved private profile', () => {
  const unrelated = { ...account, registryIdentity: { ...identity, sourceName: 'NERIS' as const, identifier: '61091' } };
  assert.equal(resolveProfileSourceAccount(identity, [unrelated]).status, 'review');
  assert.equal(resolveProfileSourceAccount(identity, []).status, 'missing');
});
