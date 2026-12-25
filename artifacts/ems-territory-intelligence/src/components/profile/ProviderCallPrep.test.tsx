import {callReviewQuestions} from '../../services/retainedAccountReview';
import {researchCandidateSummary,type ResearchCandidate} from '../../services/providerResearchCandidates';
import {stationHistorySource} from '../../services/stationHistory';
import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {providerCallPrep} from '../../services/providerCallPrep';
import type {CmsServiceEvidence} from '../../services/cmsAmbulanceEvidence';
import type {ProviderServiceClassification} from '../../services/providerServiceClassification';
import {ProviderCallPrep} from './ProviderCallPrep';

const ref={source:'registry' as const,state:'CT',id:'usfa:CT:99999'};
const npi='1234567890';
const source={label:'Roster',date:'2026-04-21',url:'https://example.org/report'};
const service:ProviderServiceClassification={clinical:['BLS'],transport:[],communityParamedicine:false,
 noMedicalReported:false,conflictingMedicalScope:false,observations:[{
  original:'Basic',source:source.label,date:source.date,url:source.url,basis:'ct-dph-psa',credentialId:'B-12',
 }]};
const edition={npi,reportingYear:2024,sourceUrl:source.url,status:'published-rows',rows:[
 {npi,hcpcs:'A0427',services:40,organizationName:'Municipal billing',placeOfService:'F'},
 {npi,hcpcs:'A0434',services:15,organizationName:'Municipal billing',placeOfService:'O'},
 {npi,hcpcs:'A0425',services:5000,organizationName:'Municipal billing',placeOfService:'O'},
 {npi:'9999999999',hcpcs:'A0429',services:10,organizationName:'Different agency',placeOfService:'O'},
]} as unknown as CmsServiceEvidence;
type Brief=Parameters<typeof providerCallPrep>[2];
const empty:Brief={contacts:[],billingContacts:[],publicActivity:[],awards:[],payments:[],medicare:[],evidence:undefined};
const b:Brief={...empty,medicare:[edition],payments:[
 {npi,years:{'2021':[9,1200],'2024':[87,103450]}},{npi:'9999999999',years:{'2024':[12,985000]}}],
 billingContacts:[{key:'NPI:'+npi,agency:'Billing agency',phone:'555-111-0000',state:'CT',
  label:'Directory',sourceUrl:source.url,date:source.date,billingOnly:true}]};

test('source scope, sparse payer years and phone placement survive the full call view',()=>{
 const plan=providerCallPrep(ref,service,b)!;
 assert.equal(plan.issue,'transport');
 assert.equal(plan.contact,undefined);
 assert.equal(plan.billing[0].linked,true);
 assert.equal(plan.billing[0].ALS,40);
 assert.equal(plan.billing[0].BLS,0);
 assert.deepEqual(plan.billing[0].medicaid,['2021','2024']);
 assert.deepEqual(plan.billing[0].paid,{year:'2024',lines:87,cents:103450});
 const html=render(<ProviderCallPrep plan={plan}/>);
 assert.match(html,/Municipal billing/);
 assert.match(html,/Who supplied ALS support/);
 assert.match(html,/specialty care transport/);
 assert.match(html,/A0434/);
 assert.equal(plan.billing[0].other[0].units,15);
 assert.match(html,/B-12/);
 assert.match(html,/\$1,034\.50/);
 assert.doesNotMatch(html,/555-111|tel:|Different agency|9,850|5,000/);
});

test('dated conflict keeps the operating directory and excludes unsafe links',()=>{
 const c={...b.billingContacts[0],key:'FDID:CT:99999',agency:'Fire office',phone:'(555) 111-0002',billingOnly:false as const,sourceUrl:'javascript:alert(1)'};
 const s={...service,noMedicalReported:true,clinical:[],observations:[{...service.observations[0],original:'NO MEDICAL',noMedical:true}]};
 const plan=providerCallPrep(ref,s,{...b,contacts:[{...c,key:'FDID:CT:99998',phone:'5550000003'},c]})!;
 assert.equal(plan.issue,'conflict');
 const html=render(<ProviderCallPrep plan={plan}/>);
 assert.match(html,/tel:5551110002/);
 assert.match(html,/NO MEDICAL/);
 assert.doesNotMatch(html,/javascript:|5550000003/);
 assert.equal(providerCallPrep(ref,undefined,b),undefined);
 assert.equal(providerCallPrep(ref,service,empty),undefined);
});

