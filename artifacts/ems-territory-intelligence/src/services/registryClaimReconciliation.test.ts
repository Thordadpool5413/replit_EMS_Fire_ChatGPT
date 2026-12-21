import test from 'node:test';
import assert from 'node:assert/strict';
import type {Agency} from '../types';
import {createReviewedRegistryAssociation,confirmedRegistryKey,findRegistryIdentityAccounts,findRegistryAccountCandidates,registryAccountId,registryClaims,type RegistryIdentity} from './registryAccountLink';
import {eligiblePriorityAccounts} from './reviewedAccountPriorities';
import {auditLoadedProviderIdentities} from './providerIdentityAudit';
import {validateMassachusettsRoster,massachusettsRegistryIdentity} from './massachusettsEmsRoster';
import {readFileSync} from 'node:fs';
const identity:RegistryIdentity={sourceName:'USFA NFDR',identifier:'00123',stateCode:'FL',name:'Fixture',sourceUrl:'https://apps.usfa.fema.gov/registry/search',retrievedAt:'2026-11-25'};
const a={id:'a',name:'Fixture',stateCode:'FL',city:'Town',registryIdentity:identity} as Agency;
const b={id:'b',name:'Other',stateCode:'FL',city:'Other'} as Agency;
const association=createReviewedRegistryAssociation(identity,b,'Fixture review',[]);
test('exact record and field agreement is required, malformed claims remain duplicate review candidates',()=>{
 assert.equal(confirmedRegistryKey(association,'FL'),'FDID:FL:00123');
 assert.equal(findRegistryIdentityAccounts(identity,[{...b,sourceRecordAssociations:[association]}]).length,1);
 for(const s of [{...association,sourceRecordId:'FL:00999'},{...association,sourceUrl:'https://example.org'},{...association,sourceFields:{...association.sourceFields,stateCode:'GA'}},{...association,sourceFields:{...association.sourceFields,fdid:'00999'}}]){
  const candidate={...b,sourceRecordAssociations:[s]};
  assert.equal(findRegistryIdentityAccounts(identity,[candidate]).length,0);
  assert.equal(findRegistryAccountCandidates(identity,[candidate]).length,1);
  assert.throws(()=>createReviewedRegistryAssociation(identity,a,'Fixture review',[candidate]));
 }
});
test('a reviewed claim on another account blocks loaded-account command eligibility without merging',()=>{
 const duplicate={...b,sourceRecordAssociations:[association]};
 assert.equal(eligiblePriorityAccounts([a,duplicate]).length,0);
 assert.equal(eligiblePriorityAccounts([a,{...duplicate,stateCode:'GA',sourceRecordAssociations:[]}]).length,1);
 const other=createReviewedRegistryAssociation({...identity,identifier:'00999'},b,'Fixture review',[]);
 const conflicted={...a,sourceRecordAssociations:[other]};
 assert.deepEqual(registryClaims(conflicted).conflicts,[['FDID:FL:00123','FDID:FL:00999']]);
 assert.equal(eligiblePriorityAccounts([conflicted]).length,0);
 assert.equal(auditLoadedProviderIdentities([conflicted]).conflictingSourceClaims.length,1);
 assert.equal(auditLoadedProviderIdentities([{...a,sourceRecordAssociations:[{...association,sourceUrl:'https://example.org'}]}]).invalidReviewedClaims.length,1);
});
test('Massachusetts public-license associations retain an exact source and state-scoped license key',()=>{
 const roster=validateMassachusettsRoster(JSON.parse(readFileSync(new URL('../../public/registry/state-ems/MA.json',import.meta.url),'utf8')));
 const identity=massachusettsRegistryIdentity(roster,roster.records[0]);
 const association=createReviewedRegistryAssociation(identity,{...b,stateCode:'MA'},'Reviewed Massachusetts source listing',[]);
 assert.equal(confirmedRegistryKey(association,'MA'),'STATE-EMS:MA:license:'+identity.identifier);
 assert.equal(confirmedRegistryKey({...association,sourceFields:{...association.sourceFields,headquartersState:'RI'}},'MA'),undefined);
 assert.equal(confirmedRegistryKey({...association,sourceUrl:'https://example.org'},'MA'),undefined);
});
test('Massachusetts public crosswalks do not silently attach or merge saved accounts',()=>{
 const roster=validateMassachusettsRoster(JSON.parse(readFileSync(new URL('../../public/registry/state-ems/MA.json',import.meta.url),'utf8')));
 const row=roster.records.find(r=>r.identifier==='AMB-3219')!;
 const license=massachusettsRegistryIdentity(roster,row);
 const fire:Agency={id:'fire',name:'Cambridge Fire Department',stateCode:'MA',registryIdentity:{sourceName:'USFA NFDR',identifier:'17049',stateCode:'MA',name:'Cambridge Fire Department',sourceUrl:'https://apps.usfa.fema.gov/registry/search',retrievedAt:roster.retrievedAt}} as Agency;
 assert.equal(findRegistryIdentityAccounts(license,[fire]).length,0);
 assert.notEqual(registryAccountId(license),registryAccountId(fire.registryIdentity!));
 const reviewed=createReviewedRegistryAssociation(license,fire,'Exact Massachusetts license and FDID record review',[fire]);
 assert.equal(findRegistryIdentityAccounts(license,[{...fire,sourceRecordAssociations:[reviewed]}]).length,1);
});
