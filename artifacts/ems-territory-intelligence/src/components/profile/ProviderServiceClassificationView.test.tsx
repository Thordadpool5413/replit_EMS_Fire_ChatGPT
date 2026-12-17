import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProviderServiceClassificationView} from './ProviderServiceClassificationView';
import {classifyProviderServices,matchesProviderService,mergeReportedCredentialServices} from '../../services/providerServiceClassification';
import type {ProviderEvidence} from '../../data/providerProfileEvidence';

const evidence:ProviderEvidence={registryKey:'NERIS:FD12345678',registryName:'Fixture',serviceCapabilities:[{label:'NERIS reported EMS capabilities',value:'ALS NO TRANSPORT, BLS TRANSPORT, NO MEDICAL',source:{label:'NERIS department directory',date:'2026-11-29',url:'https://example.gov/source'}}]};

test('functional and compact service classifications retain the same source designations and do not invent pairings',()=>{
 const service=classifyProviderServices([],evidence);
 assert.ok(!matchesProviderService(service,'ALS','Transport'));
 assert.ok(matchesProviderService(service,'ALS','Nontransport'));
 assert.ok(matchesProviderService(service,'BLS','Transport'));
 for(const compact of [true,false]){
   const html=renderToStaticMarkup(<ProviderServiceClassificationView service={service} compact={compact}/>);
   assert.match(html,/Clinical: BLS \/ ALS/);
   assert.match(html,/Transport: Transport \/ Nontransport/);
   assert.match(html,/ALS NO TRANSPORT/);
   assert.match(html,/BLS TRANSPORT/);
   assert.match(html,/Conflicting medical scope/);
   assert.match(html,/2026-11-29/);
   assert.match(html,/https:\/\/example\.gov\/source/);
   assert.match(html,/Only the original source designation establishes a reported pairing/);
 }
});
test('missing service designation is not a negative capability; unsafe source URLs stay unlinked',()=>{
 const empty=renderToStaticMarkup(<ProviderServiceClassificationView service={classifyProviderServices([])}/>);
 assert.match(empty,/Clinical: Unknown/);
 assert.match(empty,/Transport: Unknown/);
 assert.doesNotMatch(empty,/No medical services reported by NERIS/);
 const unsafe={...evidence,serviceCapabilities:evidence.serviceCapabilities!.map(r=>({...r,source:{...r.source,url:'javascript:alert(1)'}}))};
 const html=renderToStaticMarkup(<ProviderServiceClassificationView service={classifyProviderServices([],unsafe)}/>);
 assert.match(html,/ALS NO TRANSPORT/);
 assert.doesNotMatch(html,/javascript:/);
});


test('linked Missouri credential context reaches compact and full source-reported classification rendering',()=>{
 const service=mergeReportedCredentialServices(classifyProviderServices([]),[{credential:'1015',scope:'ground',classification:'Ground Ambulance',organization:'Fixture',street:'',city:'',zip:'',county:'',reportedState:'MO',sourceUrl:'https://data.mo.gov/resource/e7p8-a69d.json'}],'2026-12-02');
 for(const compact of [true,false]){const html=renderToStaticMarkup(<ProviderServiceClassificationView service={service} compact={compact}/>);assert.match(html,/Clinical: Unknown/);assert.match(html,/Transport: Transport/);assert.match(html,/Ground Ambulance/);assert.match(html,/Credential 1015/);assert.match(html,/2026-12-02/);assert.match(html,/not independent confirmation of active authority/);}
});

test('canonical provider views use preloaded exact directory classification instead of partial brief',async()=>{
 const {QueryClient,QueryClientProvider}=await import('@tanstack/react-query');
 const ref={state:'FL',source:'registry' as const,id:'usfa:FL:01001'};
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 const service=classifyProviderServices([],evidence);
 client.setQueryData(['canonical-service-classification','FL'],[{ref,serviceClassification:service}]);
 const html=renderToStaticMarkup(<QueryClientProvider client={client}><ProviderServiceClassificationView record={ref} service={classifyProviderServices([])}/></QueryClientProvider>);
 assert.match(html,/ALS NO TRANSPORT/);
 assert.match(html,/Conflicting medical scope/);
 assert.doesNotMatch(html,/Canonical service classification unavailable/);
 const wrong=renderToStaticMarkup(<QueryClientProvider client={client}><ProviderServiceClassificationView record={{...ref,id:'usfa:FL:01002'}} service={classifyProviderServices([])}/></QueryClientProvider>);
 assert.match(wrong,/Canonical service classification unavailable/);
 assert.match(wrong,/Not established in loaded sources/);
 assert.doesNotMatch(wrong,/ALS NO TRANSPORT/);
 client.clear();
});

test('Texas first-responder source, dates and scope render in both profile consumers without implying clinical level',()=>{
 const service=classifyProviderServices([{stateCode:'TX',registryKey:'TX-DSHS:registration:109017',identifier:'First responder registration 109017',
  source:{name:'Texas DSHS source roster',url:'https://www.dshs.texas.gov/sites/default/files/CP-EMSTraumaSystems/compliance/docs/emsfirstresponderroster.xlsx',date:'Retrieved 2026-12-02'},
  registryFields:[{label:'License type',value:'First Responder Organization'},{label:'License rank',value:'First Responder'},{label:'Roster status',value:'Current'},{label:'Issued',value:'2025-12-01'},{label:'Expires',value:'2027-12-01'}]} as Parameters<typeof classifyProviderServices>[0][number]]);
 assert.equal(service.observations.length,1);
 for(const compact of [true,false]){
  const html=renderToStaticMarkup(<ProviderServiceClassificationView service={service} compact={compact}/>);
  assert.match(html,/Clinical: Unknown/);assert.match(html,/Transport: Nontransport/);
  assert.match(html,/Credential 109017/);assert.match(html,/Issued 2025-12-01/);assert.match(html,/Term ends 2027-12-01/);
  assert.match(html,/Registration scope/);assert.match(html,/does not rule out separate transport operations/);
 }
 assert.doesNotMatch(renderToStaticMarkup(<ProviderServiceClassificationView service={classifyProviderServices([])}/>),/Texas first-responder registration/);
});

test('Ohio source reported clinical scope renders original and normalized service level without transport',()=>{
 const source='Ohio Department of Public Safety Division of EMS',url='https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list';
 const scopeSourceUrl='https://codes.ohio.gov/ohio-revised-code/section-4766.01';
 const service:Parameters<typeof ProviderServiceClassificationView>[0]['service']={...classifyProviderServices([]),clinical:['ALS','Paramedic'],observations:[{original:'Paramedic',clinical:['Paramedic','ALS'],source,url,date:'2026-12-01',basis:'oh-roster-clinical-scope',credentialId:'01-123',scopeSourceUrl}]};
 for(const compact of [true,false]){
  const html=renderToStaticMarkup(<ProviderServiceClassificationView service={service} compact={compact}/>);
  assert.match(html,/Clinical: ALS \/ Paramedic/);
  assert.match(html,/Transport: Unknown/);
  assert.match(html,/01-123/);
  assert.match(html,/https:\/\/codes\.ohio\.gov\/ohio-revised-code\/section-4766\.01/);
 }
});
