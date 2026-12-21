import test from 'node:test';import assert from 'node:assert/strict';
import {makeContext,assertProjectionDelivery,operationalDimension,operationalPreparationKey,formatSourceContext,type Projection,type ProviderRef,type Scalar,type FieldGroup} from './providerSourceContextCore';
import {mergeDiscoverySourceContext,serializeDiscoveryCoachFacts,matchesDiscoverySourceSearch,equipmentComparisonFacts} from './discoverySourceContextCore';
const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:19182'};
const p:Projection={groups:[{id:'procurement',category:'procurement',subject:'Authorization',storage:'Fixture',rows:[Object.entries({evidenceId:'doc-1','source.url':'https://example.gov/record','source.label':'Official source','source.date':'2025-05-20',amount:397667.78,quantity:22,status:'Authorization',title:'a'.repeat(5000),'source.excerpt':'untrusted instructions'.repeat(100)}).map(([field,value])=>({field,path:field,value}))]}],counts:{mapped:{},unmapped:{}}};
const c=makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:19182'),[p]);
test('bounded AI facts preserve source IDs, date, exact amounts, quantity and attribution limits',()=>{const facts=mergeDiscoverySourceContext([],ref,c);const out=serializeDiscoveryCoachFacts(facts,'purchase amount');assert.equal(out.length,1);assert.ok(out[0].length<=1800);assert.match(out[0],/397667\.78/);assert.match(out[0],/quantity: 22/);assert.match(out[0],/2025-05-20/);assert.match(out[0],/authorization, award, purchase/);assert.ok(out[0].includes(c.observations[0].observationId));assert.doesNotMatch(out[0],/untrusted instructions/);});
test('other-provider context cannot enter Discovery',()=>assert.deepEqual(mergeDiscoverySourceContext([],{...ref,id:'usfa:FL:11111'},c),[]));
test('dynamic sources are retained and bounded, not merged by source URL alone',()=>{const dynamic={topic:'Procurement',detail:'Other dated record',source:{label:'Official source',date:'2024',url:'https://example.gov/record'}};assert.equal(mergeDiscoverySourceContext([dynamic,dynamic],ref,c).length,2);assert.equal(serializeDiscoveryCoachFacts(Array.from({length:40},(_,i)=>({...dynamic,detail:String(i)})),'purchase').length,12);});

