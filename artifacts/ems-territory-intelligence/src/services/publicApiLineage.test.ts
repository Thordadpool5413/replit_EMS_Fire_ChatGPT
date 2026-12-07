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
