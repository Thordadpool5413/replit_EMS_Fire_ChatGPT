import test from 'node:test';
import assert from 'node:assert/strict';
import {tierReview,checkedAwardRows,awardMatches,checkedActivityRows,matchesReviewScope,checkedReviewRows,fieldReviewRows,reviewKey} from './fieldReview';
import type {DirectoryProvider} from './providerCatalog';
import {classifyProviderServices} from './providerServiceClassification';

const p:DirectoryProvider={name:'Example',city:'Example',county:'12009',zip:'32937',kind:'fire',
 ref:{state:'FL',source:'registry',id:'usfa:FL:1'},address:'1 Example Rd',serviceClassification:classifyProviderServices([]),
 otherPlaces:[{county:'12095',city:'Other',basis:'Station'}],countyConflict:{registry:'12001',streetMatch:'12003'}};
const key=reviewKey(p);
const record={billingNpis:['1023182417'],medicareTransportNpis:['1023182417'],namedLeadership:true,sourcedCurrentDeviceRows:0,datedInventoryObservationRows:0};
const facts={[key]:record};
const presence={[key]:['brief.identity','brief.equipment','brief.funding','brief.stations']};

test('review uses one provider per scope and excludes disputed-only counties',()=>{
 const rows=(county?:string)=>fieldReviewRows('FL',county,[p],facts,presence);
 assert.equal(rows('12009').length,1);
 assert.equal(rows('12095').length,1);
 assert.equal(rows('12001').length,0);
 assert.equal(rows('01001').length,0);
 const flags=rows()[0].flags;
 assert.ok(flags.billing&&flags.transport&&flags.stations&&flags.lifecycle&&flags.funding&&flags.leaders&&flags.location);
 assert.deepEqual(p.serviceClassification?.transport,[]);
 assert.equal(fieldReviewRows('FL',undefined,[{...p,county:'',otherPlaces:[]}])[0].flags.unassigned,true);
});
test('absent inputs stay unavailable and independent categories continue',()=>{
 const unavailable=fieldReviewRows('FL',undefined,[{...p,serviceClassification:undefined}],facts,presence)[0].flags;
 assert.equal(unavailable.billing,undefined);
 assert.equal(unavailable.transport,undefined);
 assert.equal(unavailable.equipment,true);
 const partial=fieldReviewRows('FL',undefined,[p],facts)[0].flags;
 assert.equal(partial.lifecycle,undefined);
 assert.ok(partial.billing);
 const dated=fieldReviewRows('FL',undefined,[p],undefined,{[key]:[...presence[key],'lifecycleDate']})[0].flags;
 assert.equal(dated.lifecycle,false);
 assert.equal(dated.billing,undefined);
});
test('retained evidence must cover the exact state directory and billing identities',()=>{
 assert.equal(checkedReviewRows('FL',[p],'eligibility',facts),facts);
 assert.equal(checkedReviewRows('FL',[p],'presence',presence),presence);
 for(const raw of [{},{other:record},{[key]:{...record,billingNpis:[]}},{[key]:{...record,datedInventoryObservationRows:1}}]){
  assert.throws(()=>checkedReviewRows('FL',[p],'eligibility',raw));
 }
 assert.throws(()=>checkedReviewRows('GA',[p],'presence',presence));
 assert.throws(()=>checkedReviewRows('FL',[p,p],'presence',presence));
 assert.throws(()=>checkedReviewRows('FL',[p],'presence',{[key]:['brief.equipment']}));
});
test('department type and clinical/transport filters preserve the reported pairing',()=>{
 const source={source:'Roster',url:'https://example.org',date:null,basis:'state-roster' as const};
 const row:DirectoryProvider={...p,serviceClassification:{...classifyProviderServices([]),
  clinical:['ALS','BLS'],transport:['Transport','Nontransport'],observations:[
   {...source,original:'ALS nontransport',clinical:['ALS'],transport:['Nontransport']},
   {...source,original:'BLS transport',clinical:['BLS'],transport:['Transport']},
  ]}};
 assert.ok(matchesReviewScope(row,'fire','BLS','Transport'));
 assert.ok(matchesReviewScope(row,'fire-medical','BLS','Transport'));
 assert.ok(matchesReviewScope(row,'ems-scope','ALS','Nontransport'));
 assert.ok(!matchesReviewScope(row,'fire-medical','ALS','Transport'));
 assert.ok(!matchesReviewScope(p,'ems-scope','all','all'));
 assert.ok(matchesReviewScope({...p,kind:'combined'},'ems-scope','all','all'));
 assert.ok(!matchesReviewScope({...p,kind:'combined'},'fire-medical','all','all'));
 assert.ok(matchesReviewScope(row,'all','ALS','Nontransport'));
 assert.ok(!matchesReviewScope(row,'all','ALS','Transport'));
 assert.ok(!matchesReviewScope(row,'ems','BLS','Transport'));
 assert.ok(matchesReviewScope(p,'fire','unknown','unknown'));
 assert.ok(!matchesReviewScope({...p,serviceClassification:undefined},'fire','unknown','unknown'));
});