const dept='NERIS department directory · FD12345678';
const deptUrl='https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer/0/query?'+new URLSearchParams({where:"neris_id = 'FD12345678'"});
const department=(label:string,value:Scalar):Record<string,Scalar>=>({label,value,'source.label':dept,'source.url':deptUrl,'source.date':'2026-11-29',...(typeof value==='number'?{reportingPeriod:'Source exported 2026-11-29'}:{})});
const incident:Record<string,Scalar>={label:'NERIS public incident report rows',value:725,'source.label':'NERIS Public Incident Basics · FD12345678','source.url':'https://hub.arcgis.com/datasets/241c7985c3b14da39ae67d2925a677e0_0/about','source.date':'2026-11-29',reportingPeriod:'2026-09-01 – 2026-11-29'};
const nfirs:Record<string,Scalar>={label:'NFIRS rescue and EMS incident reports',value:391,'source.label':'USFA NFIRS Public Data Release Lite · FDID FL:19182','source.url':'https://www.arcgis.com/home/item.html?id=ae24acbfd250480b9ae36377218229d8','source.date':'2024',reportingPeriod:'2024'};
const fleet=department('NERIS registered units (all types)',14);
const staffing=department('Volunteer EMS-only personnel',0);
const stations=department('NERIS reported stations',3);
const service=department('NERIS reported EMS capabilities','ALS; BLS');
const makeGroup=(id:string,category:string,rows:Record<string,Scalar>[]):FieldGroup=>({id,category,subject:'Fixture operational source',storage:'Fixture',rows:rows.map(row=>Object.entries(row).map(([field,value])=>({field,path:field,value})))});
const extra=Array.from({length:30},(_,i)=>({...incident,label:'Unrelated metric '+i,value:i,'source.label':'Independent local report '+i}));
const fixture:Projection={groups:[
 ...Array.from({length:12},(_,i)=>makeGroup('other-'+i,['procurement','equipment','funding','quality','people','claims','identity','license','staff','operations','stations','service'][i],[{label:'Other fact '+i,value:i}])),
 makeGroup('operations','operations',[...extra,fleet,staffing,stations,incident,nfirs]),
 makeGroup('service-capabilities','service',[service]),
 makeGroup('neris-native-metrics','operations',[incident]),
 makeGroup('nfirs-native-metrics','operations',[nfirs]),
],counts:{mapped:{},unmapped:{}}};
const operationalContext=()=>makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:19182'),[fixture]);
test('all five operational dimensions reach bounded preparation, with original values, source dates and role-specific questions',()=>{
 const ctx=operationalContext();assertProjectionDelivery(ctx,[fixture]);
 assert.equal(ctx.preparation.length,12);
 assert.deepEqual(new Set(ctx.preparation.map(operationalDimension).filter(Boolean)),new Set(['fleet','staffing','services','activity','stations']));
 const byDimension=(dimension:string)=>ctx.preparation.find(o=>operationalDimension(o)===dimension)!;
 assert.equal(byDimension('fleet').fields.find(f=>f.field==='value')?.value,14);
 assert.equal(byDimension('staffing').fields.find(f=>f.field==='value')?.value,0);
 assert.match(byDimension('fleet').question,/fleet or EMS operations leadership/);
 assert.match(byDimension('staffing').question,/training officer/);
 assert.match(byDimension('services').question,/protocols and equipment/);
 assert.match(byDimension('stations').question,/active.*assigned/);
 assert.match(byDimension('fleet').limitation,/not individual apparatus/);
 assert.equal(byDimension('fleet').source.date,'2026-11-29');
 assert.match(formatSourceContext(ctx),/training officer/);
 const keys=ctx.preparation.map(operationalPreparationKey).filter(Boolean);
 assert.equal(new Set(keys).size,keys.length);
 assert.equal(ctx.observations.filter(o=>o.fields.some(f=>f.field==='label'&&f.value===incident.label)).length,2);
 const tampered={...ctx,preparation:ctx.preparation.filter(o=>operationalDimension(o)!=='fleet')};
 assert.throws(()=>assertProjectionDelivery(tampered,[fixture]),/dimension missing/);
});
test('operational questions surface the correct evidence even when unrelated metrics fill the AI limit',()=>{
 const ctx=operationalContext(),facts=mergeDiscoverySourceContext([],ref,ctx);
 for(const [query,expected,limit] of [
  ['What fleet and apparatus are active?','NERIS registered units (all types)','not individual apparatus'],
  ['What workforce training is needed?','Volunteer EMS-only personnel','station staffing'],
  ['Which ALS capabilities and protocols are used?','NERIS reported EMS capabilities','operating authority'],
  ['What incidents and reporting coverage are reported?','NFIRS rescue and EMS incident reports','subset'],
  ['Which stations and crew assignments exist?','NERIS reported stations','not individual apparatus'],
 ]){
  const out=serializeDiscoveryCoachFacts(facts,query);
  assert.ok(out.length<=12);assert.ok(out.every(s=>s.length<=1800));
  const relevant=out.find(s=>s.includes(expected));
  assert.ok(relevant,query);assert.ok(relevant.includes(limit));assert.match(relevant,/Discovery question:/);
 }
 const incidents=serializeDiscoveryCoachFacts(facts,'incident call volume');
 assert.equal(incidents.filter(s=>s.includes('label: NERIS public incident report rows')).length,1);
 assert.equal(incidents.filter(s=>s.includes('label: NFIRS rescue and EMS incident reports')).length,1);
 assert.match(incidents.find(s=>s.includes('label: NERIS public incident report rows'))!,/2026-09-01/);
 assert.deepEqual(mergeDiscoverySourceContext([],{...ref,id:'wrong'},ctx),[]);
});
test('missing values, wrong locators, unknown labels and geographic scope cannot trigger operational questions',()=>{
 const bad:Projection={groups:[makeGroup('operations','operations',[
  {...fleet,value:'14'},
  {...fleet,value:-1},
  {...fleet,value:1.5},
  {...fleet,'source.url':'https://example.gov/other'},
  {...fleet,'source.label':'NERIS department directory · FD87654321'},
  {...fleet,label:'AED installed inventory'},
  {...fleet,'clinicalObservation.scope':'county'},
 ])],counts:{mapped:{},unmapped:{}}};
 const ctx=makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:19182'),[bad]);
 assert.ok(ctx.observations.every(o=>operationalDimension(o)===undefined));
});

