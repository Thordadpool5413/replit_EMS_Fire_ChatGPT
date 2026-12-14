import assert from 'node:assert/strict';
import test from 'node:test';
import { assertRetainedEvidence, assertRetainedAliasEvidence, reconcileConfirmedAliasEvidence, reconcileProviderEvidence, observationKey } from './reconcileProviderEvidence';
import { findProviderEvidenceByConfirmedKeys, resolveCanonicalProviderEvidence, type ProviderEvidence } from '../data/providerProfileEvidence';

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
    { key: 'FDID:CA:24030', model: 'LIFEPAK 35', count: 1, supplier: 'Stryker', date: '2026-10-05', amount: 60000 },
    { key: 'FDID:MI:08108', model: 'LIFEPAK 35', count: 5, supplier: 'Stryker Sales, LLC', date: '2026-10-28', amount: 340732.6 },
    { key: 'FDID:MI:08101', model: 'LUCAS', count: 6, supplier: 'Stryker Medical', date: '2021-02-16', amount: 95793.67 },
    { key: 'FDID:TX:KZ601', model: 'LIFEPAK 35', count: 1, supplier: 'Stryker Sales, LLC', date: '2025-02-04', amount: 66655.37 },
    { key: 'FDID:TN:71333', model: 'X Series', count: 1, supplier: 'ZOLL Medical Corporation', date: '2026-03-19', amount: 45728.94 },
    { key: 'FDID:OK:72002', model: 'LIFEPAK 35', count: 12, supplier: 'Stryker Emergency Medical Services Equipment', date: '2026-10-06', amount: 642760.12 },
    { key: 'FDID:OK:72002', model: 'LUCAS', count: 3, supplier: 'Stryker Emergency Medical Services Equipment', date: '2026-10-06', amount: 48410.67 },
  ]) {
    const evidence = findProviderEvidenceByConfirmedKeys([row.key]);
    // A proposal and its later approval may describe the same model. Match the
    // exact authorized observation, not whichever lifecycle event appears first.
    const approved = evidence?.equipment?.filter(entry => entry.model === row.model &&
      entry.status === 'Purchase approved' && entry.approvedOn === row.date && entry.supplier === row.supplier) ?? [];
    assert.equal(approved.length, 1, row.key + ' must retain one exact authorization');
    const device = approved[0];
    assert.ok(device);
    assert.equal(device.status, 'Purchase approved');
    assert.equal(device.quantity, row.count);
    assert.equal(device.approvedOn, row.date);
    assert.equal(device.supplier, row.supplier);
    assert.equal(device.lastPurchasedOn, undefined);
    assert.equal(device.paidOn, undefined);
    assert.equal(device.deployment, undefined);
    const approval = evidence?.procurement?.find(entry => entry.eventDate === row.date && entry.title.includes(row.model));
    assert.ok(approval);
    assert.equal(approval.status, 'Approved');
    assert.equal(approval.amountBasis, 'Authorization');
    assert.equal(approval.amount, row.amount);
    assert.equal(approval.supplier, row.supplier);
  }
  const dearborn = findProviderEvidenceByConfirmedKeys(['FDID:MI:08205']);
  const project = dearborn?.equipment?.filter(entry =>
    entry.assetContext?.capitalProject?.projectId === 'dearborn-resolution-1-47-26') ?? [];
  assert.equal(project.length, 2);
  assert.deepEqual(project.map(entry => [entry.status, entry.assetContext?.quantityBasis]).sort(),
    [['Proposed purchase', 'requested'], ['Purchase approved', 'authorized']].sort());
  assert.equal(project.filter(entry => entry.status === 'Purchase approved').reduce((n, entry) => n + (entry.quantity ?? 0), 0), 10);
  assert.ok(project.every(entry => !entry.lastPurchasedOn && !entry.acquiredOn && !entry.paidOn));
  assert.equal(dearborn?.procurement?.filter(entry => entry.transactionId === 'dearborn-resolution-1-47-26').length, 1);
  assert.ok(!findProviderEvidenceByConfirmedKeys(['FDID:MI:08206'])?.procurement?.some(entry =>
    entry.transactionId === 'dearborn-resolution-1-47-26'));
});

test('municipal service authorizations carry package amounts without creating equipment records', () => {
  for (const row of [
    { key: 'FDID:CA:07090', transactionId: 'contra-costa-board-25-683', amount: 100900 },
    { key: 'FDID:CA:30060', transactionId: 'orange-council-25-0359', amount: 40000 },
  ]) {
    const evidence = findProviderEvidenceByConfirmedKeys([row.key]);
    const approval = evidence?.procurement?.find(entry => entry.transactionId === row.transactionId);
    assert.ok(approval);
    assert.equal(approval.status, 'Approved');
    assert.equal(approval.amountBasis, 'Authorization');
    assert.equal(approval.amount, row.amount);
    assert.equal(approval.startsOn, undefined);
    assert.equal(approval.endsOn, undefined);
    assert.ok(!evidence?.equipment?.some(device => device.source.url === approval.source.url));
  }
  assert.ok(!findProviderEvidenceByConfirmedKeys(['FDID:MI:08102'])?.procurement?.some(entry =>
    entry.transactionId === 'ann-arbor-council-21-0125'));
});

