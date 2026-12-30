import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogSha256,receipt} from './providerSourceDelivery';
import {canonicalFields,makeContext,sha256,type Projection} from '../src/services/providerSourceContextCore';
import {bindArchivedContact} from '../src/services/departmentBrief';
import {projectPublicFields,type PublicBrief} from '../src/services/publicFieldLineage';
import {mergeDiscoverySourceContext,serializeDiscoveryCoachFacts} from '../src/services/discoverySourceContextCore';
const ref={state:'FL',source:'registry' as const,id:'usfa:FL:19182'};
const p:Projection={groups:[{id:'procurement',category:'procurement',subject:'Authorization',storage:'Fixture',rows:[[{field:'amount',path:'amount',value:397667.78},{field:'quantity',path:'quantity',value:0}]]}],counts:{mapped:{'procurement:amount':1,'procurement:quantity':1},unmapped:{}}};
const route='?profile='+encodeURIComponent(ref.state+'/'+ref.source+'/'+ref.id);
test('receipt covers every registered scalar and rejects changed or duplicate row',()=>{const c=makeContext(ref,route,[p]);assert.equal(receipt(c,p,true).counts.registeredFields,2);const bad=structuredClone(c);bad.observations[0].fields[0].value=99;assert.throws(()=>receipt(bad,p),/Changed/);const duplicate=structuredClone(c);duplicate.observations.push(duplicate.observations[0]);assert.throws(()=>receipt(duplicate,p),/duplicated/);});

test('state and national receipts preserve route counts and avoid double counting geography',async()=>{
 const {SourceDeliveryCatalog}=await import('./providerSourceDelivery');
 const c=new SourceDeliveryCatalog('supplemental'),out=new Map<string,string>();const write=async(n:string,v:string)=>{out.set(n,v);};
 c.start('FL');c.add(ref,['12009','12009'],p);assert.throws(()=>c.add(ref,[],p));await c.finish(write);await c.publish(write);
 const state=JSON.parse(out.get('source-delivery-supplemental-FL.json')!),national=JSON.parse(out.get('source-delivery-supplemental-national.json')!);
 assert.deepEqual(state.functionalDestinations.summary,{purchasing:[1,2]});assert.deepEqual(state.functionalDestinations.counties['12009'],{purchasing:[1,2]});assert.deepEqual(national.functionalDestinations.national,{purchasing:[1,2]});assert.deepEqual(state.providers['registry/usfa:FL:19182'].functionalDestinations,{purchasing:[1,2]});
 assert.equal(state.summary.profiles,1);assert.equal(state.counties['12009'].profiles,1);assert.equal(national.national.registeredFields,2);assert.equal(state.providers['registry/usfa:FL:19182'].rows[0].fields[1].value,0);
});

test('public receipts retain only exact physician ledger IDs for independent route checks',()=>{
 const group='physician-annual';
 const fields=[{field:'sourceId',path:'sourceId',value:'1234567890/annual/1'},{field:'npi',path:'npi',value:'1234567890'},{field:'dataset',path:'dataset',value:'Example published dataset'},{field:'reportingYear',path:'reportingYear',value:2024},{field:'values.test',path:'values.test',value:17}];
 const projection:Projection={groups:[{id:group,category:'claims',subject:'Physician',storage:'Fixture',rows:[fields]}],counts:{mapped:Object.fromEntries(fields.map(f=>[group+':'+f.field,1])),unmapped:{}}};
 const result=receipt(makeContext(ref,route,[projection]),projection);
 assert.deepEqual(result.physicianSourceIds,{[group]:['1234567890/annual/1']});
 assert.equal(result.groupRows[group],1);
 assert.equal(result.counts.registeredFields,5);
 assert.equal(result.rows,undefined);
 const missing:Projection={groups:[{...projection.groups[0],rows:[fields.slice(1)]}],counts:{mapped:Object.fromEntries(fields.slice(1).map(f=>[group+':'+f.field,1])),unmapped:{}}};
 assert.throws(()=>receipt(makeContext(ref,route,[missing]),missing),/Missing physician source row identity/);
});

