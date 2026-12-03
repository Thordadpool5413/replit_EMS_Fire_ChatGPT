import test from 'node:test';
import assert from 'node:assert/strict';
import { municipalMonitorEvidence } from '../data/municipalMonitorEvidence';
import { findProviderEvidenceByConfirmedKeys } from '../data/providerProfileEvidence';

test('municipal monitor records reach exact shared provider evidence with original event stages', () => {
  assert.equal(municipalMonitorEvidence.length, 3);
  for (const row of municipalMonitorEvidence) {
    const combined = findProviderEvidenceByConfirmedKeys([row.registryKey]);
    assert.ok(combined, row.registryKey);
    for (const e of row.equipment ?? []) {
      assert.ok(combined.equipment?.some(x => x.source.url === e.source.url && x.status === e.status && x.model === e.model && x.quantity === e.quantity), row.registryKey);
      assert.equal(e.paidOn, undefined);
      assert.equal(e.lastPurchasedOn, undefined);
      assert.equal(e.acquiredOn, undefined);
    }
    for (const e of row.procurement ?? []) {
      assert.equal(combined.procurement?.filter(x => x.evidenceId === e.evidenceId).length, 1);
      assert.equal(e.status, 'Approved');
      assert.equal(e.amountBasis, 'Authorization');
    }
    for (const e of row.funding ?? []) {
      assert.ok(combined.funding?.some(x => x.transactionId === e.transactionId && x.status === 'Requested' && x.amount === e.amount));
    }
  }
  const brownsville = municipalMonitorEvidence.find(x => x.registryKey === 'FDID:TX:BV701')!;
  assert.equal(brownsville.procurement, undefined);
  assert.equal(brownsville.equipment?.[0].status, 'Proposed purchase');
  assert.equal(brownsville.equipment?.[0].approvedOn, undefined);
  assert.equal(brownsville.funding?.[0].amount, 900000);
});