test('Durham County EMS retains one package authorization and a separate supplies amendment', () => {
  const evidence = findProviderEvidenceByConfirmedKeys(['NPI:1437159613']);
  assert.equal(evidence?.registryName, 'COUNTY OF DURHAM FINANCE DEPT');
  assert.ok(evidence?.reportedNames?.includes('Durham County EMS'));
  assert.ok(evidence?.medicalOversight?.some(row => row.person.name === 'Anjni Joiner'));
  assert.ok(evidence?.medicalOversight?.some(row => row.person.name === 'Erin Hanlin'));
  assert.equal(evidence?.quality?.find(row => row.clinicalObservation?.measureId === 'durham-2025-cardiac-arrest-survival')?.value, 16.3);
  assert.equal(evidence?.quality?.find(row => row.clinicalObservation?.measureId === 'durham-2025-bystander-cpr-aed')?.reportedComparison, '>');
  assert.deepEqual(evidence?.equipment?.map(({ model, quantity }) => [model, quantity]), [
    ['LIFEPAK 35', 55], ['LIFEPAK CR2', 26],
  ]);
  assert.ok(evidence?.equipment?.every(({ status, deployment, lastPurchasedOn }) =>
    status === 'Purchase approved' && !deployment && !lastPurchasedOn));
  assert.deepEqual(evidence?.procurement?.map(({ transactionId, amount, amountBasis }) => [transactionId, amount, amountBasis]), [
    ['durham-county-26-0145', 2779569.38, 'Authorization'],
    ['durham-county-26-0160', 75000, 'Authorization'],
  ]);
  assert.ok(evidence?.identitySources?.some(source => source.label.includes('FDID 03252')));
  assert.ok(!findProviderEvidenceByConfirmedKeys(['FDID:NC:03203'])?.procurement?.some(entry =>
    entry.transactionId.startsWith('durham-county-')));
});

test('retained observation fields must survive the actual canonical brief, not merely have a nonzero count',()=>{
  const retained:ProviderEvidence={...base,quality:[{label:'ROSC',value:20,reportingPeriod:'2025',source}],
    billing:[{label:'Published agency amount',value:42,source}],reportedNames:['Test provider','Legal source name']};
  const actual=reconcileProviderEvidence([retained,{...base,quality:[{label:'ROSC',value:30,reportingPeriod:'2026',source}]}])!;
  assert.doesNotThrow(()=>assertRetainedEvidence(retained,actual));
  assert.throws(()=>assertRetainedEvidence(retained,{...actual,quality:[actual.quality![1]]}),/observation lost/);
  assert.throws(()=>assertRetainedEvidence(retained,{...actual,billing:[]}),/billing/);
  assert.throws(()=>assertRetainedEvidence(retained,{...actual,registryKey:'other'}),/identity changed/);
});

test('authoritative canonical route preserves distinct native alias observations without suppressing either',()=>{
 const canonical:ProviderEvidence={registryKey:'FDID:MN:36302',registryName:'International Falls Fire Department',identitySources:[source]};
 const alias:ProviderEvidence={registryKey:'NPI:1386704674',registryName:'CITY OF INTERNATIONAL FALLS',funding:[{title:'Original ambulance grant',amount:235512.6,status:'Awarded',basis:'Source amount; not inventory',source}]};
 const allowed=new Set([canonical.registryKey,alias.registryKey]);
 const projected=reconcileConfirmedAliasEvidence(canonical.registryKey,allowed,[alias,canonical])!;
 assert.equal(projected.registryKey,canonical.registryKey);
 assert.equal(projected.registryName,canonical.registryName);
 assert.equal(projected.funding?.[0].amount,235512.6);
 assert.ok(projected.reportedNames?.includes(alias.registryName));
 assert.doesNotThrow(()=>assertRetainedAliasEvidence(alias,projected,allowed));
 assert.doesNotThrow(()=>assertRetainedAliasEvidence(canonical,projected,allowed));
 assert.throws(()=>assertRetainedAliasEvidence(alias,{...projected,funding:[]},allowed),/funding/);
 assert.equal(reconcileConfirmedAliasEvidence(canonical.registryKey,new Set([canonical.registryKey]),[alias,canonical]),undefined);
 assert.equal(reconcileProviderEvidence([alias,canonical]),undefined);
});

test('International Falls crosswalk and retained native NPI grant reach one existing canonical route',()=>{
 const result=resolveCanonicalProviderEvidence('MN','FDID:MN:36302');
 assert.ok(result.sourceKeys.includes('NPI:1386704674'));
 assert.ok(result.sourceKeys.includes('FDID:MN:36302'));
 assert.equal(result.evidence?.registryKey,'FDID:MN:36302');
 assert.ok(result.evidence?.identitySources?.some(row=>row.label.includes('State Fire Marshal')));
 assert.ok(result.evidence?.funding?.some(row=>row.amount===235512.6));
 assert.ok(result.evidence?.reportedNames?.includes('CITY OF INTERNATIONAL FALLS'));
 assert.throws(()=>resolveCanonicalProviderEvidence('MN','NPI:1386704674'),/requested for alias/);
});
