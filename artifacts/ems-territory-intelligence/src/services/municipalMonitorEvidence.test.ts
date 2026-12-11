import test from 'node:test';
import assert from 'node:assert/strict';
import { municipalMonitorEvidence } from '../data/municipalMonitorEvidence';
import { findProviderEvidenceByConfirmedKeys } from '../data/providerProfileEvidence';
import { buildCapitalProjects } from './equipmentCapitalPlanning';
import { qualifyProviderOpportunities, exactProjectTransactions } from './opportunityQualification';
import { reconcilePurchasingLifecycle } from './purchasingLifecycleResolution';
import retained from '../../../../research/financial-intelligence/municipal-monitor-purchasing-observations-2026-12-02.json';

test('existing approvals remain singular and Brownsville retains separate proposal and confirmed authorization', () => {
  assert.equal(municipalMonitorEvidence.length, 1);
  for (const row of [
    { key: 'FDID:OH:18084', evidenceId: 'shaker-heights-ordinance-26-39-approval', quantity: 5, amount: 349793.4 },
    { key: 'FDID:MI:08205', evidenceId: 'dearborn-resolution-1-47-26-approval', quantity: 10, amount: 643660 },
  ]) {
    const combined = findProviderEvidenceByConfirmedKeys([row.key]);
    assert.ok(combined, row.key);
    const approvals = combined.procurement?.filter(x => x.evidenceId === row.evidenceId) ?? [];
    assert.equal(approvals.length, 1, row.key);
    assert.equal(approvals[0].status, 'Approved');
    assert.equal(approvals[0].amount, row.amount);
    assert.equal(approvals[0].amountBasis, 'Authorization');
    const equipment = combined.equipment?.filter(x => x.source.url === approvals[0].source.url && x.model === 'LIFEPAK 35' && x.status === 'Purchase approved') ?? [];
    assert.equal(equipment.length, 1, row.key);
    assert.equal(equipment[0].quantity, row.quantity);
    assert.equal(equipment[0].paidOn, undefined);
    assert.equal(equipment[0].lastPurchasedOn, undefined);
  }
  const brownsville = municipalMonitorEvidence[0];
  assert.equal(brownsville.registryKey, 'FDID:TX:BV701');
  assert.equal(brownsville.procurement?.length, 1);
  const combined = findProviderEvidenceByConfirmedKeys([brownsville.registryKey]);
  assert.ok(combined);
  const proposed = combined.equipment?.filter(x => x.source.url === brownsville.equipment?.[0].source.url) ?? [];
  assert.equal(proposed.length, 1);
  assert.equal(proposed[0].status, 'Proposed purchase');
  assert.equal(proposed[0].quantity, 20);
  assert.equal(proposed[0].approvedOn, undefined);
  assert.equal(proposed[0].paidOn, undefined);
  assert.equal(proposed[0].acquiredOn, undefined);
  const requests = combined.funding?.filter(x => x.transactionId === 'brownsville-commission-2026-12-01-lp35') ?? [];
  assert.equal(requests.length, 1);
  assert.equal(requests[0].status, 'Requested');
  assert.equal(requests[0].amount, 900000);
  const projectId = 'brownsville-commission-2026-12-01-lp35';
  const approvals = combined.procurement?.filter(x => x.transactionId === projectId) ?? [];
  assert.equal(approvals.length, 1);
  assert.equal(approvals[0].status, 'Approved');
  assert.equal(approvals[0].amountBasis, 'Authorization');
  assert.equal(approvals[0].eventDate, '2026-12-01');
  assert.equal(approvals[0].amount, 900000);
  const authorized = combined.equipment?.filter(x => x.source.url === approvals[0].source.url && x.model === 'LIFEPAK 35') ?? [];
  assert.equal(authorized.length, 1);
  assert.equal(authorized[0].status, 'Purchase approved');
  assert.equal(authorized[0].quantity, 20);
  assert.equal(authorized[0].approvedOn, '2026-12-01');
  assert.equal(authorized[0].paidOn, undefined);
  assert.equal(authorized[0].acquiredOn, undefined);
  assert.equal(authorized[0].lastPurchasedOn, undefined);
  const projects = buildCapitalProjects(combined.equipment ?? [], '2026-12-06').filter(x => x.projectId === projectId);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].state, 'restricted-procurement');
  assert.equal(projects[0].replacementDocumented, false);
  assert.equal(projects[0].observations.length, 2);
});


test('retained municipal approval and proposal details reach exact restricted project scopes without doubling quantities', () => {
  for (const key of ['FDID:MI:08205','FDID:OH:18084']) {
    const native=retained.observations.find(x=>x.registryKey===key);
    assert.ok(native,key);
    const combined=findProviderEvidenceByConfirmedKeys([key]);
    assert.ok(combined,key);
    const id=key==='FDID:MI:08205'?'dearborn-resolution-1-47-26':native.transactionId;
    const projects=buildCapitalProjects(combined.equipment??[],'2026-12-10').filter(x=>x.projectId===id);
    assert.equal(projects.length,1,key);
    const project=projects[0];
    assert.equal(project.state,'restricted-procurement',key);
    assert.ok(project.replacementDocumented,key);
    assert.equal(project.observations.length,key==='FDID:MI:08205'?2:1);
    assert.ok(project.observations.every(o=>o.equipment.quantity===native.quantity&&o.project.packageAmount===native.amount));
    assert.ok(project.observations.every(o=>o.equipment.paidOn===undefined&&o.equipment.acquiredOn===undefined&&o.equipment.lastPurchasedOn===undefined));
    assert.ok(project.observations.some(o=>o.equipment.source.url===native.sources[0].url));
    const qualification=qualifyProviderOpportunities(combined.equipment??[],'2026-12-10').find(x=>x.projectId===id);
    assert.ok(qualification,key);
    assert.equal(qualification.outcome,'restricted-purchasing',key);
    assert.equal(qualification.authorized?.value,native.quantity);
    assert.equal(qualification.remaining,undefined);
    assert.equal(qualification.funding,undefined);
    assert.equal(qualification.deadline,undefined);
    assert.equal(exactProjectTransactions(combined,id).filter(r=>r.status==='Approved').length,1);
    const lifecycle=reconcilePurchasingLifecycle(combined,'2026-12-10').find(x=>x.projectId===id);
    assert.ok(lifecycle,key);
    assert.ok(lifecycle.events.some(e=>e.stage==='authorization'&&e.relation==='exact-product'));
    assert.ok(!lifecycle.events.some(e=>['ordered','received','deployed','paid','installed'].includes(e.stage)));
    if(key==='FDID:MI:08205'){
      assert.equal(qualification.incumbent,'Stryker LIFEPAK 15 V2');
      assert.equal(qualification.incumbentManufacturer,'Stryker');
      assert.ok(lifecycle.events.some(e=>e.stage==='proposal'&&e.relation==='exact-product'));
      const proposal=project.observations.find(o=>o.project.stage==='proposal')!;
      assert.equal(proposal.project.eventOn,'2026-01-05');
      assert.equal(proposal.project.incumbentModel,'LIFEPAK 15 V2');
      assert.equal(proposal.equipment.status,'Proposed purchase');
      assert.match(proposal.equipment.assetContext!.serviceTerm!,/4-year ProCare and 7-year LIFENET/);
      assert.match(proposal.project.fundingBasis!,/contingent on FY27 budget adoption/);
    }else{
      assert.match(project.observations[0].project.reason!,/ten years old and out of warranty/);
      assert.equal(qualification.incumbentManufacturer,undefined);
    }
  }
});
