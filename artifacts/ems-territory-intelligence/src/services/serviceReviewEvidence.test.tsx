import {serviceTrace} from '../../build/serviceReviewTrace';
import {compareAccounts,comparisonStates} from './sourceAccountComparison';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import test from 'node:test';
import {emptyReview,checkTrace,serviceReview,type ServiceTrace} from './serviceReviewEvidence';
import {directoryChecks} from './providerVerification';
import {isCmsTransportService} from './cmsAmbulanceEvidence';
import {attachDirectoryServiceEdition,type DirectoryProvider} from './providerCatalog';
import {classifyProviderServices} from './providerServiceClassification';
import {measureProviderSegmentation,validateServiceSegmentationEdition} from './providerSegmentationCoverage';
import {ReviewBasis} from '../components/profile/ProviderFieldChecks';

const ref={state:'ME',source:'registry',id:'usfa:ME:12345'} as const;
const route='registry/usfa:ME:12345';
const service=classifyProviderServices([]);
const base:ServiceTrace={route:'ME/'+route,registry:[],billing:[],roster:[],neris:[]};
const observed:ServiceTrace={...base,
 registry:[{npi:'0000000000',edition:'Test release',codes:['3416L0300X']}],
 billing:[{npi:'0000000000',year:2024,codes:['A0427','A0428']}],
};
const p:DirectoryProvider={ref,name:'Fixture',city:'Town',county:'23001',zip:'04000',kind:'fire'};
test('a registry category and two historical billing tiers are clues, never an ALS transport pair',()=>{
 const before=JSON.stringify(service);
 const [row]=attachDirectoryServiceEdition([p],'ME',{schemaVersion:1,state:'ME',byRoute:{[route]:service},reviewByRoute:{[route]:observed}});
 const checks=directoryChecks(row);
 assert.deepEqual(checks.review?.flags,{fireResponse:false,emsStaff:false,matched:true,single:false,identity:false,als:true,bls:true,transport:true,scope:false});
 const html=renderToStaticMarkup(<ReviewBasis review={checks.review}/>);
 for(const term of ['A0427 ALS','A0428 BLS','Land ambulance','Test release','2024'])assert.ok(html.includes(term));
 assert.ok(checks.items.find(i=>i.id==='clinical')?.question.includes('ALS and BLS'));
 assert.equal(JSON.stringify(service),before);
 assert.equal(row.serviceClassification?.clinical.length,0);
 assert.equal(row.serviceClassification?.transport.length,0);
});
test('unrelated NPIs, deactivated entries and a single source cannot corroborate a classification',()=>{
 assert.equal(serviceReview(service,base).identity,true);
 assert.equal(serviceReview(service,{...observed,billing:[]}).single,true);
 for(const update of [{deactivated:'2020'},{npi:'0000000001'}]){
  const t={...observed,registry:[{...observed.registry[0],...update}]};
  assert.equal(serviceReview(service,t).matched,false);
 }
 const t={...observed,registry:[],rescue:{year:2024,count:1,total:12,fdid:'12345'}};
 assert.equal(serviceReview(service,t).matched,true);
 assert.equal(serviceReview({...service,noMedicalReported:true},t).scope,true);
 assert.throws(()=>checkTrace({...t,rescue:{...t.rescue,fdid:'other'}},ref));
 assert.throws(()=>checkTrace({...t,rescue:{...t.rescue,count:13}},ref));
 assert.throws(()=>checkTrace({...t,route:'WA/'+route},ref));
});
test('the retained A0432 intercept is excluded from transport evidence',()=>{
 assert.equal(isCmsTransportService('A0432'),false);
 for(const code of ['A0426','A0427','A0428','A0429','A0430','A0431','A0433','A0434'])assert.ok(isCmsTransportService(code));
 assert.throws(()=>checkTrace({...observed,billing:[{...observed.billing[0],codes:['A0432']}]},ref));
});
test('reject inconsistent totals, missing source routes and stale review evidence',()=>{
 const summary=measureProviderSegmentation([]);
 const edition={schemaVersion:2,state:'ME',summary,counties:{},review:{total:emptyReview(),counties:{}}};
 assert.doesNotThrow(()=>validateServiceSegmentationEdition(edition,'ME'));
 edition.review.total.identity=1;
 assert.throws(()=>validateServiceSegmentationEdition(edition,'ME'));
 const input={schemaVersion:1 as const,state:'ME',byRoute:{[route]:service}};
 assert.throws(()=>attachDirectoryServiceEdition([p],'ME',{...input,reviewByRoute:{}}));
 assert.equal(attachDirectoryServiceEdition([{...p,serviceTrace:observed}],'ME',input)[0].serviceTrace,undefined);
});

test('a manual search never promotes a directory match or crosses a state boundary',()=>{
 const row={id:'x',sourceState:'ME',candidates:[{state:'WA',route}]};
 const list=[{...p,aliases:['Alternate Name']},{...p,ref:{...p.ref,state:'WA'}}];
 const original=JSON.stringify(list);
 assert.deepEqual(comparisonStates(row),['WA','ME']);
 assert.deepEqual(compareAccounts(row,'ME',list,''),[]);
 assert.equal(compareAccounts(row,'ME',list,'alternate town')[0].status,'Directory search only');
 assert.equal(compareAccounts(row,'ME',list,'12345').length,1);
 assert.equal(compareAccounts(row,'ME',list,'ME').length,0);
 const local={...row,candidates:[{state:'ME',route}]};
 assert.equal(compareAccounts(local,'ME',list,'')[0].status,'Retained candidate');
 assert.equal(compareAccounts({...local,routes:local.candidates},'ME',list,'')[0].status,'Existing link');
 assert.equal(JSON.stringify(list),original);
});

test('NERIS firefighting and EMS-only personnel are separate from training, clinical level and transport',()=>{
 const source={key:'NERIS:FD23000001',source:'USFA NERIS'};
 const facts={sources:[source],medicareTransportNpis:[],transportBilling:[]} as unknown as Parameters<typeof serviceTrace>[1];
 const fixture={jurisdiction:'ME',nativeKey:source.key,source:{date:'2026-11-25'},capabilities:{fire_services:'TRAINING ELF, VEHICLE RESCUE, STRUCTURAL FIREFIGHTING'},counts:{ems_only_career_pt:2,ems_only_volunteer:0}};
 const native=[fixture] as unknown as Parameters<typeof serviceTrace>[4];
 const t=serviceTrace(ref,facts,[],{},native);
 assert.deepEqual(t.neris[0].fire,['STRUCTURAL FIREFIGHTING']);
 assert.deepEqual(t.neris[0].staff,{pt:2});
 assert.equal(serviceReview(service,t).single,true);
 assert.equal(serviceReview(service,t).matched,false);
 assert.equal(serviceReview(service,t).als,false);
 assert.equal(serviceReview(service,t).transport,false);
 assert.equal(serviceReview(service,{...t,rescue:{fdid:'12345',count:2,total:4,year:2024}}).matched,true);
 fixture.jurisdiction='WA';
 assert.throws(()=>serviceTrace(ref,facts,[],{},native));
});
