import test from 'node:test';
import assert from 'node:assert/strict';
import { providerPurchases, providerPurchaseSelection, providerPurchaseSourceFields, providerPurchaseDiscoveryFacts, PURCHASE_SOURCE_LIMITATION } from './providerProcurement';
import { serializeDiscoveryCoachFacts } from './discoverySourceContextCore';
import type { ResearchCandidate } from './nationalCompetitiveResearch';

const purchase: ResearchCandidate = {
  key: 'chicago:123:01', nativeId: '123', number: '123', source: 'chicago',
  role: 'contracting-department', organization: 'Fire Department', state: 'IL',
  title: 'Portable defibrillators', sourceType: 'Purchase order / revision',
  amount: 0, vendor: 'Source Vendor', publishedDay: '2026-01-05', fiscalYear: null,
  deadlineLocal: null, description: null, periodStart: null, periodEnd: null,
  contractRevision: '01', sourceUrl: 'https://data.cityofchicago.org/',
};

test('procurement follows buyer or issuer identity and preserves separate revisions', () => {
  const revision = { ...purchase, key: 'chicago:123:02', contractRevision: '02' };
  const vendor: ResearchCandidate = { ...purchase, role: 'supplier', source: 'federal-contracts' };
  const sameNameWrongState = { ...purchase, state: 'NY' };
  const unrelated = { ...purchase, organization: 'North Chicago Fire Department' };
  assert.deepEqual(providerPurchases([purchase, purchase, revision, vendor, sameNameWrongState, unrelated], 'FDID:IL:CS931'), [purchase, revision]);
  assert.deepEqual(providerPurchases([purchase], 'FDID:IL:LA312'), []);
  assert.deepEqual(providerPurchases([purchase, { ...purchase, amount: 10 }], 'FDID:IL:CS931'), []);
});

test('shared source values preserve zero, native identity, terms, and documentary scope', () => {
  const row = {...purchase, amountNote: 'Reported order amount, no payment proof', periodStart: '2026-01-01', periodEnd: '2026-12-31', description: 'Published title detail', fiscalYear: 2026};
  const fields = Object.fromEntries(providerPurchaseSourceFields(row).map(f => [f.label, f.value]));
  assert.equal(fields['Published amount'], '$0.00');
  assert.equal(fields['Native record ID'], '123');
  assert.equal(fields['Revision'], '01');
  assert.equal(fields['Source role'], 'contracting-department');
  assert.equal(fields['Amount basis'], row.amountNote);
  assert.equal(fields['Reported term end'], row.periodEnd);
  const facts=providerPurchaseDiscoveryFacts([row], 'FDID:IL:CS931');
  assert.equal(facts.length, 1);
  assert.ok(facts[0].detail.includes(PURCHASE_SOURCE_LIMITATION));
  for (const field of providerPurchaseSourceFields(row)) assert.ok(facts[0].detail.includes(field.label + ': ' + field.value));
  assert.equal(facts[0].source.url, row.sourceUrl);
  assert.deepEqual(providerPurchaseDiscoveryFacts([row], 'FDID:IL:LA312'), []);
  assert.deepEqual(providerPurchaseSelection([row, {...row, amount: 10}], 'FDID:IL:CS931'), {records:[], conflicts:1});
});

test('coaching keeps requested native source fields and numeric zero with long documentary text',()=>{
 const row={...purchase,nativeId:'ORDER123456',description:'x'.repeat(3000),amount:0};
 const fact=providerPurchaseDiscoveryFacts([row],'FDID:IL:CS931')[0];
 assert.equal(fact.fields.find(f=>f.field==='amount')?.value,0);
 const text=serializeDiscoveryCoachFacts([fact],'What amount did ORDER123456 report?')[0];
 assert.match(text,/Native record ID: ORDER123456/);
 assert.match(text,/Published amount: 0/);
 assert.ok(text.length<=1800);
});
