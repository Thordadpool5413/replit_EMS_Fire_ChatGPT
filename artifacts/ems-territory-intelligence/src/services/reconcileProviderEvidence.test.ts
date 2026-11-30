import assert from 'node:assert/strict';
import test from 'node:test';
import { reconcileProviderEvidence, observationKey } from './reconcileProviderEvidence';
import { findProviderEvidenceByConfirmedKeys, type ProviderEvidence } from '../data/providerProfileEvidence';

const source = { label: 'Isolated test source', date: '2025', url: 'https://example.test/report' };
const base: ProviderEvidence = { registryKey: 'FDID:ZZ:test', registryName: 'Test provider' };
test('same-identity observations combine without losing categories or periods', () => {
  const first = { ...base, quality: [{ label: 'ROSC', value: 20, reportingPeriod: '2024', source }] };
  const second = { ...base, quality: [{ label: 'ROSC', value: 21, reportingPeriod: '2025', source }],
    equipment: [{ category: 'aed' as const, status: 'Purchase approved' as const, details: 'Approval only', source }] };
  const result = reconcileProviderEvidence([first, second])!;
  assert.equal(result.quality?.length, 2);
  assert.equal(result.equipment?.length, 1);
  assert.deepEqual(reconcileProviderEvidence([result, result, first, second]), result);
  assert.equal(result.equipment?.[0].quantity, undefined);
});
test('distinct canonical organizations are never merged and conflicting values remain observable', () => {
  assert.equal(reconcileProviderEvidence([base, { ...base, registryKey: 'FDID:ZZ:other' }]), undefined);
  const metric = { label: 'ROSC', value: 20, reportingPeriod: '2025', source };
  const result = reconcileProviderEvidence([{ ...base, quality: [metric, { ...metric, value: 30 }] }]);
  assert.deepEqual(result?.quality?.map(row => row.value), [20, 30]);
  assert.equal(observationKey({ a: 1, b: 2 }), observationKey({ b: 2, a: 1 }));
});
test('actual Brevard and Chicago batch does not suppress pre-existing evidence', () => {
  const brevard = findProviderEvidenceByConfirmedKeys(['FDID:FL:19182', 'NERIS:FD12009171'])!;
  assert.ok(brevard.equipment?.some(row => row.model === 'LIFEPAK 15'));
  assert.ok(brevard.quality?.length);
  assert.equal(brevard.procurement?.length, 1);
  assert.equal(brevard.procurement[0].amountBasis, 'Authorization');
  assert.equal(brevard.procurement[0].supplier, undefined);
  const chicago = findProviderEvidenceByConfirmedKeys(['FDID:IL:CS931'])!;
  assert.ok(chicago.funding?.length);
  assert.equal(chicago.procurement?.[0].endsOn, '2028-12-19');
  assert.equal(chicago.procurement?.[0].amountBasis, 'Contract ceiling');
  const chicagoPayments = chicago.funding!.filter(row => row.status === 'Reported expenditure' && row.purchasingVehicle?.startsWith('243444'));
  assert.deepEqual(chicagoPayments.map(row => row.transactionId), Array(3).fill('chicago-243444'));
  assert.deepEqual(chicagoPayments.map(({ source, amount }) => [source.date, amount]), [
    ['CY2024', 8666476.35], ['CY2025', 315912.56], ['through 2026-10-15', 416809.49],
  ]);
  assert.equal(chicagoPayments.reduce((total, row) => total + (row.amount ?? 0), 0), 9399198.4);
  assert.match(chicagoPayments[2].basis, /PVCI26CI702389/);
  assert.doesNotMatch(chicago.funding!.map(row => row.title).join(' '), /payment, October 15, 2026/);
  assert.equal(findProviderEvidenceByConfirmedKeys(['FDID:FL:19182', 'FDID:IL:CS931']), undefined);
});
test('all source-specific station directories survive reconciliation', () => {
  const directory = { source, stations: [{ name: 'Test station', number: '1', category: 'Department' as const, address: 'Test fixture' }] };
  const revised = { ...directory, source: { ...source, date: '2026' } };
  const result = reconcileProviderEvidence([{ ...base, stationDirectory: directory }, { ...base, stationDirectory: revised }]);
  assert.equal(result?.stationDirectories?.length, 2);
});

test('municipal monitor approvals are attributed to the exact department and retain their lifecycle', () => {
  for (const row of [
    { key: 'FDID:TX:GB803', model: 'X Series', count: 8, supplier: 'Zoll Medical Corporation', date: '2023-01-18', amount: 370052.72 },
    { key: 'FDID:MI:08205', model: 'LIFEPAK 35', count: 10, supplier: 'Stryker Sales, LLC', date: '2026-01-27', amount: 643660 },
    { key: 'FDID:OH:18084', model: 'LIFEPAK 35', count: 5, supplier: 'Stryker Corporation', date: '2026-04-27', amount: 349793.4 },
  ]) {
    const evidence = findProviderEvidenceByConfirmedKeys([row.key]);
    const device = evidence?.equipment?.find(entry => entry.model === row.model);
    assert.ok(device);
    assert.equal(device.status, 'Purchase approved');
    assert.equal(device.quantity, row.count);
    assert.equal(device.approvedOn, row.date);
    assert.equal(device.supplier, row.supplier);
    assert.equal(device.lastPurchasedOn, undefined);
    assert.equal(device.paidOn, undefined);
    assert.equal(device.deployment, undefined);
    const approval = evidence?.procurement?.find(entry => entry.eventDate === row.date && entry.supplier === row.supplier);
    assert.ok(approval);
    assert.equal(approval.status, 'Approved');
    assert.equal(approval.amountBasis, 'Authorization');
    assert.equal(approval.amount, row.amount);
    assert.equal(approval.supplier, row.supplier);
  }
  assert.ok(!findProviderEvidenceByConfirmedKeys(['FDID:MI:08206'])?.procurement?.some(entry =>
    entry.transactionId === 'dearborn-resolution-1-47-26'));
});
