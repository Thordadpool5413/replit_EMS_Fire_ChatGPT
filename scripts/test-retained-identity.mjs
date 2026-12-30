import {registryIdentityKey} from '../shared/registryIdentity.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {routeIdentity,reconcile} from '../shared/retainedReconciliation.mjs';
const route={slug:'registry/usfa:OH:123'};
const saved={id:'one',payload:{stateCode:'OH',registryIdentity:{identifier:'123',stateCode:'OH',sourceName:'USFA NFDR'}}};
test('Namespace and jurisdiction isolation',()=>{
 assert.equal(routeIdentity('OH',route.slug),'FDID:OH:123');
 assert.equal(routeIdentity('OH','state-ems/123'),'STATE-EMS:OH:agency-code:123');
 assert.equal(routeIdentity('FL','registry/usfa:OH:123'),undefined);
 assert.equal(routeIdentity('TX','regional-ems/TX-DSHS:license:123456'),undefined);
 assert.equal(routeIdentity('MA','state-ems/123'),undefined);
 assert.equal(routeIdentity('NY','neris/ABC'),'NERIS:ABC');
});
test('Exact links require one unblocked owner and unique route',()=>{
 const run=(rows,refs=[route])=>reconcile('OH',refs,rows);
 assert.equal(run([saved]).entries[0].agencyId,'one');
 assert.equal(run([saved],[route,route]).entries[0].status,'duplicate');
 assert.equal(run([saved,{id:'two',payload:{fdid:'123',stateCode:'OH'}}]).entries[0].status,'ambiguous');
 assert.equal(run([{id:'two',payload:{fdid:'123',stateCode:'OH'}}]).entries[0].status,'held');
 assert.equal(run([{...saved,payload:{...saved.payload,fdid:'321'}}]).entries[0].status,'held');
 assert.deepEqual(run([saved],[{slug:'neris/123'}]).unmatched,['one']);
 assert.equal(run([]).entries[0].status,'unlinked');
});

