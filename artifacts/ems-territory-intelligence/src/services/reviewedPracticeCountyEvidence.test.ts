import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import reviewed from '../data/reviewedPracticeCountyEvidence.json';
import {retainedPracticeCounty} from './countyPracticeLocations';
describe('Authoritative practice geography',()=>{
 for(const [key,r] of Object.entries(reviewed)){
  const states=new Map([[r.county,r.address.state]]),names={[r.county]:'Test county'};
  it('accepts only the retained source row '+r.sourceRow,()=>{
   assert.deepEqual(retainedPracticeCounty(r.address,undefined,{}, {},states,names,key,r.sourceRow),{county:r.county,countyBasis:'Reviewed authoritative base address',countyEvidence:r.evidence});
   assert.equal(retainedPracticeCounty(r.address,undefined,{}, {},states,names),undefined);
   assert.throws(()=>retainedPracticeCounty({...r.address,street:'Changed'},undefined,{}, {},states,names,key,r.sourceRow));
   assert.throws(()=>retainedPracticeCounty(r.address,undefined,{}, {},states,names,key,r.sourceRow+1));
   assert.equal(retainedPracticeCounty(r.address,r.county,{}, {},states,names,key,r.sourceRow)?.countyBasis,'Census street-range match');
   assert.throws(()=>retainedPracticeCounty(r.address,undefined,{}, {},new Map(),names,key,r.sourceRow));
  });
 }
});
