import assert from 'node:assert/strict';
import test from 'node:test';
import {reconcilePracticeProjection} from './supplementalPublicEvidence';
import type {MonthlySecondaryRow} from './nppesMonthlySecondary';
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
