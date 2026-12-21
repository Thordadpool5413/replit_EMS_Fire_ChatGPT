import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {makeContext,assertProjectionDelivery,sha256,sameProvider,uniqueProvider,publicSourceUrl,formatSourceContext,selectCommercialPreparation,sourceContextSummary,type Projection,type FieldGroup,type Scalar,type ProviderRef} from './providerSourceContextCore';
const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:19182'};
const route=(r:ProviderRef)=>'?profile='+encodeURIComponent([r.state,r.source,r.id].join('/'));
const row=(v:Record<string,Scalar>)=>Object.entries(v).map(([path,value])=>({field:path,path,value}));
const group=(id:string,category:string,rows:Record<string,Scalar>[]):FieldGroup=>({id,category,subject:id,storage:'Fixture edition',rows:rows.map(row)});
const project=(...groups:FieldGroup[]):Projection=>({groups,counts:{mapped:{},unmapped:{}}});
const procurement=(amount:Scalar=397667.78)=>group('procurement','procurement',[{'evidenceId':'brevard-legistar-7981','source.url':'https://example.gov/record','source.label':'Board authorization','source.date':'2025-05-20',amount,quantity:0,status:'Authorization',approved:false}]);
const build=(p:Projection,r=ref)=>makeContext(r,route(r),[p]);
test('SHA-256 matches Node for empty, Unicode, large and block boundary payloads',()=>{for(const s of ['','abc','é🚑','a'.repeat(55),'b'.repeat(56),'c'.repeat(64),'d'.repeat(100000)])assert.equal(sha256(s),createHash('sha256').update(s).digest('hex'));});
test('native source id survives a changed value; source revision and observation change',()=>{const a=build(project(procurement())),b=build(project(procurement(0)));assert.equal(a.observations[0].sourceRecordId,b.observations[0].sourceRecordId);assert.equal(a.observations[0].associationId,b.observations[0].associationId);assert.notEqual(a.observations[0].revisionId,b.observations[0].revisionId);assert.notEqual(a.observations[0].observationId,b.observations[0].observationId);});
test('zero and false retained; source values remain typed and separate from formatted summaries',()=>{const p=project(procurement(),group('fact-procurement','procurement',[{label:'Formatted',value:'$397,667.78'}]));const c=build(p);assert.equal(c.observations[0].fields.find(f=>f.field==='quantity')?.value,0);assert.equal(c.observations[0].fields.find(f=>f.field==='approved')?.value,false);assert.equal(sourceContextSummary(c).sourceRows,1);assert.equal(sourceContextSummary(c).summaryRows,1);assert.equal(c.preparation.length,1);assert.match(formatSourceContext(c),/397667\.78/);assert.match(formatSourceContext(c),/authorization, award, purchase, payment/);});
test('shared native physician records do not become agency outcomes or duplicate source identities',()=>{const make=(role:string)=>project(group('physician-annual','claims',[{npi:'1234567890',sourceId:'1234567890/annual/1',dataset:'CMS annual',reportingYear:2024,'roleIds[]':role,'values.total':100}]));const a=build(make('a')),b=build(make('b'),{...ref,id:'usfa:FL:19999'});assert.equal(a.observations[0].sourceRecordId,b.observations[0].sourceRecordId);assert.equal(a.observations[0].revisionId,b.observations[0].revisionId);assert.notEqual(a.observations[0].associationId,b.observations[0].associationId);assert.equal(a.observations[0].scope,'physician');assert.match(a.observations[0].limitation,/not agency clinical outcomes/);});
test('license numbers are state and credential-scope qualified',()=>{const p=project(group('official-credentials','license',[{reportedState:'MO',scope:'ground',credential:'17'},{reportedState:'MO',scope:'emra',credential:'17'}]));const c=build(p,{state:'MO',source:'registry',id:'usfa:MO:123'});assert.notEqual(c.observations[0].sourceRecordId,c.observations[1].sourceRecordId);});
test('funding with a durable source locator is shared while ambiguous fallback observations remain provider-specific',()=>{const f=group('funding','funding',[{documentId:'edition',rowId:'row1',amount:500},{title:'Unqualified',amount:500}]);const a=build(project(f)),b=build(project(f),{...ref,id:'usfa:FL:19999'});assert.equal(a.observations[0].sourceRecordId,b.observations[0].sourceRecordId);assert.notEqual(a.observations[1].sourceRecordId,b.observations[1].sourceRecordId);assert.equal(a.observations[1].identityBasis,'content');});
test('identity normalization allows source-native FDID case only; mismatches and duplicates fail closed',()=>{const native:ProviderRef={state:'WA',source:'registry',id:'usfa:WA:23d16'},saved:ProviderRef={...native,id:'usfa:WA:23D16'};assert.equal(sameProvider(native,saved),true);assert.equal(sameProvider(native,{...saved,state:'OR'}),false);assert.equal(sameProvider(native,{...saved,source:'neris'}),false);assert.equal(uniqueProvider([{ref:native}],saved).id,native.id);assert.throws(()=>uniqueProvider([{ref:native},{ref:saved}],saved));assert.throws(()=>uniqueProvider([{ref}],saved));});
test('no unsafe URLs, secrets in credentials, or automatic attribution',()=>{for(const s of ['javascript:alert(1)','https://name:secret@example.gov','data:text/plain,abc'])assert.equal(publicSourceUrl(s),undefined);assert.equal(publicSourceUrl('https://example.gov/source'),'https://example.gov/source');});
test('corruption, omitted rows, extra rows and altered preparation are detected',()=>{const p=project(procurement());for(const mutate of [(c:ReturnType<typeof build>)=>{c.observations[0].fields[0].value='bad';},(c:ReturnType<typeof build>)=>{c.observations=[];},(c:ReturnType<typeof build>)=>{c.observations.push(c.observations[0]);},(c:ReturnType<typeof build>)=>{c.preparation=[{...c.preparation[0],limitation:'Invented claim'}];}]){const c=structuredClone(build(p));mutate(c);assert.throws(()=>assertProjectionDelivery(c,[p]));}});
test('source failures are retained and do not drop available evidence',()=>{const p=project(procurement());const c=makeContext(ref,route(ref),[p],['CMS unavailable','CMS unavailable']);assert.deepEqual(c.unavailable,['CMS unavailable']);assert.equal(c.observations.length,1);assert.match(formatSourceContext(c),/CMS unavailable/);});
test('duplicate source projections remain countable while preparation avoids repeated revisions',()=>{const p=project(group('procurement','procurement',[{evidenceId:'p1','source.url':'https://example.gov/a',quantity:22},{evidenceId:'p1','source.url':'https://example.gov/a',quantity:22}]));const c=build(p);assert.equal(c.observations.length,2);assert.equal(c.preparation.length,1);assertProjectionDelivery(c,[p]);});