test('historical billing filters are scoped by NPI and never grant operational designations',()=>{
 const row={npi:record.billingNpis[0],year:2024,place:'O',units:4,code:'A0427'};
 const checked=(transportBilling:unknown[])=>checkedReviewRows('FL',[p],'eligibility',{[key]:{...record,transportBilling}});
 for(const invalid of [{...row,npi:'1234567890'},{...row,units:0},{...row,code:'A0425'},{...row,year:2022},{...row,place:'X'}]){
  assert.throws(()=>checked([invalid]));
 }
 assert.throws(()=>checked([row,row]));
 const result=fieldReviewRows('FL','12009',[p],checked([row,{...row,code:'A0429'}]))[0];
 assert.ok(result.flags.billedALS&&result.flags.billedBLS&&result.flags.transport);
 assert.deepEqual(result.provider.serviceClassification?.transport,[]);
 const other=fieldReviewRows('FL','12009',[p],checked([{...row,code:'A0434'}]))[0];
 assert.equal(other.flags.billedALS,false);assert.equal(other.flags.billedBLS,false);
});

test('historical rescue reports are a subset and never confer a designation',()=>{
 const department={...p,ref:{...p.ref,id:'usfa:FL:00015'}};
 const k=reviewKey(department),coverage={[k]:['brief.identity','nfirs']};
 const parse=(pair:unknown)=>checkedActivityRows('FL',[department],coverage,{'00015':pair});
 for(const bad of [[0,0],[1,2],[4,-1],[5,2.5],['2',1],[3],null])assert.throws(()=>parse(bad));
 assert.throws(()=>checkedActivityRows('FL',[department,department],coverage,{}));
 assert.throws(()=>checkedActivityRows('FL',[department],coverage,{'15':[3,2]}));
 assert.deepEqual(checkedActivityRows('FL',[department],{[k]:['brief.identity']},{'00015':[3,2]}),{});
 const rows=(county:string,pair:number[])=>fieldReviewRows('FL',county,[department],undefined,coverage,parse(pair));
 const row=rows('12095',[3,2])[0];
 assert.ok(row.flags.rescueWithoutDesignation&&row.flags.rescue&&row.flags.clinical&&row.flags.transport);
 assert.equal(rows('12001',[3,2]).length,0);
 assert.equal(rows('12009',[3,0])[0].activity?.rescueEms,0);
 assert.equal(rows('12009',[3,0])[0].flags.rescue,false);
 assert.equal(fieldReviewRows('FL',undefined,[department])[0].flags.rescue,undefined);
});

test('funding scope keeps zero and negative transactions, descriptions and inventory distinct',()=>{
 const item={title:'Project',status:'De-obligation',amount:-56.12,basis:'Agency transaction',
  equipmentSource:{text:'Rescue equipment',role:'grant-recipient'},source:{label:'Record',date:'FY 2023',url:'https://example.org'}};
 const parse=(row:unknown,id='FDID:FL:1')=>checkedAwardRows('FL',[p],presence,{byProvider:{[id]:[row,{...item,amount:0,status:'Awarded'}]}});
 for(const amount of [null,NaN,'1'])assert.throws(()=>parse({...item,amount}));
 assert.throws(()=>parse(item,'FDID:GA:1'));
 assert.throws(()=>parse({...item,source:{...item.source,url:'javascript:void(0)'}}));
 const index=parse(item);
 const rows=(county:string)=>fieldReviewRows('FL',county,[p],facts,presence,undefined,index);
 assert.equal(rows('12001').length,0);
 const row=rows('12095')[0];
 assert.ok(row.flags.adjustments&&row.flags.awards&&row.flags.descriptions&&!row.flags.inventory);
 assert.ok(awardMatches(row.awards[0],'rescue'));
 assert.deepEqual(row.awards.map(a=>a.amount),[-56.12,0]);
 assert.equal(fieldReviewRows('FL',undefined,[p],facts,presence)[0].flags.awards,undefined);
});

