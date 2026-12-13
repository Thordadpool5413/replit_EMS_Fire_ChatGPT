import test from 'node:test';
import assert from 'node:assert/strict';
import {commercialAction,commercialProviderPlan,compareCommercialActions} from './commercialTerritoryPlanning';
import type {Qualification} from './opportunityQualification';
import type {ProviderEquipmentEvidence} from '../data/providerProfileEvidence';
const day='2026-12-06',q:Qualification={key:'p/monitor',projectId:'p',category:'monitor',outcome:'active-competitive',stage:'open-competitive-notice',asOf:day,freshness:'checked-today',checkedOn:day,deadline:'2026-12-12',reason:'Fixture',nextAction:'Follow notice',incumbentManufacturer:'Stryker',sources:[],limitations:[]};
test('commercial priority is not forecast; current competition ranks first and expires',()=>{
 const a=commercialAction(q),future=commercialAction({...q,outcome:'future-capital',deadline:undefined});
 assert.equal(a.band,'respond');assert.equal(a.motion,'displacement');assert.equal(a.stakeholderQuestions.length,1);
 assert.ok(compareCommercialActions(a,future)<0);assert.equal(commercialAction(q,'2026-12-07').band,'verify');
 assert.equal(commercialAction({...q,outcome:'restricted-purchasing'}).motion,'none');
 assert.equal(commercialAction({...q,outcome:'future-capital',incumbentManufacturer:'ZOLL'}).motion,'expansion');
 assert.equal(commercialAction({...q,outcome:'future-capital',incumbentManufacturer:'Unknown vendor'}).motion,'unknown');
});
test('only explicit dated incumbent observations can establish a research motion',()=>{
 const row:ProviderEquipmentEvidence={category:'monitor',manufacturer:'ZOLL',status:'In service reported',details:'Fixture',source:{label:'Inventory',date:'2025-01-01',url:'https://example.gov/asset'},assetContext:{scope:'response-fleet',quantityBasis:'dated-inventory'}};
 assert.equal(commercialProviderPlan([row],day)[0].motion,'expansion');
 assert.equal(commercialProviderPlan([{...row,status:'Service agreement'}],day)[0].motion,'unknown');
 assert.equal(commercialProviderPlan([row,{...row,manufacturer:'Stryker'}],day)[0].motion,'unknown');
 assert.deepEqual(commercialProviderPlan([],day),[]);
});

test('all commercial consumers downgrade cached capital plans when their supported planning window expires',()=>{
 const future:Qualification={...q,stage:'proposal-review',outcome:'future-capital',deadline:undefined,plannedWindow:'Estimated project period 2027-01-01 to 2027-06-30',plannedPeriod:{kind:'period',startsOn:'2027-01-01',endsOn:'2027-06-30'},nextAction:'Verify capital plan'};
 const before=commercialAction(future,'2027-06-29',Date.parse('2027-06-29T12:00:00Z'));
 assert.equal(before.band,'develop');
 const expired=commercialAction(future,'2027-06-30',Date.parse('2027-06-30T12:00:00Z'));
 assert.equal(expired.band,'verify');assert.equal(expired.outcome,'replacement-research');
 assert.equal(expired.q.stage,'proposal-review');assert.match(expired.q.plannedWindow??'',/^Previously reported window:/);
 assert.match(expired.nextAction,/current adopted capital plan/);
 const fiscal:Qualification={...future,plannedPeriod:{kind:'fiscal-year',year:2028},plannedWindow:'Reported planning fiscal year 2028'};
 assert.equal(commercialAction(fiscal,'2027-12-31').band,'develop');
 assert.equal(commercialAction(fiscal,'2028-01-01').band,'verify');
 assert.equal(commercialAction({...future,plannedPeriod:undefined},'2027-01-01').band,'verify');
 assert.equal(future.outcome,'future-capital');
});
