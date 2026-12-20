import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadPublicProviderProfile,type PublicProviderProfile} from './publicProviderProfile';
import {classifyProviderServices,matchesProviderService,validateProviderServiceClassification} from './providerServiceClassification';
import {validateTexasReviewCatalog,texasServiceName} from './texasEmsReviewRoster';

const root=new URL('../../public/',import.meta.url);
const roster=validateTexasReviewCatalog(JSON.parse(readFileSync(new URL('registry/state-ems-review/TX-review.json',root),'utf8')));
const eligible=(r:typeof roster.records[number])=>r.rosterKind==='first-responder'&&r.licenseType==='First Responder Organization'&&r.licenseRankAsReported==='First Responder'&&r.status==='Current'&&!r.secondaryStatus&&!r.licenseDateConflict&&!!r.issuedOn&&!!r.expiresOn&&r.issuedOn<=roster.retrievedAt&&roster.retrievedAt<=r.expiresOn;

test('actual public provider loader preserves Texas credential scope and original registration dates without geographic or clinical inference',async()=>{
 const former=globalThis.fetch;
 const served=new Set<string>();
 globalThis.fetch=async(input)=>{
  const path=String(input).replace(/^\//,'');
  assert.ok(['registry/state-ems-review/TX-index.json','registry/state-ems-review/TX-review.json'].includes(path),path);
  served.add(path);
  return new Response(readFileSync(new URL(path,root),'utf8'));
 };
 try{
  let sourceRecords=0,classified=0,licenses=0;
  let example:PublicProviderProfile|undefined;
  for(const r of roster.records){
   if(r.rosterKind==='first-responder')sourceRecords++;
   const profile=await loadPublicProviderProfile({state:'TX',source:'regional-ems',id:r.sourceKey});
   assert.equal(!!profile,!!texasServiceName(r),r.sourceKey);
   if(!profile)continue;
   const service=validateProviderServiceClassification(classifyProviderServices([profile]));
   if(r.rosterKind==='provider'&&r.licenseType==='Emergency Medical Service Provider'&&r.licenseRankAsReported==='EMS Provider'&&
    r.status==='Current'&&!r.secondaryStatus&&!r.licenseDateConflict&&r.issuedOn&&r.expiresOn&&r.issuedOn<=roster.retrievedAt&&roster.retrievedAt<=r.expiresOn){
    const [o]=service.observations;
    assert.equal(o.basis,'tx-provider-license');assert.equal(o.credentialId,r.identifier);
    assert.deepEqual(service.transport,[]);assert.deepEqual(service.clinical,[]);
    assert.throws(()=>validateProviderServiceClassification({...service,observations:[{...o,clinical:['ALS']}]}));
    licenses++;continue;
   }
   if(!eligible(r)){assert.deepEqual(service.observations,[],r.sourceKey);continue;}
   const o=service.observations[0];assert.equal(service.observations.length,1);
   assert.deepEqual(service.transport,['Nontransport']);assert.deepEqual(service.clinical,[]);
   assert.equal(o.credentialId,r.identifier);assert.equal(o.issued,r.issuedOn);assert.equal(o.expires,r.expiresOn);
   assert.equal(o.date,roster.retrievedAt);assert.equal(o.credentialScope,'first-responder');
   assert.equal(o.url,roster.sources['first-responder'].sourceUrl);assert.match(o.scopeSourceUrl??'',/dshs\.texas\.gov/);
   assert.equal(matchesProviderService(service,'unknown','Nontransport'),true);
   assert.equal(matchesProviderService(service,'BLS','Nontransport'),false);
   assert.equal(profile.coordinates,undefined);assert.equal(profile.countyFips,undefined);
   example??=profile;classified++;
  }
  assert.ok(licenses>500);assert.equal(sourceRecords,643);assert.ok(classified>400);assert.equal(served.size,2);
  assert.ok(example);const valid=classifyProviderServices([example]);
  const original=valid.observations[0];
  for(const corrupt of [
   {...example,stateCode:'FL'},{...example,source:{...example.source,url:'https://example.gov/other'}},
   {...example,identifier:'First responder registration 111111'},
   {...example,registryFields:[...example.registryFields!,{label:'Date review',value:'Conflict'}]},
   {...example,registryFields:[...example.registryFields!,{label:'Secondary status',value:'Suspended'}]},
   {...example,registryFields:example.registryFields!.filter(f=>f.label!=='Issued')},
  ])assert.equal(classifyProviderServices([corrupt]).observations.length,0);
  for(const corrupt of [{...original,transport:['Transport']},{...original,clinical:['ALS']},{...original,scopeSourceUrl:'https://example.gov/other'},{...original,expires:'1900-01-01'}])assert.throws(()=>validateProviderServiceClassification({...valid,observations:[corrupt]}));
  const mixed=classifyProviderServices([example],{registryKey:'fixture',registryName:'Fixture',serviceCapabilities:[{label:'NERIS reported EMS capabilities',value:'ALS TRANSPORT',source:{label:'NERIS department directory',date:'2026-11-26',url:'https://example.gov/source'}}]});
  assert.deepEqual(mixed.transport,['Transport','Nontransport']);assert.equal(matchesProviderService(mixed,'ALS','Transport'),true);assert.equal(matchesProviderService(mixed,'ALS','Nontransport'),false);
 }finally{globalThis.fetch=former;}
});