test('medical review distinguishes conflicts, mixed cohorts, missing evidence and zero outcomes',()=>{
 const evaluate=(value:string,cohort:string,denominator:number)=>{
  const input={...record,medicareTransportNpis:[],billingNpis:[],sources:[{key:'FDID:FL:1'}],
   medicalCapabilities:[{value}],structuredClinicalMeasures:cohort?[{kind:'outcome',cohort,numerator:0,denominator,reportingPeriod:'2024',sourceUrl:'source'}]:[]};
  return fieldReviewRows('FL',undefined,[p],{[key]:input},{[key]:cohort?['providerClinicalObservation']:[]})[0];
 };
 assert.equal(evaluate('NO MEDICAL','',0).assessment?.status,'sourceReportedOutside');
 assert.equal(evaluate('NO MEDICAL','Children',10).assessment?.status,'conflict');
 assert.equal(evaluate('ALS TRANSPORT','Children',10).assessment?.denominator,true);
 assert.equal(evaluate('ALS TRANSPORT','Children',10).assessment?.pediatric,true);
 assert.equal(evaluate('ALS TRANSPORT','Children and adults',0).assessment?.pediatric,false);
 assert.equal(evaluate('ALS TRANSPORT','Children',0).flags.needsDenominator,true);
 assert.equal(evaluate('BLS NO TRANSPORT','',0).flags.needsClinical,true);
 assert.equal(evaluate('','',0).assessment?.status,'unknown');
});

test('one valid outcome cannot conceal a second incomplete outcome or prove pediatric service',()=>{
 const outcome={kind:'outcome',cohort:'All ages',numerator:0,denominator:10,reportingPeriod:'2024',sourceUrl:'record'};
 const review=(structuredClinicalMeasures:typeof outcome[])=>fieldReviewRows('FL',undefined,[p],{[key]:{
  ...record,sources:[{key:'FDID:FL:1'}],medicalCapabilities:[],structuredClinicalMeasures
 }},{[key]:['providerClinicalObservation']})[0];
 const mixed=review([outcome,{...outcome,denominator:0}]);
 assert.equal(mixed.assessment?.denominator,true);
 assert.equal(mixed.flags.needsDenominator,true);
 assert.equal(mixed.flags.pediatricReview,true);
 assert.equal(review([{...outcome,kind:'process'}]).flags.processOnly,true);
});

import {payerPeriods,measureGaps,outcomeGaps,deviceReview} from './providerFollowUp';
test('same billing organization and exact reported years only',()=>{
 const npi='1023182417',other='1234567890';
 const payments=[{npi,years:{2022:[1,10],2024:[0,0]}},{npi:other,years:{2023:[1,10]}}];
 const rows=payerPeriods([{npi,reportingYear:2024,rows:[{npi}]},{npi:other,reportingYear:2023,rows:[{npi}]}],payments);
 assert.deepEqual(rows[0],{npi,medicare:['2024'],medicaid:['2022','2024'],overlap:['2024']});
 assert.deepEqual(rows[1].overlap,[]);
 assert.deepEqual(payerPeriods([],[{npi,years:{}}]),[]);
});
test('preserve zero outcomes and keep service expiry distinct from replacement',()=>{
 const source={label:'Example',url:'https://example.org',date:'2024'};
 const clinicalObservation={scope:'provider' as const,kind:'outcome' as const,reporter:'Agency',measureId:'example',cohort:'Children',numerator:0,denominator:4};
 const m={source,label:'Outcome',value:0,reportingPeriod:'2024',clinicalObservation};
 assert.deepEqual(outcomeGaps(m),[]);
 const process={...m,clinicalObservation:{...clinicalObservation,kind:'process' as const,numerator:null,denominator:null}};
 assert.deepEqual(measureGaps(process),['process count','positive eligible case count']);
 assert.deepEqual(outcomeGaps(process),[]);
 assert.deepEqual(measureGaps({...process,clinicalObservation:{...process.clinicalObservation,numerator:0,denominator:4}}),[]);
 assert.ok(deviceReview({category:'monitor',status:'Documented historically',details:'Older report',source}).requests.includes('units still in use and their locations'));
 assert.deepEqual(outcomeGaps({...m,clinicalObservation:{...clinicalObservation,denominator:null}}),['positive eligible case count']);
 const item=deviceReview({category:'aed',status:'Service agreement',serviceEnds:'2025',details:'Agreement',source});
 assert.ok(item.requests.includes('replacement plan'));
});

