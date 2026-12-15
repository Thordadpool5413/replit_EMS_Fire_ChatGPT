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
});

test('locality without a ZIP stays a locality; a unique ZIP never invents a city',()=>{
 const x=createGeographicLocationIndex([{countyFips:'09110',countyName:'Capitol Planning Region',stateCode:'CT',stateName:'Connecticut',cities:['New Town'],primaryZipCodes:['06103']}]);
 assert.equal(x.search('New Town')[0]?.zipCode,'');
 assert.equal(x.lookupZip('06103')?.city,'');
 assert.deepEqual(x.search('09110'),[]);
});
