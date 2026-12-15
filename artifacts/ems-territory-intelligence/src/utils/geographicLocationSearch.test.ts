import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGeographicLocationSearch } from './geographicLocationSearch.ts';

const search = createGeographicLocationSearch([
  {countyFips:'09110',countyName:'Capitol Planning Region',rawName:'Capitol',stateCode:'CT',stateName:'Connecticut',cities:['Hartford','New Town'],cityRecords:[{name:'Hartford',zipCode:'06103'},{name:'New Town',zipCode:''}]},
  {countyFips:'51059',countyName:'Fairfax County',rawName:'Fairfax',stateCode:'VA',stateName:'Virginia',primaryZipCodes:['22030','22031']},
  {countyFips:'51600',countyName:'Fairfax city',rawName:'Fairfax',stateCode:'VA',stateName:'Virginia',primaryZipCodes:['22030']},
], [{fipsCounty:'09110',stateCode:'CT',city:'Hartford',zipCode:'06103'}]);

test('geography is searchable without any operational or planning inputs', () => {
  assert.equal(search.lookupZip('06103')?.fipsCounty, '09110');
  assert.equal(search.search('Capitol Planning Region')[0]?.fipsCounty, '09110');
  assert.equal(search.search('New Town')[0]?.zipCode, null);
  assert.equal(search.lookupZip('22031')?.city, null);
});
test('ambiguous ZIP and independent city candidates are not collapsed', () => {
  assert.equal(search.lookupZip('22030'), undefined);
  assert.deepEqual(search.search('22030').map(r=>r.fipsCounty), ['51059','51600']);
  assert.equal(search.search('Fairfax').length, 2);
  assert.equal(search.forState('VA').length, 3);
});
test('unknown or malformed ZIP is not treated as a county FIPS or prefix', () => {
  assert.equal(search.lookupZip('06199'), undefined);
  assert.equal(search.lookupZip('06103xyz'), undefined);
  assert.deepEqual(search.search('09110'), []);
});
