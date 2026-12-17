import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadPublicProviderProfile,type PublicProviderProfile} from './publicProviderProfile';
import {validateOhioRoster} from './stateEmsRoster';
import {departmentProfile} from './departmentIdentity';
import {classifyProviderServices,matchesProviderService,validateProviderServiceClassification} from './providerServiceClassification';

const url=new URL('../../public/registry/state-ems/OH.json',import.meta.url);
const raw=readFileSync(url,'utf8');
const roster=validateOhioRoster(JSON.parse(raw));

test('the native Ohio roster traverses the public profile loader with exact clinical scope and no transport inference',async()=>{
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async input=>{
  assert.equal(String(input).replace(/^\//,''),'registry/state-ems/OH.json');
  return new Response(raw);
 };
 let normalized=0,eligible=0;let aliasDelivered=false;let paramedic:PublicProviderProfile|undefined;
 try {
  for(const row of roster.records){
   const profile=await loadPublicProviderProfile({state:'OH',source:'state-ems',id:row.identifier});
   if(!profile)continue; eligible++;
   const s=validateProviderServiceClassification(classifyProviderServices([profile]));
   assert.deepEqual(s.transport,[]);
   if(row.serviceLevel==='Paramedic'||row.serviceLevel==='EMT'){
    const [o]=s.observations;assert.equal(s.observations.length,1);
    assert.equal(o.basis,'oh-roster-clinical-scope');assert.equal(o.original,row.serviceLevel);
    assert.equal(o.credentialId,row.identifier);assert.equal(o.date,roster.sourceDate);
    assert.equal(o.url,roster.sourceUrl);
    assert.equal(o.scopeSourceUrl,'https://codes.ohio.gov/ohio-revised-code/section-4766.01');
    assert.deepEqual(s.clinical,row.serviceLevel==='Paramedic'?['ALS','Paramedic']:['EMT','BLS']);
    const level=row.serviceLevel==='Paramedic'?'ALS':'BLS';
    assert.ok(matchesProviderService(s,level,'all'));
    assert.ok(!matchesProviderService(s,level,'Transport'));
    assert.ok(!matchesProviderService(s,level,'Nontransport'));
    if(row.identifier==='18-092'){assert.equal(row.name,'University Heights Fire Dept');assert.equal(level,'ALS');assert.deepEqual(departmentProfile({state:'OH',source:'state-ems',id:row.identifier}),{state:'OH',source:'registry',id:'usfa:OH:18092'});aliasDelivered=true;}
    if(row.serviceLevel==='Paramedic')paramedic??=profile;
    normalized++;
   }else{
    assert.ok(!s.observations.some(o=>o.basis==='oh-roster-clinical-scope'));
    assert.ok(!s.clinical.includes('ALS')&&!s.clinical.includes('BLS'));
   }
  }
  assert.ok(eligible>1000);assert.equal(normalized,946);assert.ok(paramedic);assert.ok(aliasDelivered);
  const p=paramedic!;
  for(const corrupt of [{...p,stateCode:'MI'},{...p,registryKey:'STATE-EMS:OH:agency-code:00-999'},
    {...p,source:{...p.source,url:'https://example.gov/other'}},{...p,source:{...p.source,date:'2023-01-01'}},
    {...p,identity:{...p.identity!,identifierKind:'license' as const}}]){
      assert.ok(!classifyProviderServices([corrupt]).observations.some(o=>o.basis==='oh-roster-clinical-scope'));
  }
  const valid=classifyProviderServices([p]),o=valid.observations[0];
  for(const corrupt of [{...o,clinical:['BLS']},{...o,transport:['Transport']},{...o,scopeSourceUrl:'https://example.gov/other'},{...o,credentialId:'not-an-agency-code'},{...o,date:'2023-01-01'}])
   assert.throws(()=>validateProviderServiceClassification({...valid,observations:[corrupt]}));
 }finally{globalThis.fetch=originalFetch;}
});
