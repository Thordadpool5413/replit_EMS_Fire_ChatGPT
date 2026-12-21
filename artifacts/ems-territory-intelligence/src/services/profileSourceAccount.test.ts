import test from 'node:test';
import assert from 'node:assert/strict';
import { createSourceNativeAgency } from './sourceNativeAgency';
import { resolveProfileSourceAccount, reconcileProfileWorkspaceMatch } from './profileSourceAccount';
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

test('unrelated canonical namespace claims and divergent workspace selectors fail closed',()=>{
 const crossNamespace={...account,publicRegistryLinks:{version:1,stateCode:'FL',keys:['FDID:FL:61091','NPI:1234567893'],blocked:false}} as Agency;
 assert.equal(resolveProfileSourceAccount(identity,[crossNamespace]).status,'review');
 assert.equal(resolveProfileSourceAccount(identity,[{...account,dataProvenanceTier:'generated_prospect'}]).status,'review');
 const match=resolveProfileSourceAccount(identity,[account]);
 assert.equal(reconcileProfileWorkspaceMatch(match,account).status,'linked');
 assert.equal(reconcileProfileWorkspaceMatch(match,undefined).status,'review');
 assert.equal(reconcileProfileWorkspaceMatch(match,{...account,id:'other'}).status,'review');
});