test('public award receipts preserve exact typed amounts and separate both delivery groups',()=>{
 const award=[['evidenceType','fema-afg'],['evidenceId','fema-afg:row-1'],['documentId','row-1'],['awardCode','award-1'],['recipient','Example Fire Company'],['amount',0],['fiscalYear',2025],['source.url','https://example.gov/row-1']] as const;
 const fields=award.map(([field,value])=>({field,path:field,value}));
 const ids=['funding','retained-awards'];
 const projection:Projection={groups:ids.map(id=>({id,category:'funding',subject:'Grant',storage:'Fixture',rows:[fields]})),counts:{mapped:Object.fromEntries(ids.flatMap(id=>fields.map(f=>[id+':'+f.field,1]))),unmapped:{}}};
 const actual=receipt(makeContext(ref,route,[projection]),projection);
 for(const group of ids)assert.deepEqual(actual.afgObservations?.[group],[Object.fromEntries(award)]);
 assert.equal(actual.counts.registeredFields,16);
});

test('retained directory bindings project native registry links and complete contact receipts to shared consumers',()=>{
 const operating=bindArchivedContact('FDID:FL:19182',{agency:'Synthetic fire department',state:'FL',label:'USFA National Fire Department Registry',date:'2026-11-26',organization:'Municipal'},false);
 const billing=bindArchivedContact('NPI:1234567890',{agency:'Synthetic billing organization',state:'FL',label:'CMS NPPES business practice record',date:'2026-11-02',phone:'5550101234',licenses:['EXAMPLE']},true);
 assert.throws(()=>bindArchivedContact('FDID:GA:19182',operating,false));
 assert.throws(()=>bindArchivedContact('FDID:FL:19182',operating,true));
 const brief={payments:[],facts:[],contacts:[operating],billingContacts:[billing]} as unknown as PublicBrief;
 const projection=projectPublicFields(brief);
 assert.equal(projection.counts.mapped['operating-contacts:sourceUrl'],1);
 assert.equal(projection.counts.mapped['billing-contacts:sourceUrl'],1);
 assert.deepEqual(projection.counts.unmapped,{});
 const context=makeContext(ref,route,[projection]),result=receipt(context,projection);
 for(const [group,original,scope] of [['operating-contacts',operating,'provider'],['billing-contacts',billing,'billing-organization']] as const){
  const row=result.contactObservations?.[group][0];
  assert.ok(row);
  assert.equal(row.key,original.key);assert.equal(row.sourceUrl,original.sourceUrl);assert.equal(row.scope,scope);
  assert.equal(row.sourceRecordId,context.observations.find(o=>o.groupId===group)?.sourceRecordId);
  assert.match(row.fieldsDigest,/^[0-9a-f]{64}$/);
 }
 assert.ok(!JSON.stringify(result.contactObservations).includes('5550101234'),'Do not duplicate raw contact values in the public receipt');
 const facts=mergeDiscoverySourceContext([],ref,context);
 const serialized=serializeDiscoveryCoachFacts(facts,'Who are the contacts and billing authority?').join('\n');
 assert.ok(serialized.includes(operating.sourceUrl));
 assert.ok(serialized.includes(billing.sourceUrl));
 assert.match(serialized,/not a verified operating agency contact/);
});

