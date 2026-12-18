import test from 'node:test';
import assert from 'node:assert/strict';
import { discoveryInputBinding } from './discoverySourceContext';
import type { RegistryIdentity } from './registryAccountLink';
import type { ProviderEvidence } from '../data/providerProfileEvidence';
import type { ProviderProfileRef } from '../navigation/providerProfileUrl';

const ref:ProviderProfileRef={state:'IL',source:'registry',id:'usfa:IL:CS931'};
const identity:RegistryIdentity={sourceName:'USFA NFDR',identifier:'CS931',stateCode:'IL',name:'Chicago Fire Department',sourceUrl:'https://apps.usfa.fema.gov/registry/search',retrievedAt:'2026-12-17'};
const evidence:ProviderEvidence={registryKey:'FDID:IL:CS931',registryName:identity.name};

test('Discovery binds exact provider fallback and retains native identity',()=>{
 const b=discoveryInputBinding(ref,identity,evidence);
 assert.deepEqual(b.ref,ref);
 assert.equal(b.identity,identity);
 assert.equal(b.evidence,evidence);
 assert.equal(b.key,evidence.registryKey);
 assert.equal(b.identityConflict,false);
 assert.equal(b.evidenceConflict,false);
});

test('Discovery cannot query mismatched provider identities or fall back to unrelated evidence',()=>{
 const b=discoveryInputBinding(ref,{...identity,identifier:'WG221'},evidence);
 assert.equal(b.ref,undefined);
 assert.equal(b.key,undefined);
 assert.equal(b.evidence,undefined);
 assert.equal(b.identity,undefined);
 assert.equal(b.identityConflict,true);
 const c=discoveryInputBinding(ref,identity,{...evidence,registryKey:'FDID:IL:WG221'});
 assert.equal(c.evidence,undefined);
 assert.equal(c.evidenceConflict,true);
 assert.deepEqual(c.ref,ref);
 assert.equal(c.identity,identity);
 const unbound=discoveryInputBinding(undefined,undefined,evidence);
 assert.equal(unbound.evidence,undefined);
 assert.equal(unbound.evidenceConflict,true);
});
