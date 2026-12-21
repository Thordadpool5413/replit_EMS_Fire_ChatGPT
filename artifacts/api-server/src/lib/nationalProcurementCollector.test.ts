import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectNationalState,createNationalProcurementService} from './nationalProcurementCollector';
import {nationalDailyScopes} from './nationalProcurementContract';
const now=Date.parse('2026-12-06T12:00:00.000Z');
test('national collector uses fixed state-specific adapters and reports source failures',async()=>{
 const requests:string[]=[];
 const fetcher:typeof fetch=async(input)=>{
  const url=String(input);requests.push(url);
  if(url.startsWith('https://www.fema.gov/'))return new Response(JSON.stringify({NonDisasterAssistanceFirefighterGrants:[{id:'f1',awardNumber:'A1',vendorName:'Example Fire',vendorState:'DC',programName:'Assistance to Firefighters Grant',fiscalYear:2025,awardAmount:0}]}),{headers:{'content-type':'application/json'}});
  throw Error('Mock federal outage');
 };
 const result=await collectNationalState('DC',undefined,now,fetcher);
 assert.equal(requests.length,nationalDailyScopes(now).length);
 assert.equal(result.state,'DC');assert.equal(result.scopes.find(s=>s.id==='fema')?.records[0].amount,0);
 assert.equal(result.scopes.find(s=>s.id==='grants')?.status,'unavailable');
 assert.equal(result.scopes.filter(s=>s.status==='not-checked').length,4);
 assert.match(new URL(requests[0]).searchParams.get('$filter')??'',/vendorState eq 'DC'/);
});
test('read-only state sample loader is bounded to fixed URLs, coalesces requests and rejects wrong states',async()=>{
 const sample=await collectNationalState('DC',undefined,now,async()=>{throw Error('offline');});
 let calls=0;
 const read=createNationalProcurementService(async(input)=>{calls++;assert.match(String(input),/\/national\/DC\.json$/);return new Response(JSON.stringify(sample),{headers:{'content-type':'text/plain'}});},()=>now);
 const [a,b]=await Promise.all([read('DC'),read('DC')]);assert.deepEqual(a,b);assert.equal(calls,1);
 await assert.rejects(()=>read('../bad'));assert.equal(calls,1);
 const invalid=createNationalProcurementService(async()=>new Response(JSON.stringify(sample)),()=>now);
 await assert.rejects(()=>invalid('FL'));
 assert.equal(readFileSync(new URL('./nationalProcurementContract.ts',import.meta.url),'utf8'),readFileSync(new URL('../../../ems-territory-intelligence/src/services/nationalProcurementContract.ts',import.meta.url),'utf8'));
});
