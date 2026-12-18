import test from 'node:test';
import assert from 'node:assert/strict';
import type {Agency} from '../types';
import {createIntelligenceFact,type IntelligenceKind} from './documentedIntelligence';
import {buildPreCallPlan,applyOperationalCallContext,formatPreCallPlan,CALL_FOCUS_LABELS,type CallFocus} from './preCallPlanning';
import {makeContext,type Projection,type ProviderRef,type Scalar} from './providerSourceContextCore';
const now=Date.parse('2026-11-24T12:00:00Z'),day=86400000;
const a={id:'registry-FDID-FL-12345',name:'Example Fire Department',stateCode:'FL',registryIdentity:{sourceName:'USFA NFDR',identifier:'12345',stateCode:'FL',name:'Example Fire Department',sourceUrl:'https://apps.usfa.fema.gov/registry/search',retrievedAt:'2026-11-20'}} as Agency;
const fact=(id:string,kind:IntelligenceKind,value:string,documentDate='2026-11-01',record='record-'+id,dueDate?:string)=>createIntelligenceFact(a,{kind,value,documentDate,sourceName:'Example City',sourceRecordId:record,sourceUrl:'https://example.gov/'+record,dueDate},id,now);
const withDocs=(...sourceFacts:ReturnType<typeof fact>[]):Agency=>({...a,sourceFacts});
const plan=(agency:Agency,focus:CallFocus='recommended',at=now)=>buildPreCallPlan(agency,[agency],focus,at);
test('recommended plan follows the actual priority signal, never merges unrelated fleet and grant documents',()=>{
 const agency=withDocs(fact('fleet','installed-monitor','LIFEPAK 15'),fact('grant','grant-awarded','$99999999'),fact('bid','procurement-open','Monitor solicitation','2026-11-01','PIN-1','2026-12-02'));
 const p=plan(agency);
 assert.equal(p.status,'document-led');assert.equal(p.topic,'Solicitation verification');assert.equal(p.priority,'Verify now');assert.equal(p.source?.factId,'bid');
 assert.equal(p.points.questions.length,3);assert.match(p.points.role,/officially designated/);assert.match(p.points.response,/authorized channel/);
 const text=formatPreCallPlan(p);assert.match(text,/https:\/\/example.gov\/PIN-1/);assert.match(text,/2026-12-02/);assert.match(text,/8 days away/);assert.doesNotMatch(text,/99999999|LIFEPAK/);
});
test('identity duplicates, invalid records and missing native identity block document-led plans',()=>{
 const agency=withDocs(fact('fleet','installed-monitor','LIFEPAK 15'));
 for(const p of [buildPreCallPlan(agency,[agency,{...agency,id:'duplicate'}],'recommended',now),buildPreCallPlan(agency,[],'installed-monitor',now),plan({...agency,registryIdentity:undefined})]){
  assert.equal(p.status,'identity-review');assert.equal(p.source,null);
 }
 const invalid={...fact('invalid','installed-monitor','ZOLL X Series'),geographicId:'other'};
 assert.equal(plan(withDocs(fact('fleet','installed-monitor','LIFEPAK 15'),invalid)).status,'evidence-review');
});
test('closure, elapsed date, reopening and conflicting issuer records cannot produce solicitation call preparation',()=>{
 const bid=fact('bid','procurement-open','Monitor solicitation','2026-11-01','PIN-1','2026-12-02'),closed=fact('close','procurement-closed','Cancelled','2026-11-02','PIN-1');
 assert.notEqual(plan(withDocs(bid,closed)).topic,'Solicitation verification');
 assert.notEqual(plan(withDocs(bid),'recommended',now+9*day).topic,'Solicitation verification');
 const re=fact('reopen','procurement-open','New solicitation','2026-11-03','PIN-1','2026-12-15');
 assert.equal(plan(withDocs(bid,closed,re)).status,'evidence-review');
 const alternate={...closed,sourceRecordId:'pin-1'};
 assert.equal(plan(withDocs(bid,alternate)).status,'evidence-review');
});
test('explicit product focus uses only that category; current ZOLL document is a workflow check, not conversion',()=>{
 const agency=withDocs(fact('fleet','installed-monitor','ZOLL X Series'),fact('vent','installed-ventilator','Hamilton T1'));
 const p=plan(agency,'installed-monitor');
 assert.equal(p.status,'document-led');assert.equal(p.source?.factId,'fleet');assert.equal(p.priority,null);
 assert.doesNotMatch(formatPreCallPlan(p),/Hamilton T1|conversion opportunity/);
 const other=plan(agency,'installed-cad');assert.equal(other.status,'discovery');assert.equal(other.source,null);assert.match(other.points.questions[0],/dispatch/);
});
test('empty, stale and flagged equipment do not become current inventory claims',()=>{
 const old=plan(withDocs(fact('old','installed-monitor','LIFEPAK 15','2023-01-01')),'installed-monitor');
 assert.equal(old.status,'discovery');assert.equal(old.source,null);
 const flagged={...withDocs(fact('fleet','installed-monitor','LIFEPAK 15')),_factReviews:[{agencyId:a.id,fieldId:'monitor.model',action:'flag',reviewedAt:'2026-11-20T00:00:00Z'}]} as Agency;
 assert.equal(plan(flagged,'installed-monitor').status,'evidence-review');
 const p=plan(a);assert.equal(p.status,'discovery');assert.equal(p.source,null);assert.equal(p.points.questions.length,3);
});
test('all focus options give three distinct questions, an objective, hypothetical objection and proposed commitment',()=>{
 for(const focus of Object.keys(CALL_FOCUS_LABELS) as CallFocus[]){
  const p=plan(a,focus);
  assert.equal(p.points.questions.length,3);assert.equal(new Set(p.points.questions).size,3);
  for(const s of [p.points.objective,p.points.opening,p.points.objection,p.points.response,p.points.role,p.points.commitment])assert.ok(s.length>10);
  assert.match(formatPreCallPlan(p),/hypothetical/);
  assert.equal(p.source,null);
 }
});
test('contract, grant, capital and award plans remain verification questions not confirmed purchasing commitments',()=>{
 const cases=[['contract-expiration','2027-01-01','Contract review'],['grant-awarded','$10000','Grant scope'],['capital-approved','Monitor capital approval','Capital planning'],['procurement-awarded','Awarded purchase','Award follow-up']] as const;
 for(const [kind,value,topic] of cases){const p=plan(withDocs(fact('doc',kind,value)));assert.equal(p.topic,topic);assert.equal(p.status,'document-led');assert.ok(p.source);assert.equal(p.points.questions.length,3);}
});

