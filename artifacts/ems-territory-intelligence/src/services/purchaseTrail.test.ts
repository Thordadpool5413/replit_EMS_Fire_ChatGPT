import assert from 'node:assert/strict';
import test from 'node:test';
import {expandedProviderRecords} from '../data/providerSourceExpansion';
import {purchaseTrails} from './purchaseTrail';
import type {LifecycleEvent,PurchasingLifecycle} from './purchasingLifecycleResolution';

test('retained Cache County receipt does not imply deployment and Middletown is a public site',()=>{
  const load=(key:string)=>purchaseTrails([],expandedProviderRecords.find(r=>r.registryKey===key)!.equipment!,a=>a.model!);
  const [cache]=load('FDID:UT:05002');
  assert.equal(cache.status,'Receipt documented');
  assert.deepEqual(cache.steps.map(s=>[s.stage,s.date]),[['Order','2021'],['Receipt','2022'],['Payment','2022']]);
  assert.match(cache.ask,/serial numbers/);
  const [site]=load('FDID:RI:01900');
  assert.match(site.title,/Public access program/);
  assert.equal(site.steps[0].date,'2024-03');
  assert.equal(site.status,'Dated use or deployment');
});

const event:LifecycleEvent={projectId:'abc',category:'aed',scopeId:'line1',relation:'exact-product',stage:'ordered',
  recordId:'order',date:'2024-03',source:{label:'Fixture',date:'2024',url:'https://example.org'},detail:''};
function grouped(...events:LifecycleEvent[]){
  const project:PurchasingLifecycle={projectId:'abc',events,scopes:[],transactionStages:[],relatedStages:[],authorities:[],nextAction:'',limitation:''};
  return purchaseTrails([project],[],()=>'' );
}
test('matching stages require the same project, category and line',()=>{
  const received={...event,recordId:'slip',stage:'received',date:'2024-04-01'};
  const results=grouped(event,received,{...event,stage:'deployed',scopeId:'line2'},
    {...event,stage:'installed',category:'monitor'},{...event,stage:'deployed',relation:'program-context'},
    {...event,stage:'paid',relation:'transaction-only'});
  assert.deepEqual(results.map(r=>r.status),['Receipt documented','Dated use or deployment','Dated use or deployment','Related program only','Transaction only']);
  assert.equal(results[0].steps.length,2);
  assert.equal(grouped(event,{...received,date:'2023'})[0].status,'Check event dates');
  assert.equal(grouped(event,{...received,date:'2024-03-15'})[0].status,'Receipt documented');
  assert.equal(grouped({...event,scopeId:null})[0].status,'Confirm the line item');
  assert.equal(grouped({...event,stage:'cancelled'},{...event,stage:'installed'})[0].status,'Conflicting project records');
});
