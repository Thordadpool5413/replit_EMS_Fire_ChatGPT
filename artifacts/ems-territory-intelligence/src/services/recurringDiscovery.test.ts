import test from 'node:test';
import assert from 'node:assert/strict';
import {loadRecurringDiscovery} from './recurringDiscovery';
import {FEED_SCOPE_IDS,validateDiscoveryFeed,feedSourceHealth} from './recurringDiscoveryContract';

test('inbox loader accepts available and failed-source scopes and omits browser credentials',async()=>{
 const runAt=new Date().toISOString();
 const feed={schemaVersion:2,runAt,items:[],evicted:0,conflictingIds:0,scopes:FEED_SCOPE_IDS.map((id,i)=>({id,status:i?'unavailable':'ok',sourceRows:0,withheld:0,hasMore:false,lastSuccess:i?null:runAt}))};
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async(url,init)=>{
   assert.equal(url,'/api/discovery/feed');assert.equal(init?.credentials,'omit');assert.equal(init?.cache,'no-store');
   return Response.json(feed);
  };
  const result=await loadRecurringDiscovery(new AbortController().signal);
  assert.deepEqual(result,validateDiscoveryFeed(feed));assert.equal(feedSourceHealth(result).unavailable,14);
 }finally{globalThis.fetch=original;}
});
test('inbox loader surfaces total outages and rejects invalid responses',async()=>{
 const original=globalThis.fetch;
 try{
  for(const status of [502,503]){
   globalThis.fetch=async()=>new Response('unavailable',{status});
   await assert.rejects(loadRecurringDiscovery(new AbortController().signal),/unavailable/);
  }
  globalThis.fetch=async()=>Response.json({});
  await assert.rejects(loadRecurringDiscovery(new AbortController().signal),/Invalid/);
 }finally{globalThis.fetch=original;}
});