test('an aggregate outcome with no case counts keeps its cohort, bound and missing values',()=>{
 const plan=providerCallPrep(ref,service,{...empty,evidence:{registryKey:'FDID:CT:99999',registryName:'Fire office',
  quality:[{label:'Reported rate',source,value:10,format:'percent',reportedComparison:'<',reportingPeriod:'2025',
   clinicalObservation:{measureId:'1',scope:'provider',reporter:'Fire office',kind:'outcome',cohort:'All ages',numerator:null,denominator:null}}]}})!;
 assert.equal(plan.clinical?.value,'<10%');
 assert.deepEqual(plan.clinical?.missing,['outcome count','positive eligible case count']);
 assert.match(plan.ask,/children separately/);
 assert.match(render(<ProviderCallPrep plan={plan}/>),/All ages/);
});

const directory={ref,name:'Lake Fire Department',city:'Lake',county:'',zip:'',kind:'fire' as const};
const listing={state:'Connecticut',stateCode:'CT',identifier:'FDID 99999',name:directory.name,kind:'Fire department' as const,
 registryKey:'FDID:CT:99999',city:'Lake',source:{name:'Fire registry',date:'2026-11-02',url:source.url}};

test('thin records use the exact directory entry without assuming equipment or service',()=>{
 const brief={...empty,records:[listing]};
 const plan=providerCallPrep(ref,undefined,brief,{provider:directory})!;
 assert.equal(plan.existing,false);
 assert.equal(plan.review?.lead.group,'directory');
 const markup=render(<ProviderCallPrep plan={plan}/>);
 assert.match(markup,/Directory check only/);
 assert.match(markup,/FDID 99999/);
 assert.doesNotMatch(markup,/tel:|BLS|ALS|reported stations/);
 assert.equal(providerCallPrep(ref,undefined,brief,{provider:{...directory,ref:{...ref,id:'other'}}}),undefined);
});

test('unresolved operators remain separate, even when the same provider has a prior call',()=>{
 const candidate:ResearchCandidate={dataset:'historical-stations',section:'stations',label:'Station archive',row:{
  id:'CT/8',status:'identity_conflict',reason:'Operator differs',stationReviewGap:'operator',sourceState:'CT',
  candidates:[{state:'CT',route:'registry/'+ref.id}],stationObservation:{
   name:'Lake Fire Company',street:'25 Lake St',city:'Lake',state:'CT',zip:'06000',reportedFdid:'99999',
   archiveCollectionDate:'2026-11-26',contactDateAsReported:Date.UTC(2008,2,12),
   sourceUrl:stationHistorySource+'/8',serviceLevel:'ALS',
   measurements:{NUMTRKS:44,NUMABUL:66,TOTAL_VEHI:null,FRST_MBRS:null,EMS_MBRS:null,TOTALPERS:null}}}};
 const input={provider:directory,research:[candidate]};
 const plan=providerCallPrep(ref,undefined,{...empty,records:[listing]},input)!;
 const view=render(<ProviderCallPrep plan={plan}/>);
 assert.equal(plan.review!.lead.group,'operator');
 assert.match(view,/Unconfirmed operator/);
 assert.match(view,/2008-03-12/);
 assert.match(view,/Archived station CT\/8 · collected/);
 assert.ok(!plan.review!.details.some(d=>d.value.includes('Lake Fire Company')));
 assert.ok(!view.includes('Ambulances 66'));
 const prompts=callReviewQuestions(ref,[candidate],plan.review);
 assert.ok(researchCandidateSummary(prompts[0]).question.includes(plan.ask));
 assert.equal(prompts[0].row,candidate.row);
 assert.equal(candidate.reviewQuestion,undefined);
 const previous=providerCallPrep(ref,service,b,input)!;
 assert.equal(previous.existing,true);
 assert.equal(previous.issue,'transport');
 assert.equal(previous.review?.operators.length,1);
});

