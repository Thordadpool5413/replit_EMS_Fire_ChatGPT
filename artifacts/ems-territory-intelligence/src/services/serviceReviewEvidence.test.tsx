import {HistoricalStationSourceFields} from "../components/HistoricalStationSourceRecords";
import {stationHistorySource,historicalStationDiscoveryFacts,stationGapLabels,stationGapQuestions,type StationReviewGap} from "./stationHistory";
import {serviceTrace} from '../../build/serviceReviewTrace';
import {compareAccounts,comparisonStates} from './sourceAccountComparison';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import test from 'node:test';
import {followUpKeys,firstFollowUp,serviceReviewNote,type FollowUp,emptyReview,checkTrace,serviceReview,type ServiceTrace} from './serviceReviewEvidence';
import {directoryChecks} from './providerVerification';
import {isCmsTransportService} from './cmsAmbulanceEvidence';
import {stationReview,candidateGroup,resolutionQuestion} from './relationshipResolution';
import {attachDirectoryServiceEdition,filterProviders,matchesDirectoryServiceFilter,DEFAULT_DIRECTORY_SERVICE_FILTER,type DirectoryProvider} from './providerCatalog';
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
 assert.deepEqual(checks.review?.flags,{mixedTier:true,pending:true,alsTier:false,blsTier:false,otherTier:false,staffLead:false,
  rosterLead:false,responseLead:false,registrationLead:false,fireResponse:false,emsStaff:false,matched:true,single:false,identity:false,als:true,bls:true,transport:true,scope:false});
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

test('one review conversation per unreported agency, including overlapping evidence',()=>{
 const rescue={fdid:'12345',year:2024,count:2,total:8};
 const roster=[{key:'STATE-EMS:fixture',source:'Roster',edition:'2026',description:'Agency roster entry only'}];
 const staff=[{id:'FD00000000',date:'2026-10-01',fire:[],staff:{pt:1}}];
 const billed=(...codes:string[])=>({...observed,roster,neris:staff,rescue,billing:[{...observed.billing[0],codes}]});
 const rows:[FollowUp,ServiceTrace][]=[
  ['mixedTier',billed('A0426','A0429')],['alsTier',billed('A0433','A0434')],
  ['blsTier',billed('A0428','A0431')],['otherTier',billed('A0430','A0434')],
  ['staffLead',{...base,neris:staff,roster,rescue}],['rosterLead',{...base,roster,rescue}],
  ['responseLead',{...base,rescue,registry:observed.registry}],['registrationLead',{...base,registry:observed.registry}],
 ];
 assert.equal(rows.length,followUpKeys.length);
 for(const [lead,t] of rows){
  const record={...p,serviceClassification:service,serviceTrace:checkTrace(t,ref)};
  const note=serviceReviewNote(service,t);
  assert.deepEqual(followUpKeys.filter(k=>note.flags[k]),[lead]);
  assert.equal(firstFollowUp(note.flags),lead);
  assert.equal(directoryChecks(record).items.find(q=>q.id==='designation')?.question,note.followUp?.question);
  for(const key of followUpKeys)assert.equal(matchesDirectoryServiceFilter(record,{...DEFAULT_DIRECTORY_SERVICE_FILTER,review:key}),key===lead);
  assert.ok(matchesDirectoryServiceFilter(record,{...DEFAULT_DIRECTORY_SERVICE_FILTER,review:'pending'}));
  assert.equal(matchesDirectoryServiceFilter(record,{...DEFAULT_DIRECTORY_SERVICE_FILTER,clinical:'ALS',review:'pending'}),false);
  assert.equal(serviceReviewNote({...service,observations:[{} as never]},t).followUp,undefined);
 }
 assert.equal(serviceReviewNote(service,base).followUp,undefined);
 assert.equal(matchesDirectoryServiceFilter({...p,serviceClassification:service},{...DEFAULT_DIRECTORY_SERVICE_FILTER,review:'pending'}),false);
});

