import test from 'node:test';
import assert from 'node:assert/strict';
import type {Agency} from '../types';
import {sharedAgencyKey,toSharedEvidence} from './sharedEvidence';
import {createIntelligenceFact} from './documentedIntelligence';
import type {ReviewedSample} from './reviewedAccountPriorities';
import type {ResolveLocation} from './geographicResearch';
import {buildCoachingReview,coachingPrompt,makeCoachingTask,coachingDraftError,coachingPublicContextRef,coachingWorkflowOptions,type CoachingDraft} from './fieldCoaching';
import {makeContext,type Projection,type ProviderRef} from './providerSourceContextCore';
import {collectProductAccountEvidence} from './productAccountQualification';
const today='2026-11-25',now=Date.parse(today+'T12:00:00Z');
const agency=(id:string)=>({id,name:'Fixture '+id,stateCode:'FL',registryIdentity:{sourceName:'USFA NFDR',identifier:id,stateCode:'FL',name:'Fixture '+id,sourceUrl:'https://apps.usfa.fema.gov/registry/search',retrievedAt:'2026-11-20'}} as Agency);
const a=agency('12345'),b=agency('23456'),key=sharedAgencyKey(a)!;
const resolve:ResolveLocation=()=>({location:undefined,match:undefined});
const f=createIntelligenceFact(a,{kind:'installed-monitor',value:'Stryker LIFEPAK 15',sourceName:'Fixture City',sourceRecordId:'fixture',sourceUrl:'https://example.gov/inventory',documentDate:'2026-11-01'},'fixture',now-86400000);
const sample:ReviewedSample={agencyId:a.id,identityKey:key,checkedAt:new Date(now).toISOString(),rows:[{evidence:toSharedEvidence(a,f,now),authorUid:'editor',publishedAt:'2026-11-24T13:00:00Z',invalid:0,decisions:[{factId:f.id,action:'approved',reason:'source-checked',replacementId:'',reviewerUid:'reviewer',reviewedAt:'2026-11-24T14:00:00Z'}]}]};
const run=(selected=[a.id],samples=[sample],time=now)=>buildCoachingReview([a,b],selected,samples,[],resolve,today,now,time);
const draft:CoachingDraft={agencyId:a.id,identityKey:key,topic:'pre-call',action:'Verify current workflow',measure:'Record one supported need or gap',owner:'Internal owner',dueDate:'2026-12-01'};
test('only scoped evidence yields product-specific coaching; unknown remains discovery',()=>{
 const r=run();assert.equal(r.rows.length,1);assert.equal(r.rows[0].agency.id,a.id);
 assert.match(coachingPrompt(r.rows[0],'pre-call')!.objective,/monitor/i);
 assert.equal(coachingPrompt(r.rows[0],'deadline'),undefined);
 const missing=run([b.id],[]).rows[0];assert.ok(missing.topics.includes('document-gap'));assert.doesNotMatch(coachingPrompt(missing,'pre-call')!.objective,/monitor/i);
 assert.equal(run([a.id,a.id]).active,false);assert.equal(run([a.id],[sample],now+300000).rows.length,0);
});
test('explicit commitment creates a standalone task only, with measurable action and deadline',()=>{
 const row=run().rows[0],t=makeCoachingTask(row,draft,true,'test-id',today,now,now);
 assert.equal(t.taskOnly,true);assert.equal(t.meetingType,'Standalone task');assert.equal(t.notes,'');assert.equal(t.owner,draft.owner);assert.equal(t.dueDate,draft.dueDate);assert.match(t.nextAction,/Success measure: Record one supported need or gap/);
 assert.throws(()=>makeCoachingTask(row,draft,false,'test-id',today,now,now));
 assert.throws(()=>makeCoachingTask(row,{...draft,identityKey:'foreign'},true,'test-id',today,now,now));
 assert.throws(()=>makeCoachingTask(row,{...draft,topic:'deadline'},true,'test-id',today,now,now));
 assert.throws(()=>makeCoachingTask(row,draft,true,'test-id',today,now,now+300000));
 assert.ok(coachingDraftError({...draft,measure:' '},today));assert.ok(coachingDraftError({...draft,dueDate:'2026-02-30'},today));assert.ok(coachingDraftError({...draft,dueDate:'2026-11-24'},today));assert.ok(coachingDraftError({...draft,dueDate:'2028-01-01'},today));
});

