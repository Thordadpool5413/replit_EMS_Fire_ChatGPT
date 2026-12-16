import test from 'node:test';
import assert from 'node:assert/strict';
import {usfaOperationsSourceUrl,usfaOperationsLabels} from './usfaProfileOperations';
import {packUsfaGeographicRow,summarizeUsfaGeographicOperations,mergeUsfaStateSummaries,validateUsfaGeographicSummary} from './usfaGeographicOperations';
import {loadOperationsReconciliation} from './departmentCoverage';
const row=(id:string,state='FL',counts:(number|null)[]=[0,10,null,0,null,1])=>({registryKey:'FDID:'+state+':'+id,retrievedAt:'2026-11-26',counts});
test('registry totals retain observed zero and distinguish not reported',()=>{
 const a=row('01001'),b=row('01002','FL',[2,0,null,null,8,null]);
 const s=summarizeUsfaGeographicOperations([a,b,null],'FL');
 assert.equal(s.profilesWithEvidence,2);
 assert.deepEqual(s.metrics.map(m=>[m.total,m.reportedProfiles]),[[2,2],[10,2],[null,0],[0,1],[8,1],[1,1]]);
 assert.equal(s.retrievedAt,a.retrievedAt);
 assert.deepEqual(validateUsfaGeographicSummary(s,3),s);
 assert.throws(()=>validateUsfaGeographicSummary(s,1));
 assert.throws(()=>summarizeUsfaGeographicOperations([a,a],'FL'),/duplicate/);
 assert.throws(()=>summarizeUsfaGeographicOperations([row('01001','GA')],'FL'),/Invalid/);
 assert.throws(()=>summarizeUsfaGeographicOperations([a,{...b,retrievedAt:'2026-11-27'}],'FL'),/Mixed/);
 assert.throws(()=>validateUsfaGeographicSummary({...s,metrics:s.metrics.map((m,i)=>i===2?{...m,total:0}:m)},3),/Invalid/);
 const none=summarizeUsfaGeographicOperations([null],'FL');
 assert.equal(none.metrics[0].total,null);
 assert.equal(none.profilesWithEvidence,0);
});
test('native operations can be bound only to the exact directory route and source',()=>{
 const ops={registryKey:'FDID:FL:01001',retrievedAt:'2026-11-26',departmentType:'Career',sourceUrl:usfaOperationsSourceUrl,metrics:[{label:usfaOperationsLabels[0],value:0},{label:usfaOperationsLabels[1],value:10}]};
 assert.deepEqual(packUsfaGeographicRow(ops,'FL','registry/usfa:FL:01001'),row('01001','FL',[0,10,null,null,null,null]));
 assert.throws(()=>packUsfaGeographicRow(ops,'FL','registry/usfa:FL:01002'),/binding/);
 assert.throws(()=>packUsfaGeographicRow({...ops,sourceUrl:'https://example.com/'},'FL','registry/usfa:FL:01001'),/binding/);
 assert.throws(()=>packUsfaGeographicRow({...ops,metrics:[...ops.metrics,ops.metrics[0]]},'FL','registry/usfa:FL:01001'),/Invalid/);
});
test('national totals combine disjoint states, not overlapping county memberships',()=>{
 const a=row('01001'),b=row('01001','GA');
 assert.deepEqual(mergeUsfaStateSummaries([summarizeUsfaGeographicOperations([a]),summarizeUsfaGeographicOperations([b])]),summarizeUsfaGeographicOperations([a,b]));
});
test('geographic consumer uses exact county associations, preserves zero and independently tolerates old edition',async()=>{
 const a=row('01001'),b=row('01002','FL',[2,0,null,null,8,null]);
 const usfa=summarizeUsfaGeographicOperations([a,b],'FL');
 const profile=(counties:string[],usfa:ReturnType<typeof row>|null)=>({counties,contactSourceKeys:[],historicStationIds:[],equipmentRows:0,procurementRows:0,namedLeadershipRows:0,operationsRows:0,usfa});
 const data={schemaVersion:1,state:'FL',summary:{profiles:3},usfa,profiles:{'registry/usfa:FL:01001':profile(['12001','12003'],a),'registry/usfa:FL:01002':profile(['12003'],b),'state-ems/3':profile(['12001'],null)}};
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>new Response(JSON.stringify(data));
  const county1=await loadOperationsReconciliation('FL','12001'),county2=await loadOperationsReconciliation('FL','12003');
  assert.equal(county1.profiles,2);
  assert.equal(county1.usfa?.metrics[0].total,0);
  assert.equal(county1.usfa?.metrics[2].total,null);
  assert.equal(county2.usfa?.metrics[0].total,2);
  assert.equal(county2.usfa?.profilesWithEvidence,2);
  globalThis.fetch=async()=>new Response(JSON.stringify({...data,usfa:undefined}));
  assert.equal((await loadOperationsReconciliation('FL','12001')).usfa,undefined);
  globalThis.fetch=async()=>new Response(JSON.stringify({...data,profiles:{...data.profiles,'registry/usfa:FL:01001':profile(['12001','12003'],b)}}));
  const invalid=await loadOperationsReconciliation('FL','12001');
  assert.equal(invalid.usfa,undefined);
  assert.equal(invalid.usfaUnavailable,true);
  assert.equal(invalid.profiles,2);
  await assert.rejects(()=>loadOperationsReconciliation('all','12001'),/geography/);
 }finally{globalThis.fetch=original;}
});
