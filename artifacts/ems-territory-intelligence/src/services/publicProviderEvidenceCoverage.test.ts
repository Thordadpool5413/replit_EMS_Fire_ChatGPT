import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {loadPublicEvidenceCoverage,parseEvidenceCoverageSnapshot,selectEvidenceCoverage} from './publicProviderEvidenceCoverage';
import {retainedGeographicScope,retainedGeographicArea} from './retainedGeographicScope';
const read=(p:string)=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const original=read('../../public/data/public-provider-evidence-coverage.json');
const counties=read('../../../../scripts/fixtures/census-2026-county-identities.json').counties as {GEOID:string;USPS:string}[];
test('every historical listing count is preserved by the actual loader and exact national/state/county selectors',async()=>{
 const fetcher=async(input:RequestInfo|URL)=>{assert.match(String(input),/data\/public-provider-evidence-coverage\.json$/);return new Response(JSON.stringify(original));};
 const v=await loadPublicEvidenceCoverage(new AbortController().signal,fetcher);
 assert.deepEqual(v,original);
 const states=[...new Set(counties.map(c=>c.USPS))];
 assert.deepEqual(Object.keys(v.byCounty).sort(),counties.map(c=>c.GEOID).sort());
 assert.deepEqual(Object.keys(v.byState).sort(),states.sort());
 assert.deepEqual(selectEvidenceCoverage(v,retainedGeographicScope()!),original.national);
 for(const state of states){
  assert.deepEqual(selectEvidenceCoverage(v,retainedGeographicScope(state)!),original.byState[state]);
  assert.equal(retainedGeographicArea(retainedGeographicScope(state)!),state);
 }
 for(const {GEOID,USPS} of counties){
  const scope=retainedGeographicScope(USPS,GEOID)!;
  assert.equal(retainedGeographicArea(scope),GEOID);
  assert.deepEqual(selectEvidenceCoverage(v,scope),original.byCounty[GEOID]);
 }
 for(const key of Object.keys(original.national)){
  assert.equal(states.reduce((n,s)=>n+original.byState[s][key],0),original.national[key]);
  for(const state of states)assert.ok(counties.filter(c=>c.USPS===state).reduce((n,c)=>n+original.byCounty[c.GEOID][key],0)<=original.byState[state][key]);
 }
 assert.equal(retainedGeographicArea(retainedGeographicScope()!),'US');
 assert.equal(retainedGeographicScope('FL','13001'),undefined);
 assert.equal(retainedGeographicScope(undefined,'12009'),undefined);
 assert.equal(retainedGeographicScope('ZZ'),undefined);
 assert.equal(selectEvidenceCoverage(v,retainedGeographicScope('FL','12999')!),undefined);
});
test('malformed historical source counts and scope discrepancies fail closed',()=>{
 const changed=(mutate:(x:any)=>void)=>{const x=structuredClone(original);mutate(x);return x};
 for(const invalid of [
 changed(x=>{x.byState.FL.listings++}),
 changed(x=>{x.byCounty['12009'].owned=-1}),
 changed(x=>{delete x.directory.evidenceMatchStatusByCounty['12009']}),
 changed(x=>{x.geography.listingRowsWithoutCountyAssignment++}),
 changed(x=>{x.directory.operatingOrganizationDenominator=45580}),
 changed(x=>{delete x.serviceAreas}),
 changed(x=>{delete x.byCounty['12009']})
 ])assert.throws(()=>parseEvidenceCoverageSnapshot(invalid));
});
