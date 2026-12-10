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

test('all eighteen December 9 award reviews resolve against the actual retained canonical directory, not self-authored fixture identities',async()=>{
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
  assert.equal(links.length,18);
  for(const state of ['FL','ID','VA']){
   const selected=links.filter(link=>link.recordId.startsWith(state+':'));
   const identities:{key:string;name:string}[]=[];
   const records=stateEmsAwardRecords.filter(row=>selected.some(link=>link.recordId===row.recordId));
   assert.equal(records.length,selected.length);
   for(const link of selected){
    const npi=link.providerKey.startsWith('NPI:');
    const fire=link.providerKey.startsWith('FDID:');
    const ref:ProviderProfileRef={state,source:npi||fire?'registry':'state-ems',id:npi?'nppes:'+link.providerKey.slice(4):fire?'usfa:'+link.providerKey.slice(5):link.providerKey.split(':').at(-1)!};
    assert.deepEqual(departmentProfile(ref),ref,'Canonical identity changed: '+link.providerKey);
    assert.equal(profileSourceKey(ref),link.providerKey);
    if(fire){
     const directory=await loadSourceDirectoryState(state);
     assert.equal(directory.filter(row=>row[0]===ref.id&&row[2]===link.providerName).length,1,'Missing or duplicate exact fire identity: '+link.providerKey);
    }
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
   const result=resolveStateEmsAwards(state,[...new Map(identities.map(r=>[r.key,r])).values()],records,selected);
   assert.deepEqual(result.candidates,[]);
   assert.equal(result.counters.attached,selected.length);
   for(const link of selected)assert.ok(result.byProvider[link.providerKey]?.some(row=>row.evidenceId===link.recordId));
  }
 }finally{globalThis.fetch=original;}
});

// Exact row purpose and independent recipient review must survive the original award loader.
test('second Virginia equipment review batch preserves exact native award purpose and funding grain',()=>{
 const expected=[["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:RA-C04/06-26:item-1","FDID:VA:15703","2 Monitor Defibrillator",54871.17],["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:BR-C04/06-26:item-1","NPI:1437215704","1 Lucas 3",9999.12],["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:CS-C03/06-26:item-1","NPI:1912203019","3 Zoll Zenix Monitor/Defib",80010.9],["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:SC-C01/06-26:item-2","NPI:1396035747","1 ZOLL X Series Monitor",21212.76],["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:TJ-C03/06-26:item-1","FDID:VA:10900","5 Mechanical Ventilators",42286.5],["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:CR-C01/06-26:item-1","FDID:VA:73000","2 Zoll Zenix Monitor/Defibrillat",56704.75],["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:SC-C03/06-26:item-1","NPI:1093765976","2 Zoll Zenix cardiac monitors",53419],["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:WV-C02/06-26:item-1","FDID:VA:77500","2 Zoll Zenix Monitor",51413.5],["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:TI-C01/06-26:item-1","FDID:VA:80000","5 Lifepak 35",140849.8],["VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409:MT-C05/06-26:item-1","FDID:VA:17303","2 LUCAS Chest Compression System",20562.3]] as const;
 for(const [id,key,purpose,amount] of expected){
  const row=stateEmsAwardRecords.find(r=>r.recordId===id)!;
  const link=allReviewedStateAwardLinks.find(r=>r.recordId===id)!;
  assert.ok(row&&link);assert.equal(row.purpose,purpose);assert.equal(row.reportedAward,amount);assert.equal(link.providerKey,key);
  assert.ok(link.evidenceUrls.includes(row.sourceUrl+'#page='+row.page));
  const result=resolveStateEmsAwards('VA',[{key,name:link.providerName}],[row],[link]);
  assert.equal(result.counters.attached,1);assert.equal(result.byProvider[key][0].evidenceId,id);
  assert.equal(result.byProvider[key][0].equipmentSource?.text,purpose);
 }
});
