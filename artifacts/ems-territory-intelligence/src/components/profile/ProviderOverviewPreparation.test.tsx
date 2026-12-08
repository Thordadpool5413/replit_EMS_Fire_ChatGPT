import React from 'react';
import assert from 'node:assert/strict';
import test from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {makeContext,routeKey,type Projection,type ProviderRef} from '../../services/providerSourceContextCore';
import {ProviderOverviewPreparationView} from './ProviderOverviewPreparation';

const ref:ProviderRef={state:'IA',source:'registry',id:'usfa:IA:85010'};
function context(projection:Projection,unavailable:string[]=[]){
 return makeContext(ref,'?'+new URLSearchParams({profile:routeKey(ref)}),[projection],unavailable);
}
const empty:Projection={groups:[],counts:{mapped:{},unmapped:{}}};
test('operational-only accounts receive the same source-bound preparation without equipment or funding',()=>{
 const fields=Object.entries({label:'Reported responders',value:0,reportingPeriod:'CY2024','source.label':'Test operational source','source.date':'2025-03-01','source.url':'https://example.gov/operations'}).map(([field,value])=>({field,path:field,value}));
 const c=context({groups:[{id:'operations',category:'operations',subject:'Reported operations',storage:'Fixture',rows:[fields]}],counts:{mapped:{},unmapped:{}}});
 const html=renderToStaticMarkup(<ProviderOverviewPreparationView context={c}/>);
 assert.equal(c.preparation.length,1);
 assert.ok(html.includes(c.preparation[0].observationId));
 assert.ok(html.includes(c.preparation[0].revisionId));
 assert.match(html,/Reported responders · 0/);
 assert.match(html,/CY2024/);
 assert.match(html,/https:\/\/example.gov\/operations/);
 assert.match(html,/Ask:/);
 assert.match(html,/1 selected preparation observations from 1 projected source records/);
 assert.match(html,/Open complete provider evidence/);
});
test('source unavailability and empty results are not represented as absent provider capabilities',()=>{
 const html=renderToStaticMarkup(<ProviderOverviewPreparationView context={context(empty,['CMS unavailable'])}/>);
 assert.match(html,/CMS unavailable/);
 assert.match(html,/missing evidence is not evidence of absence/);
 const fail=renderToStaticMarkup(<ProviderOverviewPreparationView error/>);
 assert.match(fail,/Account evidence could not be loaded/);
 assert.doesNotMatch(fail,/No eligible preparation observations/);
});

test('overview exposes qualified purchasing action even without raw preparation items',()=>{
 const c=context(empty);
 const q={key:'restricted-project',projectId:'restricted-project',category:'cpr' as const,outcome:'restricted-purchasing' as const,stage:'unlinked-lifecycle' as const,asOf:'2026-12-08',freshness:'not-checked' as const,reason:'Documented restricted purchase',nextAction:'Confirm execution through permitted channels',sources:[],limitations:[]};
 const html=renderToStaticMarkup(<ProviderOverviewPreparationView context={{...c,commercialQualification:[q]}}/>);
 assert.match(html,/overview-commercial-preparation/);
 assert.match(html,/data-outcome="restricted-purchasing"/);
 assert.match(html,/restricted-project/);
 assert.match(html,/No acquisition pursuit/);
 assert.doesNotMatch(html,/data-outcome="active-competitive"/);
});