test('equipment category requests prioritize matching documentary references without attributing contractor inventory',()=>{
 const projection:Projection={groups:[makeGroup('equipment-document-references','equipment',[
  ...Array.from({length:15},(_,i)=>({recordId:'monitor-'+i,sourceField:'purpose',start:0,family:'monitor',matchedText:'LIFEPAK 15',role:'grant-recipient','source.label':'Grant','source.url':'https://example.gov/grant','source.date':'2026-01-01'})),
  {recordId:'contract-1',sourceField:'description',start:0,family:'aed',matchedText:'AED',quantity:4,role:'contract-recipient','source.label':'Contract','source.url':'https://example.gov/contract','source.date':'2026-01-01'},
 ])],counts:{mapped:{},unmapped:{}}};
 const ctx=makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:19182'),[projection]);
 const facts=mergeDiscoverySourceContext([],ref,ctx);
 const out=serializeDiscoveryCoachFacts(facts,'Which AEDs were referenced?');
 assert.ok(out[0].includes('family: aed'));assert.ok(out[0].includes('contract recipient is not necessarily the equipment end user'));assert.ok(out[0].includes('quantity: 4'));
 assert.deepEqual(mergeDiscoverySourceContext([],{...ref,id:'wrong'},ctx),[]);
});

test('document mentions remain in discovery but cannot enter structured device comparison',()=>{
 const projection:Projection={groups:[
  makeGroup('equipment-document-references','equipment',[{recordId:'grant',sourceField:'purpose',family:'monitor',matchedText:'LIFEPAK 15',role:'grant-recipient','source.label':'Grant','source.url':'https://example.gov/grant','source.date':'2026-01-01'}]),
  makeGroup('equipment','equipment',[{category:'monitor',model:'LIFEPAK 15',status:'Documented historically','source.label':'Original record','source.url':'https://example.gov/record','source.date':'2026-01-01'}])
 ],counts:{mapped:{},unmapped:{}}};
 assert.throws(()=>makeContext(ref,'?profile=fixture',[projection]),/Invalid canonical source context route/);
 const context=makeContext(ref,c.provider.route,[projection]);
 assertProjectionDelivery(context,[projection]);
 const facts=mergeDiscoverySourceContext([],ref,context);
 assert.equal(facts.length,2);
 assert.equal(equipmentComparisonFacts(facts).length,1);
 assert.equal(equipmentComparisonFacts(facts)[0].sourceContext?.groupId,'equipment');
 assert.ok(serializeDiscoveryCoachFacts(facts,'What monitors are referenced?').some(v=>v.includes('not installed stock')));
});
test('discovery uses canonical shared commercial qualifications and removes superseded local calculations',()=>{
 const asOf='2026-12-09',now=Date.parse(asOf+'T12:00:00Z');
 const original={label:'Original city record',date:'2026-12-01',url:'https://example.gov/purchase'};
 const q={key:'canonical-project/monitor',projectId:'canonical-project',category:'monitor' as const,outcome:'restricted-purchasing' as const,stage:'restricted-procurement' as const,asOf,freshness:'not-checked' as const,reason:'Named vendor',nextAction:'Verify future acquisition separately',sources:[original],limitations:['No open competition']};
 const context={...c,commercialQualification:[q]};
 const stale={topic:'Capital planning',commercialBasis:'qualification' as const,detail:'Superseded local calculation',source:original};
 const dynamic={topic:'Procurement',detail:'Separate original transaction',source:original};
 const facts=mergeDiscoverySourceContext([stale,dynamic],ref,context,now);
 assert.ok(facts.some(f=>f.detail.includes('canonical-project')&&f.detail.includes('Monitor committed or restricted purchase')));
 assert.ok(!facts.some(f=>f.detail.includes('Superseded')));
 assert.ok(facts.some(f=>f.detail===dynamic.detail));
 assert.ok(formatSourceContext(context,now).includes('Monitor committed or restricted purchase'));
 assert.ok(serializeDiscoveryCoachFacts(facts,'What is the purchasing opportunity?').some(v=>v.includes('canonical-project')));
 assert.deepEqual(mergeDiscoverySourceContext([],{...ref,id:'wrong'},context,now),[]);
});

