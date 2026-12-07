import test from 'node:test';
import assert from 'node:assert/strict';
import evidence from '../data/providerReconciledClinicalEvidence.json';
import links from '../data/providerSupplementalPhysicianLinks.json';
import cms from '../data/providerSupplementalPhysicianCmsSnapshot.json';
import baseline from '../data/providerSupplementalClinicalEvidence.json';
import { findProviderEvidenceByConfirmedKeys } from '../data/providerProfileEvidence';
import type { ProviderEvidence } from '../data/providerProfileEvidence';

test('second-pass medical direction is attached only to exact canonical identities', () => {
  const rows = (evidence as ProviderEvidence[]).filter(r=>r.medicalOversight?.length);
  assert.equal(rows.length,29);
  assert.equal(new Set(rows.map(r=>r.registryKey)).size,29);
  for(const row of rows) {
    const resolved=findProviderEvidenceByConfirmedKeys([row.registryKey]);
    assert.ok(resolved,row.registryKey);
    for(const role of row.medicalOversight??[]) {
      assert.equal(resolved.medicalOversight?.filter(m=>m.id===role.id).length,1,role.id);
      assert.equal(role.person.npi,undefined);
    }
  }
});
test('supplemental physician identity overlays update the original role once and keep board status explicit', () => {
  assert.equal(links.length,13);
  assert.equal(new Set(links.map(r=>r.registryKey)).size,12);
  assert.equal(Object.keys(cms.physicians).length,6);
  for(const l of links) {
    const source=(baseline as ProviderEvidence[]).find(r=>r.registryKey===l.registryKey)?.medicalOversight?.find(r=>r.id===l.roleId);
    assert.ok(source); assert.equal(source.person.name,l.originalName); assert.equal(source.person.npi,undefined);
    const roles=findProviderEvidenceByConfirmedKeys([l.registryKey])?.medicalOversight?.filter(r=>r.id===l.roleId)??[];
    assert.equal(roles.length,1,l.roleId);assert.equal(roles[0].person.npi,l.npi);
    assert.match(roles[0].person.license,/board status unverified/);
    assert.match(roles[0].scope,/board license status and appointment tenure remain unverified/);
    assert.ok(Object.prototype.hasOwnProperty.call(cms.physicians,l.npi));
  }
});
test('new purchasing authorizations are distinct decisions, never paid expenditures or received quantities', () => {
  for(const [key,id,amount] of [['FDID:OH:25009','columbus-council-0766-2026',31688],['FDID:CA:24030','merced-council-26-088',60000]] as const) {
    const rows=findProviderEvidenceByConfirmedKeys([key])?.procurement?.filter(r=>r.transactionId===id)??[];
    assert.equal(rows.length,1,id);assert.equal(rows[0].status,'Approved');assert.equal(rows[0].amount,amount);
  }
  const ca=findProviderEvidenceByConfirmedKeys(['FDID:CA:24030']);
  assert.ok(ca?.procurement?.some(r=>r.transactionId==='merced-council-26-798'));
  const row=(evidence as ProviderEvidence[]).find(e=>e.registryKey==='FDID:CA:24030')?.equipment?.[0];
  assert.equal(row?.status,'Purchase approved');assert.equal(row?.lastPurchasedOn,undefined);assert.equal(row?.paidOn,undefined);
});