test('the directory preserves billing units and scopes search to the exact provider',()=>{
 const line={code:'A0427',place:'F',units:17.5};
 const evidence=(lines:typeof line[])=>({...observed,billing:[{...observed.billing[0],codes:['A0427'],lines}]});
 for(const rows of [[],[line,line],[{...line,place:'X'}],[{...line,units:0}],[{...line,code:'A0429'}]]){
  assert.throws(()=>checkTrace(evidence(rows),ref));
 }
 const trace=checkTrace(evidence([line]),ref);
 const record={...p,serviceClassification:service,serviceTrace:trace};
 assert.ok(serviceReviewNote(service,trace).basis.some(v=>v.includes('A0427 (F) 17.5')));
 for(const query of ['A0427','0000000000']){
  const scope={category:'all' as const,query,countyFips:'23001',serviceFilter:{...DEFAULT_DIRECTORY_SERVICE_FILTER,review:'pending' as const}};
  assert.deepEqual(filterProviders([record,p],scope),[record]);
  assert.deepEqual(filterProviders([record],{...scope,countyFips:'23003'}),[]);
  assert.equal(compareAccounts({id:'test'},'ME',[record],query)[0].status,'Directory search only');
 }
 const malformed={...emptyReview(),pending:1,matched:1};
 const summary=measureProviderSegmentation([record]);
 assert.throws(()=>validateServiceSegmentationEdition({schemaVersion:2,state:'ME',summary,counties:{},review:{total:malformed,counties:{}}},'ME'));
});

test('a single historical candidate stays in conflict review',()=>{
 const candidate={state:'ME',route};
 assert.equal(candidateGroup({}),'none');
 assert.equal(candidateGroup({candidates:[candidate]}),'one');
 assert.equal(candidateGroup({candidates:[candidate,{state:'WA',route:'registry/fixture'}]}),'many');
 const source={candidates:[candidate],status:'identity_conflict' as const};
 const step=resolutionQuestion('historical-stations',source);
 assert.equal(step?.step,'conflict');
 assert.match(step!.question,/archive date/);
 assert.equal(compareAccounts({...source,id:'test'},'ME',[p],'')[0].status,'Retained candidate');
});

test('single station conflict filters preserve missing, padded, historical and non-USFA identifiers',()=>{
 const stationObservation={name:'Station',city:'Town',state:'FL',street:'1 Main St',zip:'32901',
  reportedFdid:' 01234 ',contactDateAsReported:null,sourceUrl:'https://example.org/1',archiveCollectionDate:'2026-11-26',
  measurements:{NUMTRKS:null,NUMABUL:null,TOTAL_VEHI:null,FRST_MBRS:null,EMS_MBRS:null,TOTALPERS:null}};
 const target={state:'FL',route:'registry/usfa:FL:01234'};
 const source={status:'identity_conflict' as const,stationObservation,candidates:[target]};
 assert.equal(stationReview(source),'sameId');
 for(const route of ['registry/usfa:FL:1234','registry/usfa:GA:01234','neris/01234'])
  assert.equal(stationReview({...source,candidates:[{...target,route}]}),'differentId');
 assert.equal(stationReview({...source,stationObservation:{...stationObservation,reportedFdid:' '}}),'noId');
 assert.equal(stationReview({...source,candidates:[target,target]}),undefined);
 assert.equal(stationReview({...source,status:'linked'}),undefined);
});

test('operator review questions stay in the ledger and historical associations reach only the linked route',()=>{
 const row={id:'FL/1',status:'identity_conflict',stationObservation:{
  name:'Station 7',street:'10 Main St',state:'FL',city:'Town',zip:'32901',reportedFdid:'01234',
  contactDateAsReported:null,archiveCollectionDate:'2026-11-26',sourceUrl:stationHistorySource+'/1',
  measurements:{NUMTRKS:1,NUMABUL:0,TOTAL_VEHI:1,FRST_MBRS:null,EMS_MBRS:null,TOTALPERS:null}}};
 const route='registry/usfa:FL:01234';
 for(const gap of Object.keys(stationGapLabels) as StationReviewGap[]){
  const held={...row,stationReviewGap:gap};
  const html=renderToStaticMarkup(<HistoricalStationSourceFields row={held}/>);
  assert.ok(html.includes(stationGapLabels[gap])&&html.includes(stationGapQuestions[gap]));
  assert.deepEqual(historicalStationDiscoveryFacts([held],'FL',route),[]);
 }
 const linked={...row,status:'linked',routes:[{state:'FL',route}],stationIdentity:{
  providerKey:'FDID:FL:01234',basis:'archive_operator_line',scope:'historical-site-measures' as const}};
 const html=renderToStaticMarkup(<HistoricalStationSourceFields row={linked}/>);
 assert.match(html,/Historical operator only/);
 assert.doesNotMatch(html,/Verified historical site association/);
 assert.deepEqual(historicalStationDiscoveryFacts([{...linked,stationObservation:{...linked.stationObservation,sourceUrl:'https://example.org/station'}}],'FL',route),[]);
 assert.match(historicalStationDiscoveryFacts([linked],'FL',route)[0].detail,/Current station location and ownership remain unconfirmed/);
 assert.deepEqual(historicalStationDiscoveryFacts([linked],'FL',route+'1'),[]);
});