test('Medicaid-only years and source-reported nonmedical scope get different questions',()=>{
 const brief={...empty,records:[listing],payments:[b.payments[0]]};
 const plan=providerCallPrep(ref,undefined,brief,{provider:directory})!;
 assert.equal(plan.review?.lead.group,'medicaid');
 assert.match(plan.reason,/1,034\.50/);
 assert.match(plan.reason,/2024, 2021/);
 assert.doesNotMatch(plan.reason,/2022/);
 const nonmedical={...service,clinical:[],noMedicalReported:true,observations:[{...service.observations[0],original:'NO MEDICAL',noMedical:true}]};
 const special=providerCallPrep(ref,nonmedical,brief,{provider:{...directory,serviceClassification:nonmedical}})!;
 assert.equal(special.review?.lead.group,'scope');
 assert.match(special.reason,/NO MEDICAL/);
 assert.equal(special.review?.details.filter(d=>d.group==='medicaid').length,1);
});

test('unit staffing is a question only when the same department reports both fields',()=>{
 const nativeRef={source:'neris' as const,state:'CT',id:'FD00000001'};
 const noMedical={original:'NO MEDICAL',source:source.label,url:source.url,date:source.date,basis:'neris-reported' as const,noMedical:true};
 const mixed={...service,noMedicalReported:true,conflictingMedicalScope:true,observations:[service.observations[0],noMedical]};
 const provider={...directory,ref:nativeRef,serviceClassification:mixed};
 type Native=NonNullable<Brief['nerisDepartmentNative']>[number];
 const native={nativeKey:'NERIS:'+nativeRef.id,jurisdiction:'CT',source,
  capabilities:{ems_services:'BLS NO TRANSPORT, NO MEDICAL'},counts:{ems_only_career_ft:0,ems_only_volunteer:2}} as Native;
 const run=(rows:Native[],base=empty)=>providerCallPrep(nativeRef,mixed,{...base,nerisDepartmentNative:rows},{provider})!;
 const plan=run([native]);
 assert.equal(plan.review?.lead.group,'staffing');
 assert.match(plan.reason,/BLS NO TRANSPORT, NO MEDICAL/);
 assert.match(plan.reason,/0 full-time · 2 volunteer/);
 assert.doesNotMatch(plan.reason,/part-time/);
 assert.match(plan.ask,/Who staffs each unit/);
 assert.equal(plan.role,'Operations chief');
 assert.equal(render(<ProviderCallPrep plan={plan}/>).split(plan.ask).length,2);
 const prior=run([native],b);
 assert.equal(prior.issue,'conflict');
 assert.equal(prior.billing[0].ALS,40);
 assert.match(render(<ProviderCallPrep plan={prior}/>),/Also ask the operations chief/);
 assert.ok(render(<ProviderCallPrep plan={prior}/>).includes(plan.ask));
 for(const rows of [
  [{...native,jurisdiction:'MA'}],[{...native,nativeKey:'NERIS:FD00000002'}],
  [{...native,counts:{}}],[{...native,counts:{ems_only_career_ft:0,firefighters_volunteer:6}}],
  [{...native,capabilities:{ems_services:'NO MEDICAL TRANSPORT'}}],
  [{...native,counts:{}},{...native,capabilities:{ems_services:'BLS NO TRANSPORT'}}],
 ]){
  const separate=run(rows);
  assert.equal(separate.review!.staffingChecks.length,0);
  assert.doesNotMatch(separate.reason,/EMS-only personnel/);
  assert.match(separate.reason,/NO MEDICAL/);
 }
 assert.equal(mixed.observations[1],noMedical);
});

test('combined NFIRS counts preserve zero, identity and reporting scope',()=>{
 const report={label:'NFIRS rescue and EMS incident reports',value:0,reportingPeriod:'2024',source,
  nativeOperationalSource:{kind:'nfirs-2024',reportingYear:2024,jurisdiction:'CT',nativeKey:'FDID:CT:99999',rescueEmsReports:0}} as Brief['publicActivity'][number];
 const plan=providerCallPrep(ref,undefined,{...empty,publicActivity:[report]},{provider:directory})!;
 assert.equal(plan.rescue,undefined);
 assert.match(plan.reason,/0 combined reports/);
 assert.match(plan.reason,/Includes rescue/);
 assert.ok(!plan.review!.details.some(d=>d.label==='NFIRS primary reports'));
 assert.equal(providerCallPrep(ref,undefined,empty,{provider:directory})?.review?.details.length,0);
});
