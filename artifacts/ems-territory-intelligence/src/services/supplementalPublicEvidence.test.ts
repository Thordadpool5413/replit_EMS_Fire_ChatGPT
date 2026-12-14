import assert from 'node:assert/strict';
import test from 'node:test';
import {reconcilePracticeProjection,settleSupplementalSources} from './supplementalPublicEvidence';
import type {MonthlySecondaryRow} from './nppesMonthlySecondary';
import {historicalIdentityOnlyProjection,stationHistorySource,type StationSourceRecord} from './stationHistory';
import {makeContext,assertProjectionDelivery,operationalDimension} from './providerSourceContextCore';
import {coachingWorkflowOptions} from './fieldCoaching';
import {projectSupplementalFields,projectPublicFields,type PublicBrief} from './publicFieldLineage';

const row:MonthlySecondaryRow={sourceKey:'NPI:1234567893:secondary:abc',parentNpi:'1234567893',parentName:'Example Ambulance',parentState:'FL',parentSourceDate:'2026-11-09 monthly release',parentMappingStatus:'retained',sourceRow:1,address:{street:'123 Main St',city:'Example',state:'GA',zip:'30000'},addressLine1AsReported:'123 MAIN ST',addressLine2AsReported:'UNIT A',countryCodeAsReported:'US',postalCodeAsReported:'30000-1234',crossState:true,sharedAddressAcrossNpis:false,stationIdentityEstablished:false,publicationEligible:false,endUserValidationRequired:true};
const ref={state:'FL',source:'registry' as const,id:'nppes:1234567893'};
const link={sourceKey:row.sourceKey,npi:row.parentNpi,addressState:'GA',status:'linked_billing_identity',ref};
test('retained practice mapping preserves original source address and billing scope',()=>{
 const result=reconcilePracticeProjection([row],[link]);
 const records=result.get('FL/registry/nppes:1234567893')!;
 assert.equal(records.length,1);assert.equal(records[0].address.state,'GA');assert.equal(records[0].stationIdentityEstablished,false);
 assert.equal(records[0].relationship,'linked_billing_identity');
 assert.equal(reconcilePracticeProjection([row],[{...link,status:'identity_unresolved',ref:undefined}]).size,0);
 assert.throws(()=>reconcilePracticeProjection([row],[{...link,npi:'different'}]),/identity differs/);
 assert.throws(()=>reconcilePracticeProjection([row],[]),/conservation/);
 const projected=projectSupplementalFields({practices:records,unknown:{value:'do not publish'}});
 assert.equal(projected.counts.mapped['secondary-practice-details:stationIdentityEstablished'],1);
 for(const name of ['addressLine1AsReported','addressLine2AsReported','countryCodeAsReported','postalCodeAsReported']){
  assert.equal(projected.counts.mapped['secondary-practice-details:'+name],1);
  assert.equal(projected.counts.unmapped['secondary-practice-details:'+name],undefined);
 }
 assert.equal(projected.counts.unmapped['unregistered:supplemental.unknown.value'],1);
 assert.equal(JSON.stringify(projected.groups).includes('do not publish'),false);
});
test('unregistered brief roots, evidence fields and fact kinds cannot disappear silently',()=>{
 const result=projectPublicFields({payments:[{npi:'1234567893',years:{2024:[0,125],bad:[1,2,3]}}],facts:[{kind:'new-kind',value:'do not publish'}],evidence:{registryName:'Known name',futureField:'do not publish'},newRoot:{nested:[{value:'do not publish'}]}} as unknown as PublicBrief);
 assert.equal(result.counts.unmapped['unregistered:newRoot.nested[].value'],1);
 assert.equal(result.counts.unmapped['evidence-identity:futureField'],1);
 assert.equal(result.counts.unmapped['unregistered:payments[].years.invalid[]'],3);
 assert.equal(result.counts.unmapped['unregistered:facts[].unregisteredKind.value'],1);
 assert.equal(result.counts.mapped['medicaid:claimLines'],1);
 assert.equal(JSON.stringify(result.groups).includes('do not publish'),false);
});

