import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewedMoRosterLinks,reviewedMoRosterRoleId,sameReviewedRosterStreet,validReviewedMoRosterLink} from './reviewedMoRosterLinks';
import {findProviderEvidenceByConfirmedKeys} from '../data/providerProfileEvidence';
import {departmentProfile} from './departmentIdentity';
test('nine reviewed roster roles map to existing canonical ambulance profiles, not physician NPIs',()=>{
 assert.equal(reviewedMoRosterLinks.length,9);
 for(const row of reviewedMoRosterLinks){
  assert.ok(validReviewedMoRosterLink(row),row.registryKey);
  assert.deepEqual(departmentProfile({state:'MO',source:'registry',id:'nppes:'+row.nppes.npi}),{state:'MO',source:'registry',id:'nppes:'+row.nppes.npi});
  const evidence=findProviderEvidenceByConfirmedKeys([row.registryKey]);
  const roles=evidence?.medicalOversight?.filter(role=>role.id===reviewedMoRosterRoleId(row))??[];
  assert.equal(roles.length,1);
  assert.equal(roles[0].person.name,row.person);
  assert.equal(roles[0].person.npi,undefined);
  assert.ok(roles[0].corroboration.some(s=>s.url===row.nppes.sourceUrl));
 }
});
test('normalization does not erase conflicting civic numbers, street suffixes, state or organization',()=>{
 assert.equal(sameReviewedRosterStreet('1206 Medic Drive','1206 MEDIC'),true);
 assert.equal(sameReviewedRosterStreet("6707 St Luke's Church Road",'6707 SAINT LUKES CHURCH RD'),true);
 assert.equal(sameReviewedRosterStreet('100 Main Road','100 Main Street'),false);
 assert.equal(sameReviewedRosterStreet('111 S McCune Street','115 SOUTH MCCUNE STREET'),false);
 assert.equal(sameReviewedRosterStreet('100 N Main','100 S Main'),false);
 const row=reviewedMoRosterLinks[0];
 assert.equal(validReviewedMoRosterLink({...row,nppes:{...row.nppes,practiceState:'KS'}}),false);
 assert.equal(validReviewedMoRosterLink({...row,nppes:{...row.nppes,organizationName:'Unrelated Ambulance District'}}),false);
 assert.equal(validReviewedMoRosterLink({...row,nppes:{...row.nppes,enumerationType:'individual'}}),false);
});