test('coaching source context is bound to the unique selected saved account and rejects stale or conflicting identities',()=>{
 const row=run().rows[0];
 assert.deepEqual(coachingPublicContextRef(row,[a,b]),{state:'FL',source:'registry',id:'usfa:FL:12345'});
 assert.equal(coachingPublicContextRef(undefined,[a,b]),undefined);
 assert.equal(coachingPublicContextRef({...row,identityKey:'wrong'},[a,b]),undefined);
 assert.equal(coachingPublicContextRef(row,[a,{...a,id:'duplicate'}]),undefined);
 assert.equal(coachingPublicContextRef(run([a.id],[sample],now+300000).rows[0],[a,b]),undefined);
});

test('workflow coaching options require the same provider and produce bounded explicit internal drafts only',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:12345'};
 const fields=Object.entries({label:'Reported ROSC',value:17,'clinicalObservation.scope':'provider','clinicalObservation.measureId':'agency-rosc','source.label':'Synthetic department report','source.date':'2026-11-20','source.url':'https://example.gov/report'}).map(([field,value])=>({field,path:field,value}));
 const projection:Projection={groups:[{id:'quality',category:'quality',subject:'Agency quality',storage:'Fixture',rows:[fields]}],counts:{mapped:{},unmapped:{}}};
 const c=makeContext(ref,'?profile=FL/registry/usfa:FL:12345',[projection]),context={...c,productAccountEvidence:collectProductAccountEvidence(c.observations)};
 const options=coachingWorkflowOptions(ref,context,now);
 assert.ok(options.some(o=>o.id==='monitor/agency-clinical'));
 assert.ok(options.every(o=>o.action.length<=240&&o.measure.length<=240&&o.measure.includes(c.observations[0].observationId)));
 assert.ok(options.every(o=>o.limitations.includes('not evidence of device effect')));
 assert.deepEqual(coachingWorkflowOptions({...ref,id:'wrong'},context,now),[]);
 assert.deepEqual(coachingWorkflowOptions(undefined,context,now),[]);
 const chosen=options.find(o=>o.id==='monitor/agency-clinical')!;
 const next={...draft,action:chosen.action,measure:chosen.measure};
 assert.throws(()=>makeCoachingTask(run().rows[0],next,false,'no-write',today,now,now));
 const confirmed=makeCoachingTask(run().rows[0],next,true,'confirmed',today,now,now);
 assert.equal(confirmed.taskOnly,true);assert.match(confirmed.nextAction,/verified workflow requirement or an explicit evidence gap/);
});

test('coaching includes historical sites beyond the first five without crossing provider boundaries',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:12345'};
 const fields=[{field:'label',path:'label',value:'Synthetic site'}];
 const projection:Projection={groups:[{id:'quality',category:'quality',subject:'Fixture',storage:'Fixture',rows:[fields]}],counts:{mapped:{},unmapped:{}}};
 const c=makeContext(ref,'?profile=FL/registry/usfa:FL:12345',[projection]);
 const observations=Array.from({length:7},(_,i)=>({...c.observations[0],groupId:'historical-station-identity-only',scope:'station' as const,kind:'observation' as const,identityBasis:'native' as const,observationId:'obs:'+i}));
 const context={...c,observations,productAccountEvidence:collectProductAccountEvidence([])};
 const sites=coachingWorkflowOptions(ref,context,now).filter(o=>o.id.startsWith('historical-site/'));
 assert.equal(sites.length,7);
 assert.equal(sites[6].sources[0].observationId,'obs:6');
 assert.deepEqual(coachingWorkflowOptions({...ref,id:'another'},context,now),[]);
});
