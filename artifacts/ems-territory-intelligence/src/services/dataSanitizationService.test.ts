import assert from 'node:assert/strict';
import test from 'node:test';
import { dataSanitizationService as sanitizer } from './dataSanitizationService';

test('Names ending in Hammock survive the sample-name filter', () => {
  for (const [id, name] of [
    ['synthetic-dept', 'Example Hammock Fire Rescue'],
    ['synthetic-license', 'Example Hammock Fire Rescue District'],
  ]) {
    assert.equal(sanitizer.isMockOrTestAgency({ id, name, stateCode: 'FL' }), false, name);
  }
});

test('mock fire names and mock IDs stay blocked', () => {
  for (const name of ['Mock Fire', 'CITY MOCK FIRE DEPARTMENT', 'Mock Firehouse']) {
    assert.equal(sanitizer.isMockOrTestAgency({ id: 'agency-1', name, stateCode: 'FL' }), true, name);
  }
  assert.equal(sanitizer.isMockOrTestAgency({
    id: 'mock-1', name: 'Example Hammock Fire Rescue', stateCode: 'FL',
  }), true);
});