import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { createHash } from 'node:crypto';
const code=readFileSync(new URL('../artifacts/api-server/src/routes/retainedIdentity.ts',import.meta.url),'utf8');
const moduleFactory=Function('registryIdentityKey','reconcile','createHash','pool','agencyWorkspaceRole',stripTypeScriptTypes(code.replace(/^import .*;$/gm,'').replace(/^export /gm,''))+';return {sources,mountIdentity,identityQueue,coreCoverage}').bind(null,registryIdentityKey);
test('Do not disclose notes or certify unknown fields',()=>{
 const {sources}=moduleFactory();
 const entry={sourceName:'Fixture',sourceRecordId:'Source',reviewed:true,note:'private text'};
 const results=sources({aedFleet:entry,newField:entry});
 assert.equal(results[0].reviewed,true);
 assert.equal(results[1].reviewed,false);
 assert.ok(!JSON.stringify(results).includes('private text'));
});
test('Server checks owner, role, token, and withdrawal history',async()=>{
 let last,handler;
 const client={release(){},async query(sql,args){
  if(sql.includes('AS routes'))return {rows:[{routes:[route],saved:[{...saved,revision:1}]}]};
  if(sql.includes('to_regclass'))return {rows:[{ready:true}]};
  if(sql.includes('ORDER BY revision'))return {rows:[last]};
  if(sql.includes('INSERT INTO')){
   last={revision:args[2]+1,agency_id:args[3],registry_key:args[4],saved_revision:args[5],decision:args[6]};
   return {rowCount:1};
  }
  if(sql.includes('factEvidence'))return {rows:[{facts:{aedFleet:{}}}]};
  return {};
 }};
 const {mountIdentity}=moduleFactory(reconcile,createHash,{connect:async()=>client},x=>x);
 mountIdentity({get(path,fn){handler=fn},post(){}},new Set(['OH']),/^registry\//);
 async function run(body,user='editor',header=user){
  const res={status(s){this.code=s;return this},json(d){this.data=d},sendStatus(s){this.code=s}};
  await handler({method:body?'POST':'GET',isAuthenticated:()=>!!user,headers:{'x-atlas-workspace':header},
   user:{id:user},params:{state:'OH',slug:route.slug},is:()=>true,body},res);
  return res;
 }
 assert.equal((await run(undefined,'')).code,403);
 assert.equal((await run(undefined,'editor','other')).code,403);
 const first=(await run()).data;
 assert.equal((await run(first,'viewer')).code,403);
 assert.equal((await run(first)).code,201);
 assert.equal((await run(first)).code,409);
 const active=(await run()).data;
 assert.equal(active.decision,'linked');
 assert.equal(active.sources.length,1);
 assert.equal((await run(active)).code,201);
 assert.equal((await run()).data.sources.length,0);
});

test('identity worklist partitions all routes, keeps collisions separate and never returns account payloads',async()=>{
 const routes=[route,{slug:'regional-ems/123'},...Array.from({length:23},(_,i)=>({slug:'neris/A'+i}))];
 const {identityQueue}=moduleFactory(reconcile,createHash,{query:async()=>({rows:[{routes,saved:[{...saved,id:'private-id'}]}]})});
 const first=await identityQueue('OH','exceptions',0);
 const next=await identityQueue('OH','exceptions',1);
 assert.equal(first.profiles,25);
 assert.equal(first.counts.exact,1);
 assert.equal(first.total,24);
 assert.equal(first.items.length,20);
 assert.equal(next.items.length,4);
 assert.equal(new Set([...first.items,...next.items].map(x=>x.slug)).size,24);
 assert.equal((await identityQueue('OH','unsupported',0)).total,1);
 assert.ok(!JSON.stringify(await identityQueue('OH','exact',0)).includes('private-id'));
});

test('two source fields preserve unknown, disagreement and withdrawal independently',()=>{
 const {coreCoverage}=moduleFactory();
 const key='FDID:OH:123';
 const evidence={sourceName:'Fixture',sourceRecordId:'fixture-1',geographicLevel:'agency'};
 const record={primary:key,address:'Original',facts:{departmentRegistry:evidence,providerAddress:evidence}};
 const before=coreCoverage(key,record,null);
 assert.equal(before.confirmed,null);
 assert.equal(before.supported,2);
 assert.equal(coreCoverage(key,{...record,address:''},[]).supported,1);
 assert.equal(coreCoverage(key,{...record,primary:'FDID:OH:99'},[]).supported,0);
 const decision={topic:'providerAddress',status:'confirmed',source:'Sample',observed:'2026-01-02',value:'Original'};
 assert.equal(coreCoverage(key,record,[decision]).confirmed,1);
 const conflict=coreCoverage(key,record,[{...decision,value:'Alternative'}]);
 assert.equal(conflict.rows[1].conflict,true);
 assert.equal(conflict.supported,1);
 assert.equal(conflict.confirmed,0);
 assert.equal(coreCoverage(key,record,[{...decision,status:'withdrawn'}]).confirmed,0);
});

test('registry priority, family totals and page evidence stay separate from saved relationships',async()=>{
 const npi={slug:'registry/nppes:1234567893'};
 const routes=[{slug:'location-1'},{slug:'neris/A'},route,{slug:'state-ems/456'},npi,{slug:'registry/nppes:1234567890'}];
 const point={slug:npi.slug,lat:0,lon:0,key:'one'};
 const {identityQueue}=moduleFactory(reconcile,createHash,{query:async(sql,[state,slugs]=[])=>{
   if(sql.includes('to_regclass'))return {rows:[{ready:false}]};
   assert.equal(state,'OH');
   if(!slugs)return {rows:[{routes,saved:[]}]};
   assert.ok(slugs.length<=20);
   return {rows:[{slug:npi.slug,sections:[null,{title:'Payer',items:['private detail 1234567893 2024','12345678930 2023','2025 different NPI',' ',null]}],
     points:[point,point,{...point,slug:route.slug,key:'wrong'},{...point,lat:91,key:'bad'}]}]};
 }});
 const first=await identityQueue('OH','exceptions',0,'priority');
 assert.deepEqual(first.items.map(x=>x.family),['NPI','STATE-EMS','FDID','NERIS']);
 assert.deepEqual(first.unresolved,{NPI:1,'STATE-EMS':1,FDID:1,NERIS:1,other:2});
 assert.equal(first.total,4);
 assert.deepEqual(first.items[0].summary,{sites:1,sections:[{title:'Payer',count:3}],yearMentions:['2024']});
 assert.equal(first.items[1].summary,null);
 assert.ok(!JSON.stringify(first).includes('private detail'));
 for(const row of first.items)assert.deepEqual((await identityQueue('OH','unlinked',0,row.family)).items,[row]);
 assert.equal((await identityQueue('OH','unsupported',0,'other')).total,2);
 assert.equal((await identityQueue('OH','exact',0,'priority')).total,0);
});

const historyCode=readFileSync(new URL('../artifacts/ems-territory-intelligence/src/services/privateSourceHistory.ts',import.meta.url),'utf8');
const historyFactory=(deps={})=>Function(...Object.keys(deps),stripTypeScriptTypes(historyCode.replace(/^import .*;$/gm,'').replace(/^export /gm,''))+';return {payerScope,registryRows,readSourceHistory,crosswalkRows}')(...Object.values(deps));
test('billing overlap counts distinct original routes and never promotes a source address',()=>{
 const {payerScope}=historyFactory();
 const id='1234567893',slug='registry/nppes:'+id;
 const original={state:'OH',route:slug};
 const row={id,status:'linked',billingReference:{npi:id},routes:[original,original]};
 const audit=rows=>payerScope(rows,'OH',slug,id);
 assert.deepEqual(audit([row]),{count:1,shared:false});
 assert.deepEqual(audit([{...row,routes:[original,{state:'FL',route:'neris/A'}]}]),{count:2,shared:true});
 assert.equal(audit([row,row]),undefined);
 assert.equal(audit([{...row,status:'held'}]),undefined);
 assert.equal(audit([{...row,routes:[{...original,state:'FL'}]}]),undefined);
 assert.equal(audit([{...row,billingReference:{npi:'other'}}]),undefined);
});
test('retain source credentials, zero counts and location-only references without inventing an FDID',()=>{
 const {registryRows}=historyFactory({profileSourceKey:ref=>ref.id});
 const ref={id:'code',state:'OH'};
 const profile={stateCode:'OH',registryKey:'code',identity:{serviceLevel:'EMT',licenseExpiresAt:'2027-01-01'},reportedStationCount:0};
 const fields=registryRows(profile,ref);
 assert.deepEqual(fields.slice(2).map(f=>f.value),['EMT','2027-01-01','0']);
 assert.throws(()=>registryRows(profile,{...ref,state:'FL'}));
 assert.throws(()=>registryRows(profile,{...ref,id:'other'}));
 const site={...ref,id:'usfa:OH:location-1'};
 assert.throws(()=>registryRows(profile,site));
 assert.equal(registryRows({...profile,registryKey:undefined},site)[1].value,site.id);
});
test('one unavailable payer cannot erase another or become a numeric zero',async()=>{
 const {readSourceHistory}=historyFactory({profileSourceKey:()=> 'NPI:1234567893',
   validateNpiCheckDigit:npi=>({isValid:npi==='1234567893'}),loadPublicProviderProfile:async()=>undefined,
   loadProviderBillingSourceRecords:async()=>[],loadMedicareSnapshot:async()=>{throw Error('unavailable')},
   loadRetainedMedicaidYears:async()=>({'2023':[10,0]}),retainedMedicaidRows:Object.entries});
 const ref={state:'OH',source:'registry',id:'nppes:1234567893'};
 const result=await readSourceHistory(ref,new AbortController().signal);
 assert.equal(result.medicare.status,'rejected');
 assert.deepEqual(result.medicaid.value,[['2023',[10,0]]]);
 assert.equal(result.scope.value,undefined);
 await assert.rejects(readSourceHistory({...ref,id:'nppes:invalid'}));
});
test('regional crosswalks retain competing possibilities and reject wrong jurisdictions',()=>{
 const {crosswalkRows}=historyFactory();
 const listing={source:'regional-ems',state:'TX',id:'TX-DSHS:license:123456'};
 const candidate={sourceKey:'FDID:TX:123',source:'USFA',name:'Fixture'};
 const rows=crosswalkRows(listing,listing.id,[candidate,{...candidate,sourceKey:'FDID:TX:124'}]);
 assert.equal(rows.length,2);
 assert.ok(rows.every(row=>row.label.startsWith('Unconfirmed')));
 assert.throws(()=>crosswalkRows(listing,'another',[candidate]));
 assert.throws(()=>crosswalkRows({...listing,state:'NY'},listing.id,[candidate]));
});
test('compare normalized FDIDs but retain original spelling for USFA staffing',async()=>{
 const ref={state:'WA',source:'registry',id:'usfa:WA:ab123'};
 const {readSourceHistory}=historyFactory({profileSourceKey:()=> 'FDID:WA:ab123',
  loadPublicProviderProfile:async()=>({registryKey:'FDID:WA:AB123',stateCode:'WA'}),
  loadUsfaProfileOperations:async(state,key)=>({state,key})});
 const result=await readSourceHistory(ref,new AbortController().signal);
 assert.equal(result.registry.status,'fulfilled');
 assert.deepEqual(result.operations.value,{state:'WA',key:'FDID:WA:ab123'});
});

const panelSource=readFileSync(new URL('../artifacts/ems-territory-intelligence/src/services/privateProviderPanel.ts',import.meta.url),'utf8');
const {fieldCoverage,sourceFields,regionalComparison}=Function(stripTypeScriptTypes(panelSource.replace(/^import .*;$/gm,'').replace(/^export /gm,''))+';return {fieldCoverage,sourceFields,regionalComparison}')();
test('state scoped regional targets are leads, duplicate and missing routes are held',()=>{
 const ref={source:'regional-ems',state:'TX'};
 const row={ref:{state:'TX',source:'registry',id:'usfa:TX:1'}};
 const keys=['FDID:TX:1','FDID:TX:1','FDID:NY:2'];
 const matches=regionalComparison(ref,[row,{ref:{state:'NY',source:'registry',id:'usfa:NY:2'}}],keys);
 assert.equal(matches.length,2);
 assert.equal(matches[0].route,'registry/usfa:TX:1');
 assert.equal(matches[1].route,undefined);
 assert.equal(regionalComparison(ref,[row,row],keys)[0].route,undefined);
});
test('field register deduplicates current reports, preserves zero, removes withdrawals and blocks disputes',()=>{
 const register={fields:{fleet:['units','model']},supplements:{fleet:['model','replacement']},labels:{},topics:{}};
 const report=(task,revision,status)=>({task,revision,entry:{topic:'fleet',units:'0',model:'M',replacement:'unknown',status,source:'Inventory',observed:'2026-01-01'}});
 const run=reviews=>fieldCoverage(register,new Set(['fleet.model']),new Set(),reviews);
 const first=report('unit',1,'confirmed');
 assert.equal(run(null).confirmed,null);
 assert.equal(run([first]).total,3);
 assert.equal(run([first,report('duplicate',1,'confirmed')]).supported,2);
 assert.equal(run([report('unit',2,'withdrawn'),first]).supported,1);
 assert.equal(run([first,report('unit',2,'disputed')]).supported,0);
 assert.equal(run([first,report('unit',2,'disputed'),report('unit',3,'confirmed')]).confirmed,2);
});
test('claims and proposals cannot establish an operational designation, award or installed fleet',()=>{
 const h={scope:{status:'fulfilled',value:{shared:false}},registry:{status:'rejected'},npi:'1234567893',medicare:{status:'fulfilled',value:{rows:[{}]}},medicaid:{status:'rejected'}};
 const p={detail:{evidence:{medicalOversight:[{role:'Medical Director',person:{name:'Fixture'}}],equipment:[{status:'Proposed purchase',model:'M'}],funding:[{status:'Requested',amount:5},{status:'Awarded',amount:0}]}}};
 const {source}=sourceFields(p,h,[]);
 assert.deepEqual([...source].sort(),['finance.billingId','finance.payer','grant.amount','grant.currency','medical.director']);
 const service={observations:[{}],clinical:['ALS'],transport:['Transport']};
 assert.ok(sourceFields({service},h,[]).source.has('operations.level'));
 assert.equal(sourceFields({service:{...service,conflictingMedicalScope:true}},h,[]).blocked.size,2);
});
test('asset disputes leave a separate current observation searchable and countable',()=>{
 const register={fields:{fleet:['units','model']},supplements:{fleet:['replacement','owner']},labels:{},topics:{}};
 const a={task:'first',revision:1,entry:{topic:'fleet',model:'A',status:'confirmed',source:'Roster',observed:'2026-01-01'}};
 const b={...a,task:'second',entry:{...a.entry,model:'B'}};
 const dispute={task:'first',revision:2,entry:{topic:'fleet',status:'disputed'}};
 const score=fieldCoverage(register,new Set(),new Set(),[dispute,b,a]);
 assert.equal(score.confirmed,1);
 assert.equal(score.groups[0].fields.find(f=>f.key==='fleet.model').separateDispute,true);
 assert.equal(score.groups[0].fields.find(f=>f.key==='fleet.owner').status,'Gap');
});
test('keep cohorts, reporting dates and account payer observations separate',()=>{
 const o={measureId:'a',scope:'provider',kind:'outcome',cohort:'Pediatric cases',numerator:0,denominator:8};
 const p={detail:{evidence:{quality:[{clinicalObservation:o,format:'percent',reportingPeriod:'CY2025',label:'ROSC'}]}}};
 const h={scope:{status:'fulfilled',value:{shared:false}},registry:{status:'rejected'},npi:'1234567893',medicare:{status:'rejected'},medicaid:{status:'fulfilled',value:[{year:'2024',paidCents:125}]}};
 const r=sourceFields(p,h,[]);
 assert.deepEqual([...r.values.get('finance.amount')],['1.25']);
 assert.ok(!sourceFields(p,{...h,scope:{status:'fulfilled',value:{shared:true}}},[]).source.has('finance.amount'));
 assert.ok(!sourceFields(p,{...h,scope:{status:'rejected'}},[]).source.has('finance.billingId'));
 assert.deepEqual([...r.values.get('outcome.numerator')],['0']);
 assert.ok(r.source.has('outcome.population'));
 assert.deepEqual([...r.values.get('outcome.start')],['2025-01-01']);
 o.denominator=null;
 assert.ok(!sourceFields(p,h,[]).source.has('outcome.numerator'));
});

test('department sites, active units and assigned reserves stay separate from capital requests',()=>{
 const history={registry:{status:'rejected'}};
 const evidence={
   stationDirectory:{stations:[{name:'First',address:'1 Main',category:'Department'},{address:'Shared',category:'Shared'}]},
   operations:[{label:'Units in service',value:4},{label:'Reserve units',value:2},{label:'Units in production',value:9}],
   equipment:[{status:'Proposed purchase',quantity:15,assetContext:{capitalProject:{
    relationship:'exact-project',sourceRecordId:'R5',eventOn:'2025-05-03',incumbentManufacturer:'Stryker',stage:'proposal',authority:'Council'
   }}}]
 };
 const get=()=>sourceFields({detail:{evidence}},history,[]);
 const {source,values}=get();
 assert.deepEqual([...values.get('organization.site')],['First · 1 Main']);
 assert.deepEqual([...values.get('vehicles.units')],['4']);
 assert.deepEqual([...values.get('vehicles.reserve')],['2']);
 assert.ok(source.has('vehicles.assignment')&&!source.has('vehicles.frontline'));
 assert.match([...values.get('fleet.competitor')][0],/Stryker.*R5.*2025-05-03/);
 for(const key of ['purchasing.scope','fleet.units','fleet.owner','fleet.price','fleet.equipment'])assert.ok(!source.has(key));
 const asset=evidence.equipment[0],project=asset.assetContext.capitalProject;
 project.incumbentManufacturer='ZOLL';project.stage='authorization';asset.status='Purchase approved';
 assert.ok(get().source.has('purchasing.scope')&&!get().source.has('fleet.competitor'));
 project.relationship='program-context';assert.ok(!get().source.has('purchasing.scope'));
});
test('calendar years resolve to dates while invalid ranges stay unscored',()=>{
 const q={clinicalObservation:{kind:'outcome',scope:'provider'},reportingPeriod:'Calendar 2025'};
 const get=()=>sourceFields({detail:{evidence:{quality:[q]}}},{registry:{status:'rejected'}},[]);
 assert.deepEqual([...get().values.get('outcome.end')],['2025-12-31']);
 q.reportingPeriod='2025-02-30 to 2025-03-31';assert.ok(!get().source.has('outcome.start'));
});

test('an unresolved credential cannot establish a director, scope or term on a provider',()=>{
 const disputed={id:'held',role:'Medical Director',scope:'Service A',person:{name:'Roster A'},reportedEffectiveOn:'2026-01-01'};
 const p={heldRoles:['held'],detail:{evidence:{medicalOversight:[disputed]}}};
 const h={registry:{status:'rejected'}};
 const stale=sourceFields(p,h,[]);
 assert.equal(stale.source.size,0);
 assert.deepEqual([...stale.blocked],['medical.director','medical.authority','medical.effective']);
 p.detail.evidence.medicalOversight.push({...disputed,id:'verified',person:{name:'Other director'},reportedEffectiveOn:undefined});
 const both=sourceFields(p,h,[]);
 assert.deepEqual([...both.values.get('medical.director')],['Other director']);
 assert.deepEqual([...both.blocked],['medical.effective']);
});