test('confirmed operational context informs the actual exploratory plan without changing priority or commercial status',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:12345'};
 const row:Record<string,Scalar>={label:'NERIS registered units (all types)',value:14,'source.label':'NERIS department directory · FD12345678','source.url':'https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer/0/query?'+new URLSearchParams({where:"neris_id = 'FD12345678'"}),'source.date':'2026-11-29',reportingPeriod:'Source exported 2026-11-29'};
 const projection:Projection={groups:[{id:'operations',category:'operations',subject:'Registered units',storage:'Fixture',rows:[Object.entries(row).map(([field,value])=>({field,path:field,value}))]}],counts:{mapped:{},unmapped:{}}};
 const context=makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:12345'),[projection]);
 const base=plan(a,'installed-monitor'),enriched=applyOperationalCallContext(base,context,ref);
 assert.equal(base.status,'discovery');assert.equal(enriched.status,base.status);
 assert.equal(enriched.priority,base.priority);assert.equal(enriched.source,base.source);
 assert.equal(enriched.points.questions[0],base.points.questions[0]);
 assert.equal(enriched.points.questions[2],base.points.questions[2]);
 assert.match(enriched.points.questions[1],/which registered units are active/);
 assert.match(enriched.context,/registered units \(all types\): 14/);
 assert.match(enriched.context,/not individual apparatus/);
 assert.match(enriched.context,/2026-11-29/);
 assert.match(formatPreCallPlan(enriched,context),/which registered units are active/);
 assert.equal(applyOperationalCallContext(base,context,{...ref,id:'wrong'}),base);
 assert.equal(applyOperationalCallContext(base,context,undefined),base);
 const documented=plan(withDocs(fact('fleet','installed-monitor','ZOLL X Series')),'installed-monitor');
 assert.equal(applyOperationalCallContext(documented,context,ref),documented);
 const reviewing=plan({...a,registryIdentity:undefined});
 assert.equal(applyOperationalCallContext(reviewing,context,ref),reviewing);
});

test('product-specific grant evidence guides discovery questions without changing commercial status',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:12345'};
 const row:Record<string,Scalar>={recordId:'grant-1',sourceField:'stateEmsObservation.purpose',start:0,family:'aed',matchedText:'AED',quantity:4,role:'grant-recipient','source.label':'Grant','source.url':'https://example.gov/grant','source.date':'2026-01-01'};
 const p:Projection={groups:[{id:'equipment-document-references',category:'equipment',subject:'Grant reference',storage:'Fixture',rows:[Object.entries(row).map(([field,value])=>({field,path:field,value}))]}],counts:{mapped:{},unmapped:{}}};
 const context=makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:12345'),[p]);
 const base=plan(a,'installed-aed'),enriched=applyOperationalCallContext(base,context,ref);
 assert.equal(enriched.status,base.status);assert.equal(enriched.priority,base.priority);assert.equal(enriched.source,base.source);
 assert.match(enriched.points.questions[0],/literal count 4/);
 assert.match(enriched.context,/not installed stock/);
 assert.equal(applyOperationalCallContext(base,context,{...ref,id:'wrong'}),base);
 const monitor=plan(a,'installed-monitor');
 assert.equal(applyOperationalCallContext(monitor,context,ref),monitor);
});

