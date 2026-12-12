import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {parsePublicAedInventory,resolveRegionalAedScope,regionalAedCount} from './regionalAedEvidence';
const read=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const snapshot=read('../../public/data/national-public-aed-coverage.json');
const headquarters=read('../../public/data/neris-headquarters-counties.json').byDepartment as Record<string,string>;
const counties=read('../../../../scripts/fixtures/census-2026-county-identities.json').counties as {GEOID:string;USPS:string}[];
test('all retained AED state and county values reach the exact geographic selector',()=>{
 const inventory=parsePublicAedInventory(snapshot);
 const canonical=new Map(counties.map(c=>[c.GEOID,c.USPS]));
 assert.deepEqual(Object.keys(inventory.byCounty).sort(),[...canonical.keys()].sort());
 assert.deepEqual(Object.keys(inventory.byState).sort(),[...new Set(canonical.values())].sort());
 for(const [county,state] of canonical){
  const scope=resolveRegionalAedScope(state,county,undefined,undefined,false);
  assert.deepEqual(scope,{kind:'county',state,county});
  assert.equal(regionalAedCount(inventory,scope),snapshot.byCounty[county]);
 }
 for(const state of new Set(canonical.values())){
  const scope=resolveRegionalAedScope(state,undefined,undefined,undefined,false);
  assert.deepEqual(scope,{kind:'state',state});
  assert.equal(regionalAedCount(inventory,scope),snapshot.byState[state]);
  assert.equal(snapshot.byState[state],counties.filter(c=>c.USPS===state).reduce((n,c)=>n+snapshot.byCounty[c.GEOID],0));
 }
 assert.equal(Object.values(inventory.byState).reduce((a,b)=>a+b,0)+inventory.unassigned,inventory.sourceRows);
});
test('each retained NERIS headquarters county reaches the profile selector without changing geography',()=>{
 const inventory=parsePublicAedInventory(snapshot),canonical=new Map(counties.map(c=>[c.GEOID,c.USPS]));
 assert.ok(Object.keys(headquarters).length>0);
 for(const [id,county] of Object.entries(headquarters)){
  const state=canonical.get(county);
  assert.ok(state,id);
  const scope=resolveRegionalAedScope(state,undefined,id,headquarters,true);
  assert.deepEqual(scope,{kind:'county',state,county});
  assert.equal(regionalAedCount(inventory,scope),snapshot.byCounty[county]);
 }
});
test('unresolved, malformed and cross-state profile geography does not fall back to state',()=>{
 const inventory=parsePublicAedInventory(snapshot);
 const invalid=[
  resolveRegionalAedScope('FL',undefined,undefined,undefined,true),
  resolveRegionalAedScope('FL','13001',undefined,undefined,true),
  resolveRegionalAedScope('FL','',undefined,undefined,true),
  resolveRegionalAedScope('FL',undefined,'FD12000001',undefined,true),
  resolveRegionalAedScope('FL',undefined,'FD12000001',{},true),
  resolveRegionalAedScope('FL',undefined,'FD13000001',{'FD13000001':'12009'},true),
  resolveRegionalAedScope('FL',undefined,'FD12000001',{'FD12000001':'13001'},true)
 ];
 for(const scope of invalid){assert.equal(scope,undefined);assert.equal(regionalAedCount(inventory,scope),undefined);}
 assert.equal(regionalAedCount(inventory,resolveRegionalAedScope('FL','12999',undefined,undefined,true)),undefined);
 const zero=Object.entries(inventory.byCounty).find(([,n])=>n===0);
 assert.ok(zero);
 assert.equal(regionalAedCount(inventory,resolveRegionalAedScope(counties.find(c=>c.GEOID===zero[0])!.USPS,zero[0],undefined,undefined,true)),0);
});
test('invalid snapshot totals and negative or malformed counts fail closed',()=>{
 for(const invalid of [
  {...snapshot,sourceRows:snapshot.sourceRows+1},
  {...snapshot,byCounty:{...snapshot.byCounty,'12009':-1}},
  {...snapshot,byCounty:{...snapshot.byCounty,'12009':1.5}},
  {...snapshot,byState:{...snapshot.byState,FL:snapshot.byState.FL+1}},
  {...snapshot,byCounty:{...snapshot.byCounty,'99999':1}}
 ])assert.throws(()=>parsePublicAedInventory(invalid));
});