test('billing follow-up preserves different operators, separates gaps and gives conflicts precedence',()=>{
 const s=classifyProviderServices([]);
 const row={npi:'1023182417',year:2024 as const,code:'A0427',place:'O' as const,units:7};
 const rows=[row,{...row,npi:'1234567890',code:'A0429',units:5},{...row,code:'A0434'}];
 const result=tierReview(s,rows)!;
 assert.equal(result.issue,'both');
 assert.deepEqual(result.evidence.map(r=>[r.ALS,r.BLS]),[[7,0],[0,5]]);
 assert.equal(tierReview({...s,clinical:['ALS']},rows)?.issue,'transport');
 assert.equal(tierReview({...s,transport:['Transport']},rows)?.issue,'level');
 assert.equal(tierReview({...s,noMedicalReported:true},rows)?.issue,'conflict');
 assert.equal(tierReview(s,rows,true)?.issue,'conflict');
 assert.equal(tierReview({...s,clinical:['BLS'],transport:['Transport']},rows),undefined);
 assert.equal(tierReview(s,[rows[2]]),undefined);
 assert.deepEqual(s.clinical,[]);
 assert.deepEqual(s.transport,[]);
});

test('single designation review preserves source scope and ranks only the latest year',()=>{
 const s=classifyProviderServices([]);
 const row={npi:'1023182417',year:2024 as const,code:'A0427',place:'O' as const,units:7};
 const rows=[row,{...row,year:2023 as const,units:100},{...row,code:'A0429',units:4}];
 const review=tierReview({...s,clinical:['BLS']},rows)!;
 assert.equal(review.single,true);
 assert.equal(review.latestYear,2024);
 assert.equal(review.latestUnits,11);
 assert.match(review.question,/partner agency/);
 assert.equal(tierReview({...s,transport:['Transport']},rows)?.single,true);
 assert.equal(tierReview(s,rows)?.single,false);
 assert.equal(tierReview({...s,clinical:['BLS']},rows,true)?.single,false);
 assert.equal(tierReview({...s,clinical:['BLS'],transport:['Transport']},rows),undefined);
});

test('a later no-medical listing separates reporting years without resolving an operator',()=>{
 const row={npi:'1023182417',year:2024 as const,code:'A0427',place:'O' as const,units:7};
 const service={...classifyProviderServices([]),noMedicalReported:true};
 const check=(date:string|null)=>tierReview({...service,observations:[{noMedical:true,date,original:'NO MEDICAL',basis:'neris-reported',source:'NERIS',url:''}]},[row])!;
 assert.equal(check('2026-11-29').issue,'conflict');
 assert.equal(check('2026-11-29').earlierBilling,true);
 assert.equal(check('2024-11-29').earlierBilling,false);
 assert.equal(check(null).earlierBilling,false);
 assert.equal(check('2026-11-29').single,false);
});

test('equipment decisions retain authority and incumbent only for the exact project',()=>{
 const project={projectId:'Demo',sourceRecordId:'1',relationship:'exact-project' as const,stage:'authorization' as const,
  eventOn:'2025-06',authority:'City Council',incumbentManufacturer:'Example',incumbentModel:'Alpha'};
 const row={category:'monitor' as const,status:'Purchase approved' as const,source:{label:'Demo',date:'2025',url:'https://example.org'},details:'Report',
  assetContext:{quantityBasis:'authorized' as const,scope:'department-allocation' as const,capitalProject:project}};
 const exact=deviceReview(row);
 assert.match(exact.timing,/delivered or exchanged after the 2025-06 approval/);
 assert.match(exact.authority,/City Council/);
 assert.match(exact.comparison,/Example Alpha/);
 const wider=deviceReview({...row,status:'Service agreement',owner:'District',serviceEnds:'2026-07',
  assetContext:{...row.assetContext,capitalProject:{...project,relationship:'program-context'}}});
 assert.match(wider.timing,/service renewed beyond 2026-07/);
 assert.match(wider.authority,/District/);
 assert.equal(wider.reportedIncumbent,'');
 assert.doesNotMatch(wider.comparison+wider.authority,/Example Alpha|City Council/);
 assert.match(deviceReview({...row,assetContext:undefined,status:'Proposed purchase'}).timing,/proposal/);
 assert.match(deviceReview({...row,assetContext:undefined,status:'Documented historically'}).timing,/2025 report/);
});
