import {reviewedMunicipalAmbulance} from './reviewedMunicipalAmbulance';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadSourceDirectoryState} from './nationalSourceDirectory';
import {loadPublicProviderProfile} from './publicProviderProfile';
import {loadNpiDetails} from './providerRegistryDetails';
import {departmentProfile,profileSourceKey} from './departmentIdentity';
import {allReviewedStateAwardLinks,resolveStateEmsAwards,stateEmsAwardRecords,reviewedStateAwardEvidence} from './stateEmsAwards';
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

// The actual directory also uses a generated operator list. Reconstruct it
// from the archived CMS edition so the pre-build tests exercise the same route.
async function archivedOperators(state:string){
 const ids:string[]=[];
 for(let digit=0;digit<10;digit++){
  const bytes=await readFile(new URL('../../build/data/medicare-2024-'+digit+'.json.gz',import.meta.url));
  const {providers}=JSON.parse(gunzipSync(bytes).toString()) as {
   providers:Record<string,[string,string,string,string,[string,string,number,number|null][]]>
  };
  for(const [id,[,,region,kind,rows]] of Object.entries(providers)){
   if(region===state&&kind==='Ambulance Service Provider'&&rows.some(([code,,,units])=>
     ['A0427','A0429','A0430','A0431','A0433'].includes(code)&&(units??0)>0))ids.push(id);
  }
 }
 return Response.json(ids);
}

