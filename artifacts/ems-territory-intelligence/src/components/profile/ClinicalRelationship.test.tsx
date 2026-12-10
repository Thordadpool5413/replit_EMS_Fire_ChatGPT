import React from 'react';
import { registerHooks } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { physicianCmsSnapshot, clinicalCoverageFlags, physicianCmsRecord } from '../../services/physicianCmsEvidence';
import {retainedPhysicianRows} from '../../services/providerPhysicianRelationships';
import type { ProviderEvidence } from '../../data/providerProfileEvidence';
import { countDepartment } from '../../services/departmentCoverage';
const hooks=registerHooks({load(url,context,nextLoad){
  if(url.endsWith('.css'))return {format:'module',source:'export default {}',shortCircuit:true};
  return nextLoad(url,context);
}});
const {ProviderClinicalRelationship}=await import('./ProviderClinicalRelationship');
hooks.deregister();
const npi=Object.keys(physicianCmsSnapshot.physicians).find(n=>physicianCmsRecord(n)?.annual&&physicianCmsRecord(n)?.scores?.length)!;
assert.ok(npi);
const source={label:'Source reported relationship',date:'2026-12-01',url:'https://example.test/agency'};
const evidence:ProviderEvidence={registryKey:'FDID:TX:TEST',registryName:'Example department',medicalOversight:[{
  id:'test-director',person:{name:'Example physician',license:'Not verified',npi},role:'EMS medical director',
  scope:'Source roster; appointment term not verified',observedOn:'2026-12-02',source,corroboration:[],
}]};
test('matched physician evidence renders on the clinical and claims relationship panel without inventing agency outcomes',()=>{
  const html=renderToStaticMarkup(<ProviderClinicalRelationship evidence={evidence}/>);
  assert.match(html,/Medical director/);
  assert.ok(html.includes(npi));
  assert.match(html,/Annual physician utilization/);
  assert.match(html,/MIPS reported performance scores/);
  assert.match(html,/appointment tenure/i);
  const c=countDepartment(undefined,evidence,false);
  assert.equal(c.medicalDirection,1);assert.equal(c.directorNpi,1);
  assert.equal(c.physicianAnnual,1);assert.equal(c.physicianQuality,1);
  assert.equal(c.agencyOutcomes,0);assert.equal(c.medicare,0);assert.equal(c.medicaid,0);
});
test('missing relationship and unresolved physician are distinct and do not borrow data',()=>{
  assert.match(renderToStaticMarkup(<ProviderClinicalRelationship/>),/Medical direction is unverified/);
  const unresolved={...evidence,medicalOversight:[{...evidence.medicalOversight![0],person:{name:'Example physician',license:'Unverified'}}]};
  assert.match(renderToStaticMarkup(<ProviderClinicalRelationship evidence={unresolved}/>),/NPI not independently resolved/);
  assert.doesNotMatch(renderToStaticMarkup(<ProviderClinicalRelationship evidence={unresolved}/>),/Annual physician utilization/);
  assert.equal(clinicalCoverageFlags(unresolved).directorNpi,false);
});

test('actual clinical markup contains every retained source row once across multiple roles',()=>{
 const duplicate={...evidence,medicalOversight:[evidence.medicalOversight![0],{...evidence.medicalOversight![0],id:'second-role'}]};
 const html=renderToStaticMarkup(<ProviderClinicalRelationship evidence={duplicate}/>);
 for(const row of retainedPhysicianRows(npi))assert.equal(html.split('data-source-row="'+row.sourceId+'"').length-1,1,row.sourceId);
 assert.match(html,/shown once above/);
});
