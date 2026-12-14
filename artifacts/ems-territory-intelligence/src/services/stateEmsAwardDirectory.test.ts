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
import {canCreateRegistryAccount} from './registryAccountLink';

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

// The FY2027 unit fixture previously derived its "canonical" identities from the
// award review itself, hiding the actual source-directory exclusion.
test('Idaho FY2027 North Custer award resolves through the real retained operating directory and account contract',async()=>{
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
  const state='ID',npi='1871717272',name='NORTH CUSTER HOSPITAL DISTRICT';
  const id='ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-28';
  assert.equal(hasProviderServiceName(name),false);
  assert.equal(isReviewedNamedRescueOperator(state,npi,name),true);
  assert.equal(isReviewedNamedRescueOperator('VA',npi,name),false);
  assert.equal(isReviewedNamedRescueOperator(state,'1487764551',name),false);
  assert.equal(isReviewedNamedRescueOperator(state,npi,'OTHER HOSPITAL DISTRICT'),false);
  const detail=(await loadNpiDetails(state)).get(npi);
  assert.equal(detail?.legalName,name);
  assert.ok(detail?.taxonomies.includes('3416L0300X'));
  assert.ok(!detail?.deactivationDate || (!!detail.reactivationDate && Date.parse(detail.reactivationDate)>Date.parse(detail.deactivationDate)));
  const ref:ProviderProfileRef={state,source:'registry',id:'nppes:'+npi};
  const directory=await loadSourceDirectoryState(state);
  assert.equal(directory.filter(row=>row[0]===ref.id&&row[2]===name).length,1);
  assert.deepEqual(departmentProfile(ref),ref);
  const profile=await loadPublicProviderProfile(ref);
  assert.equal(profile?.name,name);
  assert.equal(profile?.kind,'EMS organization');
  assert.equal(profile?.stateCode,state);
  assert.ok(profile?.identity);
  const identity=profile!.identity!;
  assert.ok(canCreateRegistryAccount(identity));
  assert.ok(isAgencyOperator({name,registryIdentity:identity}));
  assert.equal(isAgencyOperator({name,registryIdentity:{...identity,identifier:'1487764551'}}),false);
  assert.equal(isAgencyOperator({name,registryIdentity:{...identity,deactivatedAt:'2026-01-01'}}),false);
  assert.equal(isAgencyOperator({name:'Other Hospital District',registryIdentity:identity}),false);
  assert.equal(canCreateRegistryAccount({...identity,name:'Other Hospital District'}),false);
  assert.equal(canCreateRegistryAccount({...identity,deactivatedAt:'2026-01-01'}),false);
  const records=stateEmsAwardRecords.filter(row=>row.recordId===id);
  assert.equal(records.length,1);
  const resolved=resolveStateEmsAwards(state,[{key:profileSourceKey(ref),name:profile!.name}],records);
  assert.deepEqual(resolved.candidates,[]);
  assert.equal(resolved.counters.attached,1);
  const award=resolved.byProvider['NPI:'+npi][0];
  assert.equal(award.amount,32500);
  assert.equal(award.status,'Awarded');
  assert.equal(award.equipmentSource?.text,'Monitor/AED');
  assert.equal((award as unknown as Record<string,unknown>).supplier,undefined);
 }finally{globalThis.fetch=original;}
});