test('one unavailable source cannot erase other independently validated evidence',async()=>{
 const practice=reconcilePracticeProjection([row],[link]);
 const result=await settleSupplementalSources({
  official:Promise.reject(Error('official source failed')),
  wa:Promise.resolve(undefined),
  history:Promise.resolve({}),
  identityHistory:Promise.reject(Error('original ledger unavailable')),
  practices:Promise.resolve(practice),
 });
 assert.deepEqual(result.unavailable,['identityHistory','official']);
 assert.equal(result.official,undefined);
 assert.deepEqual(result.history,{});
 assert.equal(result.practice,practice);
 assert.equal(result.practice?.get('FL/registry/nppes:1234567893')?.[0].sourceKey,row.sourceKey);
 const projected=projectSupplementalFields({practices:result.practice?.get('FL/registry/nppes:1234567893')??[]});
 assert.equal(projected.groups.find(g=>g.id==='secondary-practice-details')?.rows.length,1);
});
test('independent failures are reported without inventing data or marking inapplicable WA as failed',async()=>{
 const result=await settleSupplementalSources({
  official:Promise.reject(Error('unavailable')),
  wa:Promise.resolve(undefined),
  history:Promise.reject(Error('unavailable')),
  identityHistory:Promise.resolve(new Map()),
  practices:Promise.reject(Error('unavailable')),
 });
 assert.deepEqual(result.unavailable,['history','official','practices']);
 assert.equal(result.practice,undefined);
 assert.equal(result.history,undefined);
 assert.equal(result.wa,undefined);
});

test('identity-only historical source records reach shared preparation and coaching without creating fleet measures',()=>{
 const row:StationSourceRecord={id:'FL/123',status:'linked',sourceState:'FL',sourceCounty:'12009',routes:[{state:'FL',route:'registry/nppes:1234567893'}],
 stationIdentity:{providerKey:'NPI:1234567893',basis:'native_fdid_and_name',scope:'historical-site-identity-only'},
 stationObservation:{name:'Original site',street:'123 Main Street',city:'Example',state:'FL',zip:'32937',reportedFdid:'OLD',
 contactDateAsReported:null,measurements:{NUMTRKS:0,NUMABUL:-1,TOTAL_VEHI:null,FRST_MBRS:null,EMS_MBRS:null,TOTALPERS:null},sourceUrl:stationHistorySource+'/123',archiveCollectionDate:'2026-11-26'}};
 const held={...row,id:'FL/124',status:'identity_unresolved',routes:undefined};
 const measure={...row,id:'FL/125',stationIdentity:{...row.stationIdentity!,scope:'historical-site-measures' as const}};
 const result=historicalIdentityOnlyProjection([row,held,measure],'FL');
 const records=result.get('registry/nppes:1234567893')!;
 assert.equal(records.length,1);assert.equal(records[0].measurements.NUMABUL,-1);
 assert.deepEqual(records[0].missingMeasurements,['EMS_MBRS','FRST_MBRS','TOTALPERS','TOTAL_VEHI']);
 assert.equal(records[0].contactDateReported,false);
 assert.throws(()=>historicalIdentityOnlyProjection([{...row,stationObservation:{...row.stationObservation!,sourceUrl:stationHistorySource+'/999'}}],'FL'),/Invalid historical/);
 const projected=projectSupplementalFields({stationIdentities:records});
 assert.deepEqual(projected.counts.unmapped,{});
 const c=makeContext(ref,'?profile='+encodeURIComponent('FL/registry/nppes:1234567893'),[projected]);
 assertProjectionDelivery(c,[projected]);
 const o=c.preparation[0];assert.equal(o.groupId,'historical-station-identity-only');
 assert.equal(o.identityBasis,'native');assert.equal(o.scope,'station');assert.equal(operationalDimension(o),undefined);
 assert.match(o.limitation,/not current fleet/i);assert.equal(o.fields.find(f=>f.field==='measurements.NUMTRKS')?.value,0);
 const coaching=coachingWorkflowOptions(ref,c,Date.parse('2026-12-14'));
 const question=coaching.find(q=>q.id.startsWith('historical-site/'))!;
 assert.ok(question);assert.equal(question.sources[0].observationId,o.observationId);
 assert.match(question.action,/Verify historical site/);
 assert.equal(coachingWorkflowOptions({...ref,id:'different'},c).length,0);
});
