import assert from 'node:assert/strict';
import test from 'node:test';
import {reviewedProviderGeography,geographyReviewForArea,reviewedGeographySourceIds} from './reviewedProviderGeography';
import {projectPublicFields,type PublicBrief} from './publicFieldLineage';
import {buildProviderSourceContext} from './providerSourceContext';
import {formatSourceContext,type ProviderRef} from './providerSourceContextCore';
import {mergeDiscoverySourceContext,serializeDiscoveryCoachFacts} from './discoverySourceContextCore';

const ref=(s:string):ProviderRef=>{const [state,source,id]=s.split('/');return {state,source:source as ProviderRef['source'],id};};
const rows=reviewedGeographySourceIds.map(s=>({ref:ref(s)}));
test('all retained reviewed observations bind only to their own provider',()=>{
 assert.equal(rows.length,26);
 for(const {ref:r} of rows){
  const matched=reviewedProviderGeography(r);
  assert.equal(matched.length,1);
  assert.equal(matched[0].exceptionClosed,false);
  assert.equal(matched[0].countyAssignmentChanged,false);
  assert.equal(matched[0].productionVerified,false);
  assert.deepEqual(reviewedProviderGeography({...r,id:r.id+'-wrong'}),[]);
 }
 assert.equal(geographyReviewForArea(rows,'IA','19169').length,1);
 assert.equal(geographyReviewForArea(rows,'IA','19095').length,0);
 for(const fips of ['17053','17075','17091','17105'])assert.equal(geographyReviewForArea(rows,'IL',fips).filter(r=>r.evidence.sourceId.endsWith('KB163')).length,1);
 assert.ok(geographyReviewForArea(rows,'OH','').some(r=>r.evidence.candidateCountyFips.length===0));
});
test('original fields survive public source, discovery and preparation with explicit candidate limitations',()=>{
 for(const {ref:r} of rows){
  const brief={geographyCandidates:reviewedProviderGeography(r),unavailable:[]} as unknown as PublicBrief;
  const p=projectPublicFields(brief);
  assert.equal(p.groups.find(g=>g.id==='reviewed-provider-geography')?.rows.length,1);
  assert.equal(Object.keys(p.counts.unmapped).length,0);
  const c=buildProviderSourceContext(r,brief,undefined);
  const obs=c.observations.find(o=>o.groupId==='reviewed-provider-geography')!;
  assert.equal(obs.scope,'geography');assert.equal(obs.identityBasis,'native');
  assert.match(obs.limitation,/Not an assigned provider county/);
  assert.ok(obs.fields.some(f=>f.field==='exceptionClosed'&&f.value===false));
  assert.ok(obs.fields.some(f=>f.field==='sourceId'&&f.value===brief.geographyCandidates[0].sourceId));
  const d=mergeDiscoverySourceContext([],r,c);
  assert.deepEqual(d.find(f=>f.sourceContext?.observationId===obs.observationId)?.fields,obs.fields);
  assert.match(serializeDiscoveryCoachFacts(d,'geography county address').join(' '),/Not an assigned provider county/);
  assert.match(formatSourceContext(c),/Not an assigned provider county/);
  assert.deepEqual(mergeDiscoverySourceContext([],{...r,id:r.id+'-wrong'},c),[]);
  assert.throws(()=>buildProviderSourceContext({...r,id:r.id+'-wrong'},brief,undefined),/differs from canonical provider/);
 }
});

test('all twelve retained followup records preserve research scope without assigning a county or merging identities',()=>{
 const followups=rows.flatMap(({ref:r})=>reviewedProviderGeography(r)).filter(r=>r.researchFile);
 assert.equal(followups.length,12);
 assert.equal(followups.filter(r=>r.researchAddress!==undefined).length,7);
 assert.equal(followups.filter(r=>r.researchSources!==undefined).length,5);
 for(const row of followups){
  assert.equal(row.researchStatus,'held_pending_additional_evidence');
  assert.equal(row.researchRecoveryStatus,row.researchStatus);
  assert.deepEqual(row.candidateCountyFips,[]);
  assert.equal(row.corroboratedAddress,null);
  assert.equal(row.exceptionClosed,false);
  assert.equal(row.productionVerified,false);
 }
 const kettering=followups.find(r=>r.sourceId==='OH/state-ems/57-E200')!;
 assert.equal(kettering.researchSources?.length,5);
 assert.ok(kettering.researchSources?.some(s=>s.scope==='Distinct NPPES mailing address'));
 assert.ok(kettering.researchSources?.some(s=>s.npi==='1407405285'));
 assert.equal(geographyReviewForArea(rows,'OH','39113').some(r=>r.evidence.sourceId===kettering.sourceId),false);
 const brief={geographyCandidates:[kettering],unavailable:[]} as unknown as PublicBrief;
 const p=projectPublicFields(brief);
 assert.equal(Object.keys(p.counts.unmapped).length,0);
 const fields=p.groups.find(g=>g.id==='reviewed-provider-geography')!.rows[0];
 assert.equal(fields.filter(f=>f.field==='researchSources[].url').length,5);
 assert.ok(fields.some(f=>f.field==='researchSources[].npi'&&f.value==='1407405285'));
 assert.ok(fields.some(f=>f.field==='researchSources[].address'&&String(f.value).includes('NICHOLAS')));
});