const practice=(relationship:string,county?:string,date='2026-11-09 monthly release')=>group('secondary-practice-details','identity',[{sourceKey:'NPI:1234567893:secondary:fixture',sourceUrl:'https://example.gov/nppes.zip',parentSourceDate:date,'address.state':'GA',relationship,...(county?{county}:{}),stationIdentityEstablished:false}]);
test('operating practice is geographic evidence with original edition and unresolved county',()=>{
 const p=project(practice('linked_operating_identity')),c=build(p),o=c.observations[0];
 assert.equal(o.scope,'geography');assert.equal(o.source.date,'2026-11-09 monthly release');
 assert.match(o.limitation,/Operating provider relationship established/);
 assert.match(o.limitation,/Source address county unresolved/);
 assert.match(o.limitation,/Not a verified station/);
 assert.match(o.question,/practice address/);
 assert.match(formatSourceContext(c),/2026-11-09 monthly release/);
 assert.match(formatSourceContext(c),/county unresolved/);
 assert.equal(c.preparation.length,1);assertProjectionDelivery(c,[p]);
});
test('billing practice retains billing scope and records only source address county',()=>{
 const c=build(project(practice('linked_billing_identity','13001'))),o=c.observations[0];
 assert.equal(o.scope,'billing-organization');assert.match(o.limitation,/Billing organization relationship established/);
 assert.match(o.limitation,/FIPS 13001 recorded in reconciliation/);assert.match(o.limitation,/not a headquarters or service-area assignment/);
 assert.equal(o.fields.find(f=>f.field==='address.state')?.value,'GA');
});
test('unknown, absent, and malformed practice relationships are not used for preparation',()=>{
 for(const relationship of ['unrecognized','', 'linked_operating_identity ']){
  const c=build(project(practice(relationship)));assert.equal(c.observations[0].scope,'unresolved');assert.equal(c.preparation.length,0);
  assert.match(c.observations[0].limitation,/Provider relationship unresolved/);
 }
});
test('source record identity stays stable across scope correction; no county inferred from the profile state',()=>{
 const a=build(project(practice('linked_operating_identity'))).observations[0];
 const b=build(project(practice('linked_billing_identity'))).observations[0];
 assert.equal(a.sourceRecordId,b.sourceRecordId);assert.notEqual(a.associationId,b.associationId);
 assert.equal(a.fields.some(f=>f.field==='county'),false);
});
test('missing source edition and malformed county are explicitly unreported',()=>{
 const o=build(project(practice('linked_operating_identity','invalid',''))).observations[0];
 assert.equal(o.source.date,'Source date unreported');assert.match(o.limitation,/county unresolved/);
});