test('retained Medicaid observations preserve signed integers, the exact source and independent billing grain',()=>{
 const source='https://opendata.hhs.gov/datasets/medicaid-provider-spending';
 const brief={payments:[{npi:'1234567890',years:{'2023':[0,-125],'2024':[17,123456]}}],facts:[]} as unknown as PublicBrief;
 const projection=projectPublicFields(brief);
 assert.equal(projection.counts.mapped['medicaid:sourceUrl'],2);
 assert.deepEqual(projection.counts.unmapped,{});
 const context=makeContext(ref,route,[projection]),result=receipt(context,projection);
 assert.deepEqual(result.medicaidObservations,[
  {npi:'1234567890',year:'2023',claimLines:0,paidCents:-125,sourceUrl:source,scope:'billing-organization'},
  {npi:'1234567890',year:'2024',claimLines:17,paidCents:123456,sourceUrl:source,scope:'billing-organization'}
 ]);
 const rows=context.observations.filter(o=>o.groupId==='medicaid');
 assert.equal(rows.length,2);
 assert.ok(rows.every(o=>o.source.url===source&&o.source.label==='HHS Medicaid provider spending'&&o.identityBasis==='native'));
 assert.match(rows[0].limitation,/Small cells suppressed; not unique transports, agency revenue, denial rates or purchasing funds/);
 const facts=mergeDiscoverySourceContext([],ref,context);
 const serialized=serializeDiscoveryCoachFacts(facts,'Medicaid billing payments').join('\n');
 assert.ok(serialized.includes(source));
 assert.match(serialized,/paidCents: -125/);
 assert.match(serialized,/paidCents: 123456/);
 assert.match(serialized,/not unique transports/);
});

import {canonicalFields,sha256} from '../src/services/providerSourceContextCore';
test('documentary purchasing receipt retains original source ordinal and registered values',()=>{
 const source={label:'Original report',date:'2025-03-01',url:'https://example.gov/record'};
 const evidence={registryKey:'FDID:FL:19182',registryName:'Example',
  funding:[{title:'Unrelated PPE request',status:'Requested' as const,basis:'Original',amount:100,source},{title:'AED award',status:'Awarded' as const,basis:'Original',amount:1200.25,source}],
 };
 const projection=projectPublicFields({evidence,evidenceRegistryKey:evidence.registryKey,facts:[],records:[]} as PublicBrief);
 const actual=receipt(makeContext(ref,route,[projection]),projection);
 const funding=projection.groups.find(g=>g.id==='funding')!;
 assert.equal(actual.documentaryPurchasingSourceDigests?.funding.length,2);
 assert.deepEqual(actual.documentaryPurchasingSourceDigests?.funding,funding.rows.map(row=>sha256(JSON.stringify(canonicalFields(row)))));
 assert.notEqual(actual.documentaryPurchasingSourceDigests?.funding[0],actual.documentaryPurchasingSourceDigests?.funding[1]);
 assert.equal(receipt(makeContext(ref,route,[p]),p).documentaryPurchasingSourceDigests,undefined);
});

test('catalog and browser preserve the same typed order, identities and duplicate counts',()=>{
 const fields=[
  {field:'label',path:'label',value:'Équipe 🚑 "3"'},
  {field:'amount',path:'amount',value:'0'},
  {field:'amount',path:'amount',value:0},
  {field:'flag',path:'flag',value:false},
  {field:'amount',path:'amount',value:0},
 ];
 const expected=fields.map(v=>[v.field,v.path,typeof v.value,v.value])
  .sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);
 assert.deepEqual(canonicalFields(fields),expected);
 assert.deepEqual(canonicalFields([...fields].reverse()),expected);
 const fixture=structuredClone(p);
 const rows=fixture.groups[0].rows;
 rows.push(structuredClone(rows[0]),fields);
 fixture.counts.mapped={amount:5,quantity:2,label:1,flag:1};
 const browser=makeContext(ref,route,[fixture]);
 const catalog=makeContext(ref,route,[fixture],[],catalogSha256);
 assert.deepEqual(catalog,browser);
 assert.equal(receipt(catalog,fixture).valueDigest,sha256(JSON.stringify(
  browser.observations.map(o=>[o.groupId,canonicalFields(o.fields)]))));
 // Change multiplicities while leaving both the set of keys and row count intact.
 catalog.observations[1]=structuredClone(catalog.observations[2]);
 assert.throws(()=>receipt(catalog,fixture),/duplicated original/);
});
