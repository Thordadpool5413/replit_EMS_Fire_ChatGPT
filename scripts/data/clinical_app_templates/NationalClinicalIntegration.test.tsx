import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { registerHooks } from 'node:module';
import { renderToStaticMarkup } from 'react-dom/server';
import entries from '../../data/providerNationalClinicalEvidence.json';
import cms from '../../data/providerPhysicianCmsSnapshot.json';
import { findProviderEvidenceByConfirmedKeys } from '../../data/providerProfileEvidence';
import type { ProviderEvidence } from '../../data/providerProfileEvidence';

// The app uses Vite's automatic JSX runtime; Node SSR tests run with preserved JSX.
Object.assign(globalThis, { React });
// Style imports are inert for these markup and data attribution assertions.
const hooks = registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith('.css')) return { format: 'module', source: 'export default {}', shortCircuit: true };
  return nextLoad(url, context);
} });
const { PhysicianCmsEvidence } = await import('./PhysicianCmsEvidence');
const { ProviderMetrics } = await import('./ProviderMetrics');
const { ProviderPeople } = await import('./ProviderPublicSources');
hooks.deregister();
const rows = entries as ProviderEvidence[];
test('each new provider key resolves to its own published role, without conflicting Texas identities', () => {
  assert.equal(rows.length,994);
  assert.equal(new Set(rows.map(r=>r.registryKey)).size,994);
  const tx = rows.filter(r=>r.medicalOversight?.some(m=>m.id.startsWith('TX-DSHS:')));
  assert.equal(tx.length,988);
  for(const row of rows){
    const e = findProviderEvidenceByConfirmedKeys([row.registryKey]);
    assert.ok(e, row.registryKey);
    for(const m of row.medicalOversight ?? []) assert.ok(e.medicalOversight?.some(v=>v.id===m.id), m.id);
  }
  for(const row of tx){
    assert.equal(new Set(row.medicalOversight?.map(m=>m.person.npi)).size,1);
    assert.ok(row.medicalOversight?.every(m=>m.role.includes('state roster reported')));
  }
  assert.equal(findProviderEvidenceByConfirmedKeys(['TX-DSHS:license:000000000000']),undefined);
  const newNamed=rows.filter(r=>!tx.includes(r));
  assert.equal(newNamed.length,6);
  assert.ok(newNamed.every(r=>r.medicalOversight?.every(m=>!m.person.npi)));
});
test('clinical bounds render as bounds, not as exact plotted outcomes',()=>{
  const e=findProviderEvidenceByConfirmedKeys(['NPI:1437159613']);
  const metrics=e?.quality?.filter(m=>m.clinicalObservation?.measureId.startsWith('durham-2025-'))??[];
  assert.equal(metrics.length,2);
  const html=renderToStaticMarkup(<ProviderMetrics metrics={metrics}/>);
  assert.match(html,/16\.3%/);
  assert.match(html,/&gt;70%/);
  assert.equal((html.match(/class="pr-metric-bar"/g)??[]).length,1);
  assert.match(html,/not a measure of individual physician performance/i);
});
test('individual Medicare and MIPS panels are isolated from agency outcomes and absent NPI',()=>{
  const records=cms.physicians as Record<string,{annual?: unknown;scores?:unknown[]}>;
  const npi=Object.keys(records).find(n=>records[n].annual&&records[n].scores?.length);
  assert.ok(npi);
  const html=renderToStaticMarkup(<PhysicianCmsEvidence npi={npi}/>);
  assert.match(html,/Annual physician utilization/);
  assert.match(html,/MIPS reported performance scores/);
  assert.match(html,/not this agency/);
  assert.equal(renderToStaticMarkup(<PhysicianCmsEvidence npi="0000000000"/>),'');
  const sample=rows.find(r=>r.medicalOversight?.some(m=>m.person.npi===npi));
  if(sample) assert.match(renderToStaticMarkup(<ProviderPeople evidence={sample}/>),/Physician Medicare/);
  const unresolved=rows.find(r=>r.registryKey==='FDID:AZ:11223');
  assert.ok(unresolved);
  assert.doesNotMatch(renderToStaticMarkup(<ProviderPeople evidence={unresolved}/>),/physician-cms-evidence/);
});
