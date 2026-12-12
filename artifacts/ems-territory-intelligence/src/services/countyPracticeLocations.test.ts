import test from 'node:test';
import assert from 'node:assert/strict';
import {retainedPracticeCounty,retainedContactCounty,type RetainedContactLocality} from './countyPracticeLocations';
const address={state:'FL',city:'Example City',zip:'12345-6789'};
const countyState=new Map([['12001','FL'],['12003','FL'],['13001','GA']]);
const names={'12001':'First','12003':'Second','13001':'Other'};
const local={'FL:examplecity:12345':'12003'};
test('recovers only an exact state, normalized city and ZIP locality association',()=>{
  assert.deepEqual(retainedPracticeCounty(address,undefined,{},local,countyState,names),{county:'12003',countyBasis:'USGS and Census locality match'});
  for(const a of [{...address,city:'Another City'},{...address,state:'GA'},{...address,zip:'12346'}])
    assert.equal(retainedPracticeCounty(a,undefined,{},local,countyState,names),undefined);
});
test('does not override street or ZIP evidence or repair contradictory geography by guessing',()=>{
  assert.deepEqual(retainedPracticeCounty(address,'12001',{'12345':'12003'},local,countyState,names),{county:'12001',countyBasis:'Census street-range match'});
  assert.deepEqual(retainedPracticeCounty(address,undefined,{'12345':'12001'},local,countyState,names),{county:'12001',countyBasis:'Census 2020 ZIP area'});
  assert.equal(retainedPracticeCounty(address,'13001',{},local,countyState,names),undefined);
  assert.equal(retainedPracticeCounty(address,undefined,{}, {'FL:examplecity:12345':'13001'},countyState,names),undefined);
  assert.equal(retainedPracticeCounty(address,undefined,{},local,countyState,{}),undefined);
});

test('archived contact locality delivers source county independently, with role and evidence preserved',()=>{
 const hq:RetainedContactLocality={...address,role:'usfa-headquarters'};
 const practice:RetainedContactLocality={...address,role:'nppes-business-practice'};
 assert.deepEqual(retainedContactCounty(hq,'FL',{'12345':'12003'},local,countyState,names),
   {county:'12003',countyBasis:'USFA reported headquarters locality; Census 2020 ZIP area'});
 assert.deepEqual(retainedContactCounty(practice,'FL',{},local,countyState,names),
   {county:'12003',countyBasis:'NPPES reported business practice locality; USGS and Census locality match'});
 assert.deepEqual(retainedContactCounty({...practice,zip:'123456789'},'FL',{'12345':'12003'},local,countyState,names),
   {county:'12003',countyBasis:'NPPES reported business practice locality; Census 2020 ZIP area'});
 for(const invalid of [undefined,{...hq,state:'GA'},{...hq,city:''},{...hq,zip:'12345-invalid'},{...hq,zip:'1234'}])
   assert.equal(retainedContactCounty(invalid,'FL',{'12345':'12003'},local,countyState,names),undefined);
 assert.equal(retainedContactCounty(hq,'FL',{'12345':'12001'},local,countyState,names),undefined);
 assert.equal(retainedContactCounty(hq,'FL',{'12345':'13001'},{},countyState,names),undefined);
 assert.equal(retainedContactCounty(hq,'FL',{},local,countyState,{}),undefined);
 assert.equal(retainedContactCounty(hq,'FL',{}, {},countyState,names),undefined);
});
