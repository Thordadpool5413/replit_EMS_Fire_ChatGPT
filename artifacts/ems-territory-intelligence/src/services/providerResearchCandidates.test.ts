import assert from 'node:assert/strict';
import test from 'node:test';
import {researchCandidatesFor,researchCandidateSummary,researchSection,type ResearchCandidateEdition} from './providerResearchCandidates';
import {candidateResearchObservation,makeContext,formatSourceContext} from './providerSourceContextCore';
import {mergeDiscoverySourceContext,equipmentComparisonFacts} from './discoverySourceContextCore';
import {coachingWorkflowOptions} from './fieldCoaching';
import {retainedNerisObservation,retainedNfirsObservation,NFIRS_LAYER} from './retainedOperationalEvidence';
import {NERIS_INCIDENT_LAYER,NERIS_INCIDENT_REFERENCE} from './nerisIncidentContract';
import {NERIS_DEPARTMENT_LAYER,NERIS_DEPARTMENT_REFERENCE} from './nerisDepartmentFactsContract';
const ref={state:'FL',source:'registry' as const,id:'usfa:FL:1'};
const row={id:'FL/123',status:'identity_conflict' as const,reason:'Conflicting retained FDID',sourceState:'GA',candidates:[{state:'FL',route:'registry/usfa:FL:1'},{state:'GA',route:'registry/usfa:GA:2'}]};
const edition:ResearchCandidateEdition={schemaVersion:1,state:'FL',records:[{dataset:'historical-stations',label:'Archived stations',section:'stations',row}],byRoute:{'registry/usfa:FL:1':[0,0]}};
test('account candidate routes remain separate from confirmed intelligence and reach working preparation',()=>{
 const records=researchCandidatesFor(edition,ref);
 assert.equal(records.length,1);
 const otherRef={...ref,id:'usfa:FL:2'};
 const otherRoute=otherRef.source+'/'+otherRef.id;
 assert.deepEqual(researchCandidatesFor(edition,otherRef),[]);
 // Index the unrelated account's exact lookup route so validation actually sees the forged binding.
 assert.throws(()=>researchCandidatesFor({...edition,byRoute:{[otherRoute]:[0]}},otherRef),/source binding/);
 const context={...makeContext(ref,'?profile=FL/registry/usfa:FL:1',[]),researchCandidates:records};
 const observation=candidateResearchObservation(ref,records[0]);
 assert.equal(observation.scope,'unresolved');
 assert.match(researchCandidateSummary(records[0]).detail,/Conflicting retained FDID/);
 assert.equal(researchSection(records[0],'saved'),'operations');
 assert.equal(context.observations.length,0);
 assert.match(formatSourceContext(context),/Research candidate only/);
 const facts=mergeDiscoverySourceContext([],ref,context);
 assert.equal(facts.length,1);
 assert.equal(facts[0].sourceContext?.scope,'unresolved');
 assert.deepEqual(equipmentComparisonFacts(facts),[]);
 assert.deepEqual(mergeDiscoverySourceContext([],otherRef,context),[]);
 assert.ok(coachingWorkflowOptions(ref,context).some(v=>v.id.startsWith('research-candidate/')));
});

test('operational research candidates preserve original NERIS and NFIRS source URLs',()=>{
 const d={file:'FL-0123456789ab.json.gz',sha256:'a'.repeat(64),decodedSha256:'b'.repeat(64),directorySha256:'c'.repeat(64)};
 const dates={retrievedAt:'2026-12-14T00:00:00Z',sourceModifiedAt:'2026-12-13T00:00:00Z'};
 const observations=[
  [retainedNerisObservation('neris-incidents','FL','FD12345678',[3,null,null],{...dates,sourceUrl:NERIS_INCIDENT_LAYER,referenceUrl:NERIS_INCIDENT_REFERENCE},d),NERIS_INCIDENT_LAYER],
  [retainedNerisObservation('neris-departments','FL','FD12345678',{counts:{station_count:2},capabilities:{},exportDate:null},{...dates,sourceUrl:NERIS_DEPARTMENT_LAYER,referenceUrl:NERIS_DEPARTMENT_REFERENCE},d),NERIS_DEPARTMENT_LAYER],
  [retainedNfirsObservation('FL','12345',[3,2],'d'.repeat(64)),NFIRS_LAYER],
 ] as const;
 for(const [operationalObservation,sourceUrl] of observations){
  const candidate={dataset:operationalObservation.kind,label:'Retained operations',section:'operations',row:{...row,operationalObservation}};
  assert.equal(researchCandidateSummary(candidate).source.url,sourceUrl);
  assert.equal(candidateResearchObservation(ref,candidate).scope,'unresolved');
 }
});
