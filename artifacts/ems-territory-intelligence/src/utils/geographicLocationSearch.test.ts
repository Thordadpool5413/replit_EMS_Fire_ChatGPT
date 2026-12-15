import test from 'node:test';
import assert from 'node:assert/strict';
import {createGeographicLocationIndex} from './geographicLocationSearch';
const counties = [
  {countyFips:'51059',countyName:'Fairfax County',stateCode:'VA',stateName:'Virginia',cities:['Fairfax'],primaryZipCodes:['22030'],population:null,annualEmergencyTransports:null},
  {countyFips:'51600',countyName:'Fairfax city',stateCode:'VA',stateName:'Virginia',cities:['Fairfax'],primaryZipCodes:['22030','22031'],annualEmergencyTransports:0},
  {countyFips:'09110',countyName:'Capitol Planning Region',stateCode:'CT',stateName:'Connecticut',cities:['Hartford'],cityRecords:[{name:'Hartford',zipCode:'06103'}]},
  {countyFips:'01001',countyName:'Autauga County',stateCode:'AL',stateName:'Alabama'},
];
const make=()=>createGeographicLocationIndex(counties,[
 {zipCode:'06104',stateCode:'CT',fipsCounty:'09110'},
 {zipCode:'06105',stateCode:'VA',fipsCounty:'09110'},
 {zipCode:'06106',stateCode:'CT',fipsCounty:'09003'},
]);
test('geographic navigation is independent of unavailable and zero operational metrics',()=>{
 const x=make();
 for(const c of counties){const rows=x.search('fips:'+c.countyFips);assert.equal(rows.length,1);assert.equal(rows[0].fipsCounty,c.countyFips);assert.equal(rows[0].kind,'county');assert.equal(rows[0].zipCode,'');}
 assert.equal(x.search('Autauga')[0].county,'Autauga County');
 assert.equal(x.lookupZip('06103')?.fipsCounty,'09110');
 assert.equal(x.lookupZip('06104-1234')?.fipsCounty,'09110');
 assert.equal(x.lookupZip('06103')?.city,'');
 assert(!('annualEmergencyTransports' in x.lookupZip('06103')!));
 assert(!('latitude' in x.lookupZip('06103')!));
});
test('ambiguous ZIP and independent cities preserve every distinct county FIPS',()=>{
 const x=make();
 assert.equal(x.lookupZip('22030'),undefined);
 assert.deepEqual(x.search('22030',1).map(r=>r.fipsCounty),['51059','51600']);
 assert.deepEqual(x.search('Fairfax').filter(r=>r.kind==='city').map(r=>r.fipsCounty),['51059','51600']);
 assert.equal(x.search('fips:51600')[0].county,'Fairfax city');
 assert.equal(x.forState('VA').filter(r=>r.zipCode==='22030').length,2);
});
test('unknown or invalid locations never select a substitute county, ZIP or provider',()=>{
 const x=make();
 for(const q of ['06105','06106','06199','06103x','00000','fips:09003','Nowhere'])assert.equal(x.search(q).length,0,q);
 assert.equal(x.lookupZip('061'),undefined);
 assert.equal(x.lookupZip('06103x'),undefined);
 assert.equal(x.forState('ZZ').length,0);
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
