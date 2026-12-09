import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadSourceDirectoryState} from './nationalSourceDirectory';
import {loadPublicProviderProfile} from './publicProviderProfile';
import {loadNpiDetails} from './providerRegistryDetails';
import {departmentProfile,profileSourceKey} from './departmentIdentity';
import {allReviewedStateAwardLinks,resolveStateEmsAwards,stateEmsAwardRecords} from './stateEmsAwards';
import {isAgencyOperator,isReviewedNamedRescueOperator,hasProviderServiceName} from './providerServiceName';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';

test('individually reviewed rescue operator does not broaden name-only provider eligibility',()=>{
 const name='WASHINGTON COUNTY LIFE SAVING CREW INC',npi='1295723658';
 assert.equal(hasProviderServiceName(name),false);
 assert.equal(isReviewedNamedRescueOperator('VA',npi,name),true);
 assert.equal(isReviewedNamedRescueOperator('FL',npi,name),false);
 assert.equal(isReviewedNamedRescueOperator('VA','1699812495',name),false);
 assert.equal(isReviewedNamedRescueOperator('VA',npi,'WASHINGTON COUNTY VIRGINIA'),false);
 const native={sourceName:'NPPES',stateCode:'VA',identifier:npi,name};
 assert.equal(isAgencyOperator({name,registryIdentity:native}),true);
 assert.equal(isAgencyOperator({name,registryIdentity:{...native,identifier:'1699812495'}}),false);
 assert.equal(isAgencyOperator({name,registryIdentity:{...native,deactivatedAt:'2026-01-01'}}),false);
 assert.equal(isAgencyOperator({name,registryIdentity:{...native,name:'Different organization'}}),false);
 assert.equal(isAgencyOperator({name,registryIdentity:{sourceName:'NPPES'}}),false);
});

test('all eight December 9 award reviews resolve against the actual retained canonical directory, not self-authored fixture identities',async()=>{
 const original=globalThis.fetch,root=new URL('../../public/',import.meta.url);
 globalThis.fetch=async input=>{
  const url=new URL(String(input),'https://build.local');
  assert.equal(url.origin,'https://build.local');
  const file=new URL('.'+url.pathname,root);
  assert.ok(file.href.startsWith(root.href));
  try{return new Response(await readFile(file));}
  catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return new Response(null,{status:404});throw error;}
 };
 try{
  const links=allReviewedStateAwardLinks.filter(link=>link.reviewedOn==='2026-12-09');
  assert.equal(links.length,8);
  for(const state of ['FL','ID','VA']){
   const selected=links.filter(link=>link.recordId.startsWith(state+':'));
   const identities:{key:string;name:string}[]=[];
   const records=stateEmsAwardRecords.filter(row=>selected.some(link=>link.recordId===row.recordId));
   assert.equal(records.length,selected.length);
   for(const link of selected){
    const npi=link.providerKey.startsWith('NPI:');
    const ref:ProviderProfileRef={state,source:npi?'registry':'state-ems',id:npi?'nppes:'+link.providerKey.slice(4):link.providerKey.split(':').at(-1)!};
    assert.deepEqual(departmentProfile(ref),ref,'Canonical identity changed: '+link.providerKey);
    assert.equal(profileSourceKey(ref),link.providerKey);
    if(npi){
     const directory=await loadSourceDirectoryState(state);
     assert.equal(directory.filter(row=>row[0]===ref.id).length,1,'Missing or duplicate operating route: '+link.providerKey);
     const detail=(await loadNpiDetails(state)).get(link.providerKey.slice(4));
     assert.equal(detail?.legalName,link.providerName);
     assert.ok(detail?.taxonomies.some(code=>code.startsWith('3416')));
     assert.ok(!detail.deactivationDate||(detail.reactivationDate&&Date.parse(detail.reactivationDate)>Date.parse(detail.deactivationDate)));
    }
    const profile=await loadPublicProviderProfile(ref);
    assert.equal(profile?.name,link.providerName,'Canonical profile name: '+link.providerKey);
    assert.equal(profile?.stateCode,state);
    identities.push({key:link.providerKey,name:profile!.name});
   }
   const result=resolveStateEmsAwards(state,identities,records,selected);
   assert.deepEqual(result.candidates,[]);
   assert.equal(result.counters.attached,selected.length);
   for(const link of selected)assert.ok(result.byProvider[link.providerKey]?.some(row=>row.evidenceId===link.recordId));
  }
 }finally{globalThis.fetch=original;}
});
