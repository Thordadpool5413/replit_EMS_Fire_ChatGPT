import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {selectMedicaidArea,loadMedicaidArea} from './medicaidAreaEvidence';
test('every retained area observation preserves its native values and exact scope',async()=>{
 const snapshot=JSON.parse(readFileSync(new URL('../../public/data/medicaid/areas.json',import.meta.url),'utf8'));
 let rows=0;
 for(const [key,years] of Object.entries(snapshot)){
  assert.deepEqual(selectMedicaidArea(snapshot,key),years);
  rows+=Object.keys(years as object).length;
 }
 assert.ok(rows>0);
 assert.equal(selectMedicaidArea(snapshot,'99999'),undefined);
 const mock=async (input:RequestInfo|URL)=>{assert.match(String(input),/data\/medicaid\/areas\.json$/);return new Response(JSON.stringify(snapshot));};
 assert.deepEqual(await loadMedicaidArea('12009',new AbortController().signal,mock),snapshot['12009']);
 assert.deepEqual(await loadMedicaidArea('US',new AbortController().signal,mock),snapshot.US);
});
test('zero is preserved; malformed or mismatched rows fail closed',()=>{
 assert.deepEqual(selectMedicaidArea({FL:{'2024':[0,0,1]}},'FL'),{'2024':[0,0,1]});
 for(const row of [[1,2],[1,2,3,4],[-1,2,3],[1,NaN,3],[1,2,1.2]])assert.throws(()=>selectMedicaidArea({FL:{'2024':row}},'FL'));
 assert.throws(()=>selectMedicaidArea({FL:{bad:[1,2,3]}},'FL'));
 assert.equal(selectMedicaidArea({US:{'2024':[10,20,2]}},'FL'),undefined);
});
