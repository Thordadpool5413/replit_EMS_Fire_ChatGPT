import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveFemaPublicAssistanceAwards, type FemaPublicAssistanceRow } from './femaPublicAssistance';
import type { DirectoryProvider } from './providerCatalog';
import { fundingEvidenceMetadata } from './fundingEvidenceDisplay';
import { discoveryFacts } from './discoveryEvidence';
import { providerTransactionRelationships } from './providerTransactionRelationships';
import { purchasingLifecycleFacts } from './purchasingLifecycleResolution';
import mapping from '../../../../DATA_DISPLAY_MAPPING.json';

const provider = (name: string, id: string, state = 'FL'): DirectoryProvider => ({
  ref: { source: 'registry', state, id },
  name,
  city: 'Example',
  zip: '32000',
  county: '12009',
  kind: 'fire',
});

const row = (overrides: Partial<FemaPublicAssistanceRow> = {}): FemaPublicAssistanceRow => ({
  id: 'nonpersistent-source-id',
  applicantId: '071-12345-00',
  applicantName: 'Brevard County Fire Rescue',
  stateAbbreviation: 'FL',
  county: 'Brevard County',
  projectTitle: 'Station 4 apparatus and equipment repairs',
  damageCategoryCode: 'E - Buildings and Equipment',
  disasterNumber: 4834,
  pwNumber: 112,
  versionNumber: 2,
  dateObligated: '2026-03-18T00:00:00.000Z',
  federalShareObligated: 125000.25,
  fundingStatus: 'O',
  eligibilityStatus: 'E',
  paCloseoutStatus: 'O',
  ...overrides,
});

const edition = (records: FemaPublicAssistanceRow[]) => ({
  retrievedAt: '2026-11-30T18:00:00.000Z',
  records,
});

test('maps an exact unique same-state applicant to the canonical provider and preserves scope', () => {
  const result = resolveFemaPublicAssistanceAwards(
    'FL',
    [provider('Brevard County Fire Rescue', 'FL:19182')],
    edition([row()]),
  );
  assert.equal(result.counters.attachedRows, 1);
  assert.equal(result.counters.profileCount, 1);
  const [evidence] = Object.values(result.byProvider)[0];
  assert.equal(evidence.recipient, 'Brevard County Fire Rescue');
  assert.equal(evidence.reportedCounty, 'Brevard County');
  assert.equal(evidence.amount, 125000.25);
  assert.equal(evidence.status, 'Awarded');
  assert.equal(evidence.source.date, '2026-03-18');
  assert.match(evidence.basis, /not itemized equipment ownership/);
  assert.match(evidence.basis, /not a provider service-area claim/);
  assert.match(evidence.source.url, /PublicAssistanceGrantAwardActivities/);
  assert.match(decodeURIComponent(evidence.source.url), /applicantId eq '071-12345-00'/);
});

test('does not attach a name match from a different state', () => {
  const result = resolveFemaPublicAssistanceAwards(
    'FL',
    [provider('Brevard County Fire Rescue', 'FL:19182', 'GA')],
    edition([row()]),
  );
  assert.equal(result.counters.attachedRows, 0);
  assert.equal(result.counters.unmatchedRows, 1);
});

test('keeps ambiguous same-name organizations unattached', () => {
  const result = resolveFemaPublicAssistanceAwards(
    'FL',
    [
      provider('Brevard County Fire Rescue', 'FL:19182'),
      provider('Brevard County Fire Rescue', 'FL:19183'),
    ],
    edition([row()]),
  );
  assert.equal(result.counters.ambiguousRows, 1);
  assert.equal(result.counters.attachedRows, 0);
});

test('excludes unapproved, ineligible, and non-equipment project rows', () => {
  const rows = [
    row({ eligibilityStatus: 'P' }),
    row({ fundingStatus: 'N' }),
    row({ damageCategoryCode: 'B - Emergency Protective Measures' }),
    row({ fundingStatus: 'S' }),
  ];
  const result = resolveFemaPublicAssistanceAwards(
    'FL',
    [provider('Brevard County Fire Rescue', 'FL:19182')],
    edition(rows),
  );
  assert.equal(result.counters.sourceRows, 4);
  assert.equal(result.counters.eligibleAndObligatedRows, 0);
  assert.ok(result.dispositions.every(r=>r.status==='outside_eligible_scope'));
  assert.equal(result.counters.attachedRows, 0);
});

test('preserves negative de-obligations without treating revisions as cumulative', () => {
  const first = row({ federalShareObligated: 125000.25 });
  const adjustment = row({
    id: 'another-source-id',
    versionNumber: 3,
    dateObligated: '2026-05-18T00:00:00.000Z',
    federalShareObligated: -2500,
  });
  const result = resolveFemaPublicAssistanceAwards(
    'FL',
    [provider('Brevard County Fire Rescue', 'FL:19182')],
    edition([first, adjustment]),
  );
  const observations = Object.values(result.byProvider)[0];
  assert.deepEqual(observations.map(item => item.amount), [125000.25, -2500]);
  assert.deepEqual(observations.map(item => item.status), ['Awarded', 'De-obligation']);
  assert.equal(observations[0].transactionId, observations[1].transactionId);
  assert.notEqual(observations[0].evidenceId, observations[1].evidenceId);
  assert.match(observations[1].amountBasis!, /negative amount is a de-obligation/);
  assert.match(observations[0].evidenceId!, /071-12345-00:DR4834:PW112:v2/);
  assert.doesNotMatch(observations[0].evidenceId!, /nonpersistent-source-id/);
});

