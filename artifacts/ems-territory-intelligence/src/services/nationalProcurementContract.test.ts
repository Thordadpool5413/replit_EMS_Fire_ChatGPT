import test from 'node:test';
import assert from 'node:assert/strict';
import {nationalStates,nationalScopes,nationalDailyScopes,emptyNationalScope,reconcileNationalSample,validateNationalSample,nationalRecordUrl,type NationalScopeSample} from './nationalProcurementContract';
const now=Date.parse('2026-12-06T12:00:00.000Z'),time=new Date(now).toISOString();
const record={id:'abc',number:'grant-1',recipient:'Example Fire Department',amount:0,fiscalYear:2026,start:null,end:null,url:nationalRecordUrl('fema','abc')};
const attempts=(at:number,failed=false)=>nationalDailyScopes(at).map(id=>({...emptyNationalScope(id),status:failed?'unavailable' as const:'ok' as const,attemptedAt:new Date(at).toISOString(),lastSuccess:failed?null:new Date(at).toISOString(),sourceRows:!failed&&id==='fema'?1:0,records:!failed&&id==='fema'?[record]:[]}));
test('all fifty states and DC, fixed daily sample and all rotating product scopes',()=>{
 assert.equal(nationalStates.length,51);assert.equal(new Set(nationalStates).size,51);assert.ok(nationalStates.includes('DC'));
 assert.equal(new Set(Array.from({length:5},(_,i)=>nationalDailyScopes(now+i*86400000)[2])).size,5);
 for(const state of nationalStates){const sample=reconcileNationalSample(state,undefined,attempts(now),now);assert.equal(sample.scopes.length,nationalScopes.length);assert.equal(sample.scopes.find(s=>s.id==='fema')?.records[0].amount,0);}
});
test('failed refresh preserves last valid observation and does not manufacture closure',()=>{
 const prior=reconcileNationalSample('FL',undefined,attempts(now),now);
 const next=reconcileNationalSample('FL',prior,attempts(now+86400000,true),now+86400000);
 const fema=next.scopes.find(s=>s.id==='fema')!;
 assert.equal(fema.status,'unavailable');assert.equal(fema.lastSuccess,time);assert.deepEqual(fema.records,[record]);
 assert.throws(()=>validateNationalSample(next,'TX',now+86400000));
 assert.throws(()=>reconcileNationalSample('FL',prior,attempts(now),now));
 assert.throws(()=>reconcileNationalSample('FL',undefined,attempts(now).slice(1),now));
 const bad=structuredClone(prior);bad.scopes[0].records[0].url='https://example.org/';
 assert.throws(()=>validateNationalSample(bad,'FL',now));
});
