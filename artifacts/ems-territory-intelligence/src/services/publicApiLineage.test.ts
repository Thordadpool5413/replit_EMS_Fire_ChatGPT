import assert from 'node:assert/strict';
import test from 'node:test';
import {validateWithPublicApiLineage,publicApiLineageSnapshot} from './publicApiLineage';
test('public response projection detects withheld and derived paths but never retains values',()=>{
 const raw={records:[{id:'sample-secret',value:0,extra:'not-retained'}],scope:null};
 const output=validateWithPublicApiLineage('fema',raw,()=>({records:[{id:'sample-secret',value:0}],scope:null,derived:true}));
 assert.equal(output.records[0].value,0);
 const report=publicApiLineageSnapshot().find(x=>x.source==='fema')!;
 assert.equal(report.status,'validated');
 assert.equal(report.retained['records[].value'],1);
 assert.equal(report.withheldOrTransformed['records[].extra'],1);
 assert.equal(report.derived.derived,1);
 assert.equal(report.retained.scope,1);
 assert.equal(JSON.stringify(report).includes('sample-secret'),false);
 assert.equal(JSON.stringify(report).includes('not-retained'),false);
});
test('trace never bypasses an existing validation rejection',()=>{
 assert.throws(()=>validateWithPublicApiLineage('sam',{bad:true},()=>{throw Error('rejected')}),/rejected/);
 assert.equal(publicApiLineageSnapshot().find(x=>x.source==='sam')?.status,'rejected');
});

test('shared field counts distinguish changed scalars, types and duplicate multiplicity without retaining values',()=>{
 const raw={rows:[{n:0},{n:7},{n:7}],flag:false,unreported:null,secret:'original-token'};
 validateWithPublicApiLineage('federal',raw,()=>({rows:[{n:7},{n:0},{n:8}],flag:0,unreported:'',secret:'changed-token'}));
 const report=publicApiLineageSnapshot().find(x=>x.source==='federal')!;
 assert.equal(report.retained['rows[].n'],3);assert.equal(report.unchangedValues['rows[].n'],2);assert.equal(report.changedValues['rows[].n'],1);
 assert.equal(report.changedValues.flag,1);assert.equal(report.changedValues.unreported,1);assert.equal(report.changedValues.secret,1);
 assert.equal(JSON.stringify(report).includes('original-token'),false);assert.equal(JSON.stringify(report).includes('changed-token'),false);
});

test('federal trace detects value swaps across native identities even when aggregate path counts match',()=>{
 const raw={candidates:[{id:'ASST_NON_first',awardAmount:10},{id:'ASST_NON_second',awardAmount:20}]};
 validateWithPublicApiLineage('federal',raw,()=>({candidates:[{id:'ASST_NON_first',awardAmount:20},{id:'ASST_NON_second',awardAmount:10}]}));
 const report=publicApiLineageSnapshot().find(x=>x.source==='federal')!;
 assert.equal(report.unchangedValues['candidates[].awardAmount'],2);
 assert.equal(report.federalRows?.matched,2);
 assert.equal(report.federalRows?.changedRows,2);
 assert.equal(report.federalRows?.changedPaths.awardAmount,2);
 assert.ok(!JSON.stringify(report).includes('ASST_NON_first'));
 validateWithPublicApiLineage('federal',raw,()=>({candidates:[...raw.candidates].reverse()}));
 assert.equal(publicApiLineageSnapshot().find(x=>x.source==='federal')?.federalRows?.equalRows,2);
 validateWithPublicApiLineage('federal',raw,()=>({candidates:[raw.candidates[0]]}));
 assert.equal(publicApiLineageSnapshot().find(x=>x.source==='federal')?.federalRows?.missing,1);
 validateWithPublicApiLineage('federal',{candidates:[raw.candidates[0],raw.candidates[0]]},()=>raw);
 assert.equal(publicApiLineageSnapshot().find(x=>x.source==='federal')?.federalRows?.unverified,true);
});

test('each supported native collection detects exchanged values without retaining identity values',()=>{
 const cases=[
  ['fema','candidates','id'],['municipal','notices','id'],['sam','notices','id'],
  ['chicago','records','key'],['cms-ambulance-services','rows','rowKey'],['nppes-practice-locations','rows','key'],
 ] as const;
 for(const [source,collection,key] of cases){
  const rows=[{[key]:'private-native-a',value:0},{[key]:'private-native-b',value:-5}];
  validateWithPublicApiLineage(source,{[collection]:rows},()=>({[collection]:[{...rows[0],value:-5},{...rows[1],value:0}]}));
  const trace=publicApiLineageSnapshot().find(r=>r.source===source)!;
  assert.equal(trace.nativeRows?.matched,2,source);
  assert.equal(trace.nativeRows?.changedRows,2,source);
  assert.equal(trace.nativeRows?.changedPaths.value,2,source);
  assert.equal(JSON.stringify(trace).includes('private-native-'),false);
  validateWithPublicApiLineage(source,{[collection]:rows},()=>({[collection]:rows.slice().reverse()}));
  assert.equal(publicApiLineageSnapshot().find(r=>r.source===source)?.nativeRows?.equalRows,2,source);
 }
});
test('feed identity includes the source and native record, and duplicates remain unverified',()=>{
 const a={candidate:{source:'openfema-afg',nativeId:'same',amount:10}},b={candidate:{source:'usaspending',nativeId:'same',amount:20}};
 validateWithPublicApiLineage('feed',{items:[a,b]},()=>({items:[b,a]}));
 assert.equal(publicApiLineageSnapshot().find(r=>r.source==='feed')?.nativeRows?.equalRows,2);
 validateWithPublicApiLineage('feed',{items:[a,a]},()=>({items:[a]}));
 assert.equal(publicApiLineageSnapshot().find(r=>r.source==='feed')?.nativeRows?.unverified,true);
 validateWithPublicApiLineage('provider-address',{npi:'not retained'},x=>x);
 assert.equal(publicApiLineageSnapshot().find(r=>r.source==='provider-address')?.nativeRows,undefined);
});