test('a linked equipment document reference reaches bounded sales context without an installed asset claim',()=>{
 const p=project(group('equipment-document-references','equipment',[{recordId:'award-1',sourceField:'stateEmsObservation.purpose',start:0,family:'aed',matchedText:'AED',quantity:4,role:'grant-recipient','source.label':'Grant','source.date':'2026-01-01','source.url':'https://example.gov/grant'}]));
 const c=build(p);
 assertProjectionDelivery(c,[p]);
 assert.equal(c.preparation[0].groupId,'equipment-document-references');
 assert.equal(c.observations[0].identityBasis,'native');
 assert.match(c.preparation[0].limitation,/not installed stock/);
 assert.match(c.preparation[0].question,/literal count 4/);
 assert.match(formatSourceContext(c),/who owns them/);
});

test('bounded shared sales brief ranks relevant projects ahead of historical rows and reports omissions',()=>{
 const c=build(project(procurement()));
 const asOf='2026-12-08',now=Date.parse(asOf+'T12:00:00Z');
 const historic=Array.from({length:13},(_,i)=>({key:'closed-'+i,projectId:'closed-'+i,category:'monitor' as const,outcome:'completed-cancelled' as const,stage:'unlinked-lifecycle' as const,asOf,freshness:'not-checked' as const,reason:'Historical purchase',nextAction:'No pursuit',sources:[],limitations:[]}));
 const future={...historic[0],key:'future',projectId:'future',outcome:'future-capital' as const,nextAction:'Develop future project'};
 const context={...c,commercialQualification:[...historic,future]};
 const result=selectCommercialPreparation(context,now);
 assert.equal(result.actions[0].q.projectId,'future');
 assert.equal(result.actions.length,12);
 assert.equal(result.total.actions,14);
 assert.equal(context.commercialQualification.length,14);
 assert.equal(context.commercialQualification[0].projectId,'closed-0');
 const text=formatSourceContext(context,now);
 assert.match(text,/commercial qualifications 12\/14/);
 assert.match(text,/omitted items are not evidence of absence/);
 assert.match(text,/Develop future project/);
});

test('exact archived organization contact retains native source identity across operating and billing associations',()=>{
 const contact={key:'NPI:1234567890',agency:'Synthetic ambulance organization',state:'FL',label:'CMS NPPES business practice record',date:'2026-11-02',sourceUrl:'https://npiregistry.cms.hhs.gov/provider-view/1234567890',phone:'5550101234'};
 const operating=build(project(group('operating-contacts','people',[{...contact,billingOnly:false}]))).observations[0];
 const billingContext=build(project(group('billing-contacts','people',[{...contact,billingOnly:true}])));
 const billing=billingContext.observations[0];
 assert.equal(operating.identityBasis,'native');assert.equal(billing.identityBasis,'native');
 assert.equal(operating.sourceRecordId,billing.sourceRecordId);
 assert.equal(operating.revisionId,billing.revisionId);
 assert.notEqual(operating.associationId,billing.associationId);
 assert.notEqual(operating.observationId,billing.observationId);
 assert.equal(operating.scope,'provider');assert.equal(billing.scope,'billing-organization');
 assert.deepEqual(billing.source,{label:contact.label,date:contact.date,url:contact.sourceUrl});
 assert.match(billing.limitation,/not a verified operating agency contact/);
 assert.match(billing.question,/legal billing organization/);
 assert.match(formatSourceContext(billingContext),/https:\/\/npiregistry.cms.hhs.gov\/provider-view\/1234567890/);
 const changed=build(project(group('operating-contacts','people',[{...contact,phone:'5550105678',billingOnly:false}]))).observations[0];
 assert.equal(changed.sourceRecordId,operating.sourceRecordId);assert.notEqual(changed.revisionId,operating.revisionId);
 for(const invalid of [{...contact,sourceUrl:'https://example.org/wrong',billingOnly:true},{...contact,key:'NPI:9999999999',billingOnly:true},{...contact,billingOnly:false},{...contact,date:'',billingOnly:true}]){
  const o=build(project(group('billing-contacts','people',[invalid]))).observations[0];
  assert.equal(o.scope,'unresolved');assert.equal(o.identityBasis,'content');assert.equal(o.source.url,'');
 }
});

import {accountEvidenceReview} from './accountEvidenceReview';
import {coachingWorkflowOptions as accountCoaching} from './fieldCoaching';
test('account funding and purchasing reach preparation without assuming a product, owner or available balance',()=>{
 const c=build(project(procurement(0),group('funding','funding',[{documentId:'fund',rowId:'01',amount:15700,'source.label':'Grant','source.url':'https://example.gov/fund','source.date':'2024-01-02'}])));
 const items=accountEvidenceReview(c,ref);
 assert.equal(items.length,2);
 assert.match(items.find(x=>x.label==='Funding')!.draft,/15700/);
 assert.match(items.find(x=>x.label==='Purchasing')!.draft,/amount: 0/i);
 for(const item of items)assert.ok(accountCoaching(ref,c).some(q=>q.sources.includes(item.observation)));
 assert.deepEqual(accountEvidenceReview(c,{...ref,state:'IL'}),[]);
 assert.deepEqual(accountEvidenceReview({...c,observations:c.observations.map(o=>({...o,scope:'geography'}))},ref),[]);
});
