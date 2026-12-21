import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {selectMedicaidArea,loadMedicaidArea,parseMedicaidAreaSnapshot} from './medicaidAreaEvidence';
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

test('all retained annual area observations reconcile independently without county imputation',()=>{
 const original=JSON.parse(readFileSync(new URL('../../public/data/medicaid/areas.json',import.meta.url),'utf8'));
 const counties=JSON.parse(readFileSync(new URL('../../../../scripts/fixtures/census-2026-county-identities.json',import.meta.url),'utf8')).counties as {GEOID:string;USPS:string}[];
 const states=[...new Set(counties.map(c=>c.USPS))],valid=new Set(counties.map(c=>c.GEOID));
 assert.deepEqual(parseMedicaidAreaSnapshot(original),original);
 for(const k of Object.keys(original))if(/^\d{5}$/.test(k))assert.ok(valid.has(k),k);
 for(const year of Object.keys(original.US)){
  for(const i of [0,1,2]){
   assert.equal(states.reduce((sum,s)=>sum+(original[s][year]?.[i]??0),0),original.US[year][i]);
   for(const s of states)assert.ok(counties.filter(c=>c.USPS===s).reduce((sum,c)=>sum+(original[c.GEOID]?.[year]?.[i]??0),0)<=(original[s][year]?.[i]??0));
  }
 }
 const missing=counties.find(c=>!Object.hasOwn(original,c.GEOID))!;
 assert.equal(selectMedicaidArea(original,missing.GEOID),undefined);
 for(const change of [(x:any)=>x.US['2024'][0]++,(x:any)=>delete x.FL,(x:any)=>x['12009']['2024']=[Number.MAX_SAFE_INTEGER,0,0],(x:any)=>x['99999']={'2024':[1,1,1]}]){
  const invalid=structuredClone(original);change(invalid);assert.throws(()=>parseMedicaidAreaSnapshot(invalid));
 }
});