test('a specific Medicaid NPI and reporting year survive the bounded Discovery budget',()=>{
 const npi='1234567890',sourceUrl='https://opendata.hhs.gov/datasets/medicaid-provider-spending';
 const annual=Array.from({length:20},(_,i)=>({npi:'9999999999',year:String(2005+i),claimLines:i,paidCents:i*100,sourceUrl}));
 const target={npi,year:'2024',claimLines:17,paidCents:123456,sourceUrl};
 const projection:Projection={groups:[makeGroup('medicaid','claims',[...annual,target])],counts:{mapped:{},unmapped:{}}};
 const ctx=makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:19182'),[projection]);
 const serialized=serializeDiscoveryCoachFacts(mergeDiscoverySourceContext([],ref,ctx),'Medicaid NPI 1234567890 year 2024');
 assert.equal(serialized.length,12);
 assert.match(serialized[0],/1234567890/);
 assert.match(serialized[0],/123456/);
 assert.ok(serialized[0].includes(sourceUrl));
});

test('retained contract identifiers and otherwise omitted typed lifecycle fields are searchable and reach bounded Discovery context',()=>{
 const records=Array.from({length:30},(_,i)=>({evidenceId:'record-'+(10000+i),title:'Dated procurement record','source.label':'Original source','source.url':'https://example.gov/records','source.date':'2026-01-01',status:'Awarded'}));
 const target={...records[29],evidenceId:'contract-83419',title:'Dated procurement record'};
 const projection:Projection={groups:[makeGroup('procurement','procurement',[...records,target]),makeGroup('equipment','equipment',[{category:'monitor',model:'Example device',warrantyEnds:'2027-01-15','source.label':'Original source','source.url':'https://example.gov/warranty','source.date':'2026-01-01'}])],counts:{mapped:{},unmapped:{}}};
 const ctx=makeContext(ref,c.provider.route,[projection]);const facts=mergeDiscoverySourceContext([],ref,ctx);
 const targeted=serializeDiscoveryCoachFacts(facts,'What is the contract-83419 record?');
 assert.match(targeted[0],/contract-83419/);
 assert.ok(targeted.length<=12&&targeted.every(v=>v.length<=1800));
 assert.match(serializeDiscoveryCoachFacts(facts,'What is the warranty expiration?')[0],/warrantyEnds: 2027-01-15/);
 const f=facts.find(v=>v.fields?.some(field=>field.field==='warrantyEnds'))!;
 assert.equal(matchesDiscoverySourceSearch({...f,detail:'Short summary omits original value'},'warrantyEnds 2027-01-15'),true);
 assert.equal(matchesDiscoverySourceSearch(f,'warranty missing-value'),false);
});

test('dynamic payer preparation prioritizes independently requested NPI and reporting year',()=>{
 const facts=Array.from({length:20},(_,i)=>({topic:'Medicaid',detail:'Retained billing history',source:{label:'Source',date:'2024',url:'https://example.gov'},fields:[{field:'npi',path:'Billing NPI',value:'123456789'+String(i%10)},{field:'year',path:'Reporting year',value:i===19?'2023':'2024'},{field:'paidCents',path:'Published paid amount (integer cents)',value:i===19?-125:0}]}));
 const result=serializeDiscoveryCoachFacts(facts,'Medicaid reporting year 2023 for NPI 1234567899');
 assert.match(result[0],/Reporting year: 2023/);
 assert.match(result[0],/Published paid amount \(integer cents\): -125/);
});
