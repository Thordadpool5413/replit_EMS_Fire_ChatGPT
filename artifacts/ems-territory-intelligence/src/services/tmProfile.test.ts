import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMPTY_TM_PROFILE,
  outcomeRate,
  stableTmSnapshot,
  validateTmProfile,
  type TmProfileData,
} from './tmProfile';

const source = { sourceName: 'Synthetic report', sourceDate: '2026-01-10', sourceRecordId: 'synthetic-1' };

test('empty profile remains an explicit unknown state and validates', () => {
  assert.deepEqual(validateTmProfile(EMPTY_TM_PROFILE), []);
  assert.equal(EMPTY_TM_PROFILE.equipment.length, 0);
});

test('outcome rates require a valid period and positive denominator', () => {
  const row = {
    id: 'outcome-1',
    measure: 'Synthetic measure',
    cohort: 'all-eligible-cases',
    periodStart: '2025-01-01',
    periodEnd: '2025-12-31',
    numerator: 7,
    denominator: 10,
    source,
  };
  assert.equal(outcomeRate(row), 0.7);
  assert.equal(outcomeRate({ ...row, denominator: 0 }), null);
  assert.equal(outcomeRate({ ...row, numerator: 11 }), null);
  assert.equal(outcomeRate({ ...row, periodEnd: '2024-12-31' }), null);
});

test('unknown equipment replacement date cannot become an implicit date', () => {
  const profile: TmProfileData & { equipment: Array<TmProfileData['equipment'][number] & { replacementDate?: string }> } = {
    ...EMPTY_TM_PROFILE,
    equipment: [{
      id: 'equipment-1',
      model: 'Synthetic model',
      quantity: null,
      ownership: 'unknown' as const,
      deployment: 'unknown' as const,
      replacementDateStatus: 'unknown' as const,
      source,
    }],
  };
  assert.deepEqual(validateTmProfile(profile), []);
  profile.equipment[0].replacementDate = '2027-01-01';
  assert.ok(validateTmProfile(profile).length > 0);
});

test('a later source can confirm a replacement date that occurred earlier', () => {
  const profile: TmProfileData = {
    ...EMPTY_TM_PROFILE,
    equipment: [{
      id: 'equipment-2',
      model: 'Synthetic model',
      quantity: 1,
      ownership: 'unknown',
      deployment: 'unknown',
      replacementDateStatus: 'confirmed',
      replacementDate: '2025-06-15',
      source,
    }],
  };
  assert.deepEqual(validateTmProfile(profile), []);
});

test('stable snapshots ignore object key order but preserve array ordering', () => {
  assert.equal(stableTmSnapshot({ b: 2, a: 1 }), stableTmSnapshot({ a: 1, b: 2 }));
  assert.notEqual(stableTmSnapshot([{ a: 1 }, { a: 2 }]), stableTmSnapshot([{ a: 2 }, { a: 1 }]));
  assert.equal(stableTmSnapshot({ omitted: undefined, list: [undefined] }), '{"list":[null]}');
});

test('extra profile keys are surfaced as invalid data', () => {
  assert.ok(validateTmProfile({ ...EMPTY_TM_PROFILE, patientRecords: [] }).length > 0);
});
