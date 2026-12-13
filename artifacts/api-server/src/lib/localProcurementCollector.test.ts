import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectLocalState,createLocalProcurementService,laQuery} from './localProcurementCollector';
import {localWatches,localScopeIds,matterUrl,validateLocalSample} from './localProcurementContract';
const now=Date.parse('2026-12-06T12:00:00.000Z');
const json=(x:unknown)=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
test('local collector checks fixed public documents and exact legislative identity; failed refresh retains history',async()=>{
 const calls:string[]=[];
 const fetcher:typeof fetch=async(input)=>{
  const url=String(input);calls.push(url);
  const w=localWatches.find(w=>matterUrl(w)===url);
  if(w?.matter)return json({MatterId:w.matter.id,MatterGuid:w.matter.guid,MatterRestrictViewViaWeb:false,MatterTitle:'Purchase authorization',MatterFile:'2026-1',MatterStatusName:'Approved',MatterBodyName:'Board',MatterPassedDate:'2026-12-01',MatterVersion:'1'});
  const doc=localWatches.find(w=>w.url.split('#')[0]===url);
  if(doc)return new Response(doc.format==='pdf'?'%PDF-1.7 fixture':'<!doctype html><html>fixture</html>',{headers:{'content-type':doc.format==='pdf'?'application/pdf':'text/html'}});
  throw Error('Unexpected source');
 };
 const first=await collectLocalState('FL',undefined,now,fetcher);
 assert.equal(first.scopes.length,localScopeIds('FL').length);
 assert.ok(first.scopes.every(s=>s.status==='retrieved'&&s.document?.change==='baseline'));
 assert.ok(first.scopes.find(s=>s.id==='brevard-7981')?.document?.matter);
 assert.ok(calls.every(u=>new URL(u).protocol==='https:'));
 const second=await collectLocalState('FL',first,now+86400000,fetcher);
 assert.ok(second.scopes.every(s=>s.document?.change==='unchanged'));
 const outage=await collectLocalState('FL',second,now+172800000,async()=>{throw Error('offline');});
 assert.ok(outage.scopes.every(s=>s.status==='unavailable'&&s.lastSuccess===second.runAt&&s.document));
 const mismatch=await collectLocalState('FL',undefined,now,async(input)=>{
  const url=String(input);
  if(url.startsWith('https://webapi.legistar.com/'))return json({MatterId:999,MatterGuid:'wrong',MatterRestrictViewViaWeb:false});
  return fetcher(input);
 });
 assert.equal(mismatch.scopes.find(s=>s.id==='brevard-7981')?.status,'partial');
 assert.equal(mismatch.scopes.find(s=>s.id==='brevard-7981')?.document?.matter,null);
});
test('bounded LA award queries retain zero and withhold unrelated rows and conflicting identities',async()=>{
 const q=laQuery('cardiac',now);assert.equal(q.hostname,'data.lacity.org');assert.equal(q.searchParams.get('$limit'),'26');
 const sample=await collectLocalState('CA',undefined,now,async(input)=>{
  const u=new URL(String(input));
  if(u.hostname!=='data.lacity.org')throw Error('offline');
  if(!(u.searchParams.get('$where')??'').includes('defibrillator'))return json([]);
  const base={source_id:'a',name:'Cardiac monitor and defibrillator',awarddept:'Fire Department',awarddate:'2026-12-01',awardamt:'0',contractno:'C1'};
  return json([base,{...base,source_id:'b',name:'Unrelated item'},{...base,source_id:'c'},{...base,source_id:'c',awardamt:'12'}]);
 });
 const cardiac=sample.scopes.find(s=>s.id==='la-cardiac')!;
 assert.equal(cardiac.status,'partial');assert.equal(cardiac.sourceRows,4);assert.equal(cardiac.withheld,3);assert.equal(cardiac.awards[0].amount,0);
 assert.throws(()=>validateLocalSample({...sample,state:'TX'},'CA',now));
});
test('read-only local sample delivery is scoped, coalesced, and contract-identical',async()=>{
 const sample=await collectLocalState('NC',undefined,now,async()=>{throw Error('offline');});let calls=0;
 const read=createLocalProcurementService(async(input)=>{calls++;assert.match(String(input),/\/local\/NC\.json$/);return json(sample);},()=>now);
 const [x,y]=await Promise.all([read('NC'),read('NC')]);assert.deepEqual(x,y);assert.equal(calls,1);
 await assert.rejects(()=>read('../bad'));await assert.rejects(()=>read('AK'));assert.equal(calls,1);
 assert.equal(readFileSync(new URL('./localProcurementContract.ts',import.meta.url),'utf8'),readFileSync(new URL('../../../ems-territory-intelligence/src/services/localProcurementContract.ts',import.meta.url),'utf8'));
});
