import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPhysicianCandidateCoverage} from './physicianCandidateCoverage';
import {physicianCandidateCount,validatePhysicianCandidateCoverage} from '../src/services/physicianCandidateCoverage';
test('candidate count projection preserves source geography without person identity or affiliation',()=>{
 const observedOn='2026-12-02',row={state:'WI',observedOn,identityStatus:'candidate_pending_independent_license_and_affiliation_corroboration',registryName:'Fixture private name',npi:'0000000000',registryLicense:'private license',sourceUrl:'https://example.invalid/private-id'};
 const result=buildPhysicianCandidateCoverage({observedOn,rows:[row,{...row,state:'MN'},row]});
 assert.equal(result.candidateRows,3);
 assert.equal(physicianCandidateCount(result,'WI'),2);
 assert.equal(physicianCandidateCount(result,'FL'),0);
 assert.equal(physicianCandidateCount(result,'WI','55001'),undefined);
 const serialized=JSON.stringify(result);
 for(const forbidden of ['Fixture private name','0000000000','private license','private-id','registryName','npi','sourceUrl'])assert.ok(!serialized.includes(forbidden));
 assert.throws(()=>validatePhysicianCandidateCoverage({...result,states:{WI:99}}));
 assert.throws(()=>validatePhysicianCandidateCoverage({...result,rawRows:[row]}));
 assert.throws(()=>buildPhysicianCandidateCoverage({observedOn,rows:[{...row,identityStatus:'verified'}]}));
});
