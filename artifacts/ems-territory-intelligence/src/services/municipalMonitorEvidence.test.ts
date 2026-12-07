import test from 'node:test';
import assert from 'node:assert/strict';
import { municipalMonitorEvidence } from '../data/municipalMonitorEvidence';
import { findProviderEvidenceByConfirmedKeys } from '../data/providerProfileEvidence';
import { buildCapitalProjects } from './equipmentCapitalPlanning';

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
