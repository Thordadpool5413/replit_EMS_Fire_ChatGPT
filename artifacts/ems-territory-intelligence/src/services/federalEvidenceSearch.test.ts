import test from 'node:test';
import assert from 'node:assert/strict';
import {exactRecipientHistory,federalGeographicFields,selectFederalValues} from './federalEvidenceSearch';

test('count distinct awards within the chosen source scope, omitting missing or inconsistent recipient keys',()=>{
 const u='A12345678901';
 const a={award:'award1',ueis:[u,u]},b={award:'award2',ueis:[u]};
 const bad={award:'award3',ueis:[u,null]};
 const count=exactRecipientHistory([a,{...a},b,bad,{award:'x',ueis:['bad']}],x=>x);
 assert.deepEqual(count(a),{uei:u,count:2});
 assert.equal(count(bad),undefined);
 assert.equal(exactRecipientHistory([a,{...a}],x=>x)(a),undefined);
});

test('geographic fields use one source key across both mappings and preserve original positions, zero and reversals',()=>{
 const field='federalGrantArchive.rows[].values.federal_action_obligation';
 const entry={geographic:10,status:'independent_federal_evidence_without_provider_value'};
 const fields=federalGeographicFields({['funding:'+field]:entry,['retained-awards:'+field]:entry,
  'funding:ignored':{...entry,geographic:0},'equipment:ignored':entry});
 assert.deepEqual([...fields],[field]);
 const rows=[null,'',0,-54,'0.00',false].map((value,i)=>({field,path:'row['+(i+1)+']',value}));
 assert.deepEqual(selectFederalValues(rows,fields,'',true).selected,rows.slice(2));
 assert.deepEqual(selectFederalValues(rows,fields,'-54',true).selected,[rows[3]]);
 assert.equal(selectFederalValues(rows,fields,'',false).selected.length,6);
 assert.equal(selectFederalValues(rows,fields,'',true).fieldCount,1);
});