test('retains funding, revisions and Discovery without creating purchasing evidence from a worksheet', () => {
  const result = resolveFemaPublicAssistanceAwards(
    'FL',
    [provider('Brevard County Fire Rescue', 'usfa:FL:19182')],
    edition([row(), row({ versionNumber: 3, federalShareObligated: -2500 })]),
  );
  const funding = result.byProvider['FDID:FL:19182'];
  const evidence = { registryKey: 'FDID:FL:19182', registryName: 'Brevard County Fire Rescue', funding };
  assert.equal(funding.length, 2);
  assert.deepEqual(providerTransactionRelationships(evidence), [{
    transactionId: 'FEMA-PA-DR4834-PW112', procurement: [], funding,
  }]);
  assert.deepEqual(purchasingLifecycleFacts(evidence, '2026-12-06'), []);
  const facts = discoveryFacts(evidence);
  assert.deepEqual(facts.map(fact => fact.topic), ['Funding', 'Funding']);
  assert.ok(facts.some(fact => fact.detail.includes('De-obligation')));
});

test('deduplicates identical project-version observations across query terms', () => {
  const result = resolveFemaPublicAssistanceAwards(
    'FL',
    [provider('Brevard County Fire Rescue', 'FL:19182')],
    edition([row(), row()]),
  );
  assert.equal(result.counters.attachedRows, 1);
  assert.deepEqual(result.dispositions.map(r=>r.status),['linked','duplicate_observation']);
  assert.equal(result.dispositions[0].evidenceId,result.dispositions[1].evidenceId);
});

test('renders FEMA applicant geography and project scope without state-grant assumptions', () => {
  const result = resolveFemaPublicAssistanceAwards(
    'FL',
    [provider('Brevard County Fire Rescue', 'FL:19182')],
    edition([row()]),
  );
  const evidence = Object.values(result.byProvider)[0][0];
  const fields = fundingEvidenceMetadata(evidence, new Intl.NumberFormat('en-US'));
  assert.ok(fields.some(([label, value]) => label === 'FEMA-reported applicant jurisdiction' && value === 'Brevard County'));
  assert.ok(fields.some(([label]) => label === 'Project worksheet'));
  assert.ok(fields.some(([label]) => label === 'Source checked'));
  assert.ok(!fields.some(([label]) => label === 'State award' || label === 'Grantee match'));
  assert.match(evidence.basis, /completed purchase, payment, delivery/);
});

test('funding mapping defines and routes every displayed FEMA field', () => {
  const funding = mapping.categories.funding;
  const source = mapping.publicSourceEditions['fema-public-assistance-category-e'];
  assert.deepEqual(funding.fieldDefinitions.map(field => field.id), funding.fields);
  assert.equal(mapping.factSections.funding, 'equipment');
  assert.equal(funding.secondarySections.includes('grants'), true);
  assert.match(source.backend, /loadDepartmentBrief/);
  assert.match(source.public, /ProviderEquipmentFunding and DepartmentAwardLedger/);
  assert.match(source.saved, /saved profile/);
  assert.ok(source.verification.includes('src/services/femaPublicAssistance.test.ts'));
});

test('recovers an ambiguous applicant using an exact retained applicant ID and jurisdiction anchor',()=>{
 const a=provider('Example Fire Department','usfa:FL:12345');
 a.aliases=['Shared Fire Department'];
 const b=provider('Shared Fire Department','usfa:FL:54321');
 const records=[row({id:'anchor',applicantName:a.name}),row({id:'ambiguous',applicantName:b.name,pwNumber:113})];
 const result=resolveFemaPublicAssistanceAwards('FL',[a,b],edition(records));
 assert.equal(result.counters.attachedRows,2);
 assert.equal(Object.keys(result.byProvider).length,1);
 assert.equal(result.dispositions[1].reason,'same_applicant_id_jurisdiction_and_exact_name_candidate');
 assert.match(Object.values(result.byProvider)[0][1].basis,/corroborated by another retained eligible project/);
});
test('withholds different jurisdictions, unmatched names and conflicting applicant anchors',()=>{
 const a=provider('Example Fire Department','usfa:FL:12345');
 a.aliases=['Shared Fire Department'];
 const b=provider('Other Fire Department','usfa:FL:54321');
 b.aliases=['Shared Fire Department'];
 const anchor=row({id:'anchor',applicantName:a.name});
 const ambiguous=row({id:'ambiguous',applicantName:'Shared Fire Department',pwNumber:113});
 const differentCounty={...ambiguous,county:'Other County'};
 assert.equal(resolveFemaPublicAssistanceAwards('FL',[a,b],edition([anchor,differentCounty])).dispositions[1].status,'ambiguous');
 const unknown={...ambiguous,applicantName:'City of Example'};
 assert.equal(resolveFemaPublicAssistanceAwards('FL',[a,b],edition([anchor,unknown])).dispositions[1].status,'unmatched');
 const competing=row({id:'competing',applicantName:b.name,pwNumber:114});
 assert.equal(resolveFemaPublicAssistanceAwards('FL',[a,b],edition([anchor,ambiguous,competing])).dispositions[1].status,'ambiguous');
});
