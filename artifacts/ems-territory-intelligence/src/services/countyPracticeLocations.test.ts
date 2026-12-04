import test from 'node:test';
import assert from 'node:assert/strict';
import {retainedPracticeCounty} from './countyPracticeLocations';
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