test('equipment, operating scale and explicitly scoped clinical evidence enrich one exploratory plan without changing sales status',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:12345'};
 const group=(id:string,category:string,r:Record<string,Scalar>)=>({id,category,subject:id,storage:'Fixture',rows:[Object.entries(r).map(([field,value])=>({field,path:field,value}))]});
 const src={'source.label':'Official agency report','source.url':'https://example.gov/report','source.date':'2026-01-01'};
 const projection:Projection={groups:[
  group('equipment-document-references','equipment',{...src,recordId:'grant-1',sourceField:'purpose',start:0,family:'monitor',matchedText:'LIFEPAK 15',role:'grant-recipient'}),
  group('medical-oversight','people',{...src,id:'role-1','person.name':'Reported physician',role:'Medical director'}),
  group('quality','quality',{...src,label:'Reported ROSC',value:17,'clinicalObservation.measureId':'agency-measure','clinicalObservation.scope':'agency'}),
  group('physician-scores','quality',{...src,sourceId:'physician-1',npi:'1234567890','values.Quality_category_score':99}),
 ],counts:{mapped:{},unmapped:{}}};
 const context=makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:12345'),[projection]);
 const base=plan(a,'installed-monitor'),enriched=applyOperationalCallContext(base,context,ref);
 assert.equal(enriched.status,base.status);assert.equal(enriched.priority,base.priority);assert.equal(enriched.source,base.source);
 assert.match(enriched.points.questions[0],/LIFEPAK 15/);
 assert.match(enriched.points.questions[1],/clinical leadership/);
 assert.equal(enriched.points.questions[2],base.points.questions[2]);
 assert.match(enriched.context,/Reported physician/);
 assert.match(enriched.context,/Agency-specific reported clinical measurement/);
 assert.doesNotMatch(enriched.context,/Quality_category_score/);
 assert.equal(applyOperationalCallContext(base,context,{...ref,id:'wrong'}),base);
});

test('product-specific commercial parties add end-user verification without changing a qualified status',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:12345'};
 const base=plan(a,'installed-monitor');
 const c=makeContext(ref,'?profile='+encodeURIComponent('FL/registry/usfa:FL:12345'),[]);
 const source={label:'Official report',date:'2026-01-01',url:'https://example.gov/report'};
 const party={role:'historically-reported-end-user' as const,name:'Example Fire Department',recordId:'native',category:'monitor' as const,source,relationship:'source-reported' as const,basis:'Dated equipment use only',currentAuthorityVerified:false as const,currentEndUserVerified:false as const};
 const context={...c,commercialParties:[party]};
 const enriched=applyOperationalCallContext(base,context,ref);
 assert.equal(enriched.status,base.status);assert.equal(enriched.priority,base.priority);
 assert.match(enriched.context,/Example Fire Department/);assert.match(enriched.points.questions[2],/actually received or operates/);
 assert.equal(applyOperationalCallContext(plan(a,'installed-aed'),context,ref).context,plan(a,'installed-aed').context);
 assert.equal(applyOperationalCallContext(base,context,{...ref,id:'wrong'}),base);
});

test('pre-call research keeps held station prompts separate and rejects unrelated candidate routes',()=>{
 const ref:ProviderRef={state:'FL',source:'registry',id:'usfa:FL:12345'};
 const base=plan(a,'installed-monitor');
 const c=makeContext(ref,'?profile=FL/registry/usfa:FL:12345',[]);
 const row={id:'example',status:'identity_conflict' as const,reason:'Conflicting FDID',sourceState:'FL',candidates:[{state:'FL',route:'registry/'+ref.id}]};
 const candidate={dataset:'historical-stations',section:'stations',label:'Station archive',row};
 const enriched=applyOperationalCallContext(base,{...c,researchCandidates:[candidate,candidate]},ref);
 assert.match(enriched.preparation,/Verify 1 candidate record: Is this historical station/);
 assert.match(enriched.context,/Unconfirmed research only/);
 assert.equal(enriched.priority,base.priority);
 assert.deepEqual(enriched.points.questions,base.points.questions);
 assert.match(formatPreCallPlan(enriched),/Is this historical station/);
 const unrelated={...candidate,row:{...row,candidates:[{state:'FL',route:'registry/other'}]}};
 assert.doesNotMatch(applyOperationalCallContext(base,{...c,researchCandidates:[unrelated]},ref).preparation,/candidate record/);
});