for(const [date,count] of [['2026-12-09',18],['2026-12-21',30],['2026-12-23',16]] as const)
test(date+' award reviews resolve against the actual retained canonical directory',async()=>{
 const original=globalThis.fetch,root=new URL('../../public/',import.meta.url);
 globalThis.fetch=async input=>{
  const url=new URL(String(input),'https://build.local');
  assert.equal(url.origin,'https://build.local');
  const operators=url.pathname.match(/^\/data\/providers\/ambulance-operators-([A-Z]{2})\.json$/);
  if(operators)return archivedOperators(operators[1]);
  const file=new URL('.'+url.pathname,root);
  assert.ok(file.href.startsWith(root.href));
  try{return new Response(await readFile(file));}
  catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return new Response(null,{status:404});throw error;}
 };
 try{
  const links=allReviewedStateAwardLinks.filter(link=>link.reviewedOn===date);
  assert.equal(links.length,count);
  for(const state of ['FL','ID','VA']){
   const selected=links.filter(link=>link.recordId.startsWith(state+':'));
   const identities:{key:string;name:string}[]=[];
   const records=stateEmsAwardRecords.filter(row=>selected.some(link=>link.recordId===row.recordId));
   assert.equal(records.length,selected.length);
   for(const link of selected){
    const npi=link.providerKey.startsWith('NPI:');
    const fire=link.providerKey.startsWith('FDID:');
    const neris=link.providerKey.startsWith('NERIS:');
    const ref:ProviderProfileRef={state,source:npi||fire?'registry':neris?'neris':'state-ems',id:npi?'nppes:'+link.providerKey.slice(4):fire?'usfa:'+link.providerKey.slice(5):link.providerKey.split(':').at(-1)!};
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
     if(link.providerKey==='NPI:1639271885'){
      assert.equal(state,'FL');
      assert.equal(detail?.legalName,'COUNTY OF MANATEE');
      const municipal=reviewedMunicipalAmbulance(state,'1639271885',detail!.legalName);
      assert.equal(municipal?.serviceName,link.providerName);
      assert.equal(municipal?.federalDba?.sourceRow,140993);
     }else assert.equal(detail?.legalName,link.providerName);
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

// Exact existing canonical identities and original funding values, not a fixture derived from reviews.
test('Idaho cross-edition batch reaches real public profiles and source funding consumers',async()=>{
 const saved=globalThis.fetch,root=new URL('../../public/',import.meta.url);
 globalThis.fetch=async input=>{
  const url=new URL(String(input),'https://build.local');assert.equal(url.origin,'https://build.local');
  const file=new URL('.'+url.pathname,root);assert.ok(file.href.startsWith(root.href));
  try{return new Response(await readFile(file));}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return new Response(null,{status:404});throw error;}
 };
 try{
  const expected=[["ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:vehicles-6","NERIS:FD16015191","Wilderness Ranch Fire Protection District","Non Transport/Rescue",11500000],["ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:equipment-44","NERIS:FD16015191","Wilderness Ranch Fire Protection District","Cutter",1268000],["ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:equipment-12","NPI:1861558868","COUNCIL VALLEY AMBULANCE","CPR",1600000],["ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:equipment-18","FDID:ID:09302","Gateway Fire Protection District","Rad-57 Kit (3)",1198320],["ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-14","FDID:ID:09302","Gateway Fire Protection District","PED Restraints (3)",210105],["ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:equipment-19","NPI:1982727988","Gooding County EMS","IV Pumps (2)",400000],["ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-15","NPI:1982727988","Gooding County EMS","iPADs (3)",414400],["ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:equipment-30","NPI:1871717272","NORTH CUSTER HOSPITAL DISTRICT","Oximeter (2)",674698],["ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:equipment-34","NPI:1881691491","Power County EMS","Radios (10)",3692770],["ID:sha256:69fbb80ffe27ceaba58581ce78f3ae2bee59cfcea3ff80a3fc0e1ec40539b69b:vehicles-FY2024-7","NPI:1881691491","Power County EMS","Ambulance",18500000],["ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:equipment-24","NPI:1558372847","Lemhi County Ambulance","Cutter",1263000],["ID:sha256:69fbb80ffe27ceaba58581ce78f3ae2bee59cfcea3ff80a3fc0e1ec40539b69b:vehicles-FY2026-5","NPI:1558372847","Lemhi County Ambulance","Non-Transport/Rescue",10042000],["ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:vehicles-5","NPI:1558372847","Lemhi County Ambulance","Patient Transport",21500000],["ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba:equipment-36","NPI:1669525978","PRIEST LAKE EMERGENCY MEDICAL TECHNICIANS, INC.","Radio Package (25)",851845],["ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:vehicles-3","NPI:1669525978","PRIEST LAKE EMERGENCY MEDICAL TECHNICIANS, INC.","Non-Transport",11500000],["ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-22","FDID:ID:85339","McCall Fire Protection District","Monitor/AED",3250000],["ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4:equipment-23","FDID:ID:03340","Meadows Valley Fire Protection District","Communication Devices (3)",1908336]] as const;
  const source=stateEmsAwardRecords.filter(row=>expected.some(e=>e[0]===row.recordId));
  assert.equal(source.length,17);
  const identities=new Map<string,{key:string;name:string}>();
  for(const [id,key,name,purpose,cents] of expected){
   const native=source.find(row=>row.recordId===id)!;assert.equal(native.purpose,purpose);assert.equal(Math.round(native.reportedAward*100),cents);
   const link=allReviewedStateAwardLinks.find(row=>row.recordId===id)!;assert.equal(link.providerKey,key);assert.equal(link.providerName,name);assert.ok(link.evidenceUrls.includes(native.sourceUrl+'#page='+native.page));
   if(identities.has(key))continue;
   const ref:ProviderProfileRef={state:'ID',source:key.startsWith('NERIS:')?'neris':'registry',id:key.startsWith('NERIS:')?key.slice(6):key.startsWith('NPI:')?'nppes:'+key.slice(4):'usfa:'+key.slice(5)};
   assert.equal(profileSourceKey(departmentProfile(ref)),key);
   const profile=await loadPublicProviderProfile(ref);assert.equal(profile?.name,name,'Canonical profile: '+key);assert.equal(profile?.stateCode,'ID');
   if(key.startsWith('NPI:')){const detail=(await loadNpiDetails('ID')).get(key.slice(4));assert.ok(detail?.taxonomies.some(t=>t.startsWith('3416')));assert.ok(!detail.deactivationDate||(detail.reactivationDate&&Date.parse(detail.reactivationDate)>Date.parse(detail.deactivationDate)));}
   identities.set(key,{key,name:profile!.name});
  }
  const result=resolveStateEmsAwards('ID',[...identities.values()],source);
  assert.equal(result.candidates.length,0);assert.equal(result.counters.attached,17);assert.equal(identities.size,10);
  for(const [id,key,,purpose,cents] of expected){const award=result.byProvider[key].find(row=>row.evidenceId===id)!;assert.ok(award);assert.equal(Math.round(award.amount!*100),cents);assert.equal(award.equipmentSource?.text,purpose);assert.equal(award.status,'Awarded');assert.equal(award.spendBy,undefined);assert.equal((award as unknown as Record<string,unknown>).quantity,undefined);}
  assert.equal(Object.values(result.byProvider).flat().reduce((sum,row)=>sum+Math.round(row.amount!*100),0),89773474);
 }finally{globalThis.fetch=saved;}
});

test('reviewed award evidence keeps native legal names separately from canonical operating labels',()=>{
 for(const [key,legal,display] of [['NPI:1982727988','COUNTY OF GOODING','Gooding County EMS'],['NPI:1881691491','COUNTY OF POWER','Power County EMS'],['NPI:1558372847','COUNTY OF LEMHI','Lemhi County Ambulance']]){
  const row=reviewedStateAwardEvidence.find(item=>item.registryKey===key);
  assert.equal(row?.registryName,legal);assert.ok(row?.reportedNames?.includes(display));
  assert.ok(row?.funding?.every(a=>a.identityReview?.providerName===display));
 }
 assert.equal(isReviewedNamedRescueOperator('ID','1669525978','PRIEST LAKE EMERGENCY MEDICAL TECHNICIANS, INC.'),true);
 assert.equal(isReviewedNamedRescueOperator('ID','1669525978','West Priest Lake Fire Department'),false);
});
