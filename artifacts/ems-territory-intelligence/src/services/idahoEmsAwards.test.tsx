import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { parseIdahoEmsAwards, parseIdahoFy2027Awards } from '../../build/importIdahoEmsAwards';
import {
  parseIdahoEmsaveVehicleAwardLine,
  removeAlreadyImportedIdahoFy2025VehicleAwards,
} from '../../build/importIdahoEmsaveVehicleAwards';
import rows from '../data/idahoEmsAwardRecords.json';
import vehicleRows from '../data/idahoEmsaveVehicleAwardRecords.json';
import fy2027Rows from '../data/idahoEmsaveFy2027AwardRecords.json';
import { reviewedIdahoAwardLinks } from '../data/idahoEmsAwardLinks';
import { findProviderEvidenceByConfirmedKeys } from '../data/providerProfileEvidence';
import { resolveStateEmsAwards, stateAwardFunding, stateEmsAwardRecords } from './stateEmsAwards';
import type { StateEmsAward } from '../data/stateEmsAwardTypes';

const records = rows as StateEmsAward[];
const parsedVehicleRows = vehicleRows as StateEmsAward[];
const identities = [...new Map(reviewedIdahoAwardLinks.map(link =>
  [link.providerKey, { key: link.providerKey, name: link.providerName }])).values()];
const layout = [
  'FY2025 EMS Agency Vehicle and', 'Equipment (EMSAVE) Grant Awards',
  ...['vehicles', 'equipment'].flatMap(section => [
    section === 'vehicles' ? 'V eh i cl es' : 'E q u i pm e nt',
    ...records.filter(row => row.rowId.startsWith(section + '-')).map(row =>
      `${row.rowId.split('-')[1]}. ${row.recipient}    ${row.purpose}    $${row.reportedAward.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`),
  ]),
].join('\n');

test('Idaho acquisition preserves every source row, section, amount and fingerprint', () => {
  assert.deepEqual(parseIdahoEmsAwards(layout), rows);
  assert.equal(records.length, 50);
  assert.equal(new Set(records.map(row => row.recordId)).size, 50);
  assert.equal(records.reduce((sum, row) => sum + Math.round(row.reportedAward * 100), 0), 170_000_000);
});

test('a partial, changed or malformed Idaho schedule fails rather than publishing a partial refresh', () => {
  for (const text of [
    layout.replace('FY2025', 'FY2026'),
    layout.replace(/^44\..+$/m, ''),
    layout.replace('$9,360.00', '$9,361.00'),
    layout.replace(/^12\./m, '13.'),
    layout.replace('Powerload System    $23,000.00', 'Powerload System    $broken'),
  ]) assert.throws(() => parseIdahoEmsAwards(text));
});

test('the original Idaho schedule retains all prior links and the cross-edition recipient recovery', () => {
  const resolved = resolveStateEmsAwards('ID', identities, records, reviewedIdahoAwardLinks);
  assert.equal(Object.keys(resolved.byProvider).length, 23);
  assert.equal(Object.values(resolved.byProvider).flat().length, 25);
  assert.equal(resolved.candidates.length, 25);
  assert.deepEqual(resolveStateEmsAwards('ID', identities, records, []).byProvider, {});
  assert.deepEqual(resolveStateEmsAwards('VA', identities, records).byProvider, {});
  const record = records[0];
  const foreign = { recordId: record.recordId, providerKey: 'FDID:VA:85334',
    providerName: 'Foreign', reviewedOn: '2026-11-30', method: 'Review', evidenceUrls: ['https://ems.idaho.gov/'] };
  assert.deepEqual(resolveStateEmsAwards('ID', [{ key: foreign.providerKey, name: foreign.providerName }],
    [record], [foreign]).byProvider, {});
});

test('reviewed fire identities match the bundled USFA records; EMS identities use exact NPI evidence', () => {
  const national = JSON.parse(readFileSync(new URL('../../public/registry/national/ID.json', import.meta.url), 'utf8')) as string[][];
  for (const link of reviewedIdahoAwardLinks.filter(link => link.providerKey.startsWith('FDID:'))) {
    const matches = national.filter(row => 'FDID:' + row[0].slice(5) === link.providerKey);
    assert.equal(matches.length, 1);
    assert.equal(matches[0][2], link.providerName);
    assert.equal(matches[0][3], 'ID');
    assert.match(matches[0][6], /^16\d{3}$/);
    assert.ok(matches[0][10]);
  }
  const emsLinks = reviewedIdahoAwardLinks.filter(link => link.providerKey.startsWith('NPI:'));
  assert.deepEqual([...new Set(emsLinks.map(link => link.providerKey))].sort(), ['NPI:1174130074', 'NPI:1558372847', 'NPI:1669525978', 'NPI:1720082712', 'NPI:1841291630', 'NPI:1861558868', 'NPI:1871717272', 'NPI:1881691491', 'NPI:1962485946', 'NPI:1982727988']);
  for (const link of emsLinks) {
    assert.ok(link.evidenceUrls.some(url =>
      url === `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=${link.providerKey.slice(4)}`));
    assert.ok(link.method.includes('ambulance taxonomy'));
  }
});

test('public and saved-profile evidence lookup returns the same dated grant observations, not inventory', () => {
  for (const link of reviewedIdahoAwardLinks) {
    const evidence = findProviderEvidenceByConfirmedKeys([link.providerKey])!;
    const award = evidence.funding?.find(entry => entry.evidenceId === link.recordId);
    assert.ok(award);
    assert.equal(award.status, 'Awarded');
    assert.equal(award.spendBy, undefined);
    assert.equal(award.awardedOn, null);
    assert.equal(award.projectTotal, null);
    assert.equal(award.localMatch, undefined);
    assert.equal(Boolean(evidence.equipment?.some(entry => entry.source.url.includes('FY2025-Award'))), false);
    assert.ok(award.rowId);
    assert.match(award.source.url, /ems\.idaho\.gov\/.+#page=(1|7|9|11)$/);
    assert.match(award.basis, /delivered assets, installed inventory and supplier are not established/);
  }
});

test('a grant description containing a model or quantity never creates supplier, purchase or current stock', () => {
  const row = records.find(row => row.rowId === 'equipment-2')!;
  const award = stateAwardFunding(row, reviewedIdahoAwardLinks.find(link => link.recordId === row.recordId)!);
  assert.match(award.title, /AED \(4\)/);
  assert.equal(award.amount, 6800);
  assert.equal(award.stateAward, 6800);
  assert.equal(award.source.date, 'Publication date not reported');
  assert.match(award.basis, /Award authorization only/);
  assert.equal((award as unknown as Record<string, unknown>).supplier, undefined);
  assert.equal((award as unknown as Record<string, unknown>).quantity, undefined);
});

test('the multi-year vehicle parser retains the reported county as source scope only', () => {
  const row = parseIdahoEmsaveVehicleAwardLine(
    '2     Boise    Garden Valley Fire Protection District    Non-Transport/Rescue    $76,915',
    'FY2026',
    'ID:sha256:report',
    7,
  );
  assert.equal(row.reportedCounty, 'Boise');
  assert.equal(row.purpose, 'Non-Transport/Rescue');
  assert.equal(row.reportedAward, 76915);
  assert.equal(row.page, 7);
  assert.equal(row.status, 'Awarded');
  assert.match(row.amountBasis, /not a purchase price, invoice, payment or verified delivered vehicle/);
  assert.throws(() => parseIdahoEmsaveVehicleAwardLine(
    '2 Boise Garden Valley Fire Protection District $76,915', 'FY2026', 'ID:sha256:report', 7,
  ));
});

test('the multi-year source adds 29 nonduplicate vehicle awards and cross-checks six FY2025 rows', () => {
  assert.equal(parsedVehicleRows.length, 29);
  assert.deepEqual(
    Object.fromEntries(['FY2022', 'FY2023', 'FY2024', 'FY2026'].map(cycle => [
      cycle, parsedVehicleRows.filter(row => row.cycle === cycle).length,
    ])),
    { FY2022: 9, FY2023: 6, FY2024: 7, FY2026: 7 },
  );
  assert.ok(parsedVehicleRows.every(row =>
    row.sourceUrl.includes('FY22-FY26-EMSAVE-Report_Final.pdf') &&
    row.rowId.startsWith('vehicles-FY') && row.reportedCounty && row.awardedOn === null &&
    row.publishedOn === null && row.stateAward === row.reportedAward &&
    row.localMatch === null && row.projectTotal === null));

  const fy2025Recipients = [
    ['Wilderness Ranch Fire Protection District', 'Ada', 115000, 'vehicles-6'],
    ['Meadows Valley Rural Fire District', 'Adams', 76691, 'vehicles-5'],
    ['Bannock County Ambulance District', 'Bannock', 208333, 'vehicles-1'],
    ['Intermountain Cassia Hospital Paramedics', 'Cassia', 126643, 'vehicles-4'],
    ['Franklin County Ambulance Association', 'Franklin', 208333, 'vehicles-3'],
    ['Cascade Rural Fire Protection District', 'Valley', 115000, 'vehicles-2'],
  ] as const;
  const reportRows = fy2025Recipients.map(([recipient, reportedCounty, reportedAward, rowId], index) => {
    const prior = records.find(row => row.rowId === rowId)!;
    return {
      ...prior, recordId: `report-row-${index}`, documentId: 'ID:sha256:report',
      rowId: `vehicles-FY2025-${index + 1}`, recipient, reportedCounty, reportedAward,
    };
  });
  assert.deepEqual(removeAlreadyImportedIdahoFy2025VehicleAwards(
    [...reportRows, ...parsedVehicleRows], records,
  ), parsedVehicleRows);
  assert.throws(() => removeAlreadyImportedIdahoFy2025VehicleAwards(
    [{ ...reportRows[0], reportedAward: 1 }, ...reportRows.slice(1), ...parsedVehicleRows], records,
  ));
});

test('eight individually reviewed vehicle report rows attach; ambiguous and unsupported agencies stay candidates', () => {
  const idahoRows = stateEmsAwardRecords.filter(row => row.state === 'ID' && row.cycle !== 'FY2027');
  const resolved = resolveStateEmsAwards('ID', identities, idahoRows, reviewedIdahoAwardLinks);
  assert.equal(Object.keys(resolved.byProvider).length, 25);
  assert.equal(Object.values(resolved.byProvider).flat().length, 33);
  assert.equal(resolved.candidates.length, 46);
  assert.equal(resolved.byProvider['NPI:1962485946'].length, 2);
  assert.equal(resolved.byProvider['NPI:1861558868'].length, 2);
  assert.ok(!resolved.byProvider['NPI:1053801035'], 'East Boise has multiple same-locality NPI identities');
  assert.ok(!resolved.byProvider['NPI:1881582195'], 'Marsing has multiple same-locality NPI identities');
  assert.equal(resolved.candidates.filter(candidate =>
    candidate.recordId.startsWith('ID:sha256:69fbb80ffe27ceaba58581ce78f3ae2bee59cfcea3ff80a3fc0e1ec40539b69b:')).length, 21);
});

test('new vehicle grants appear as award evidence on exact profiles, not equipment inventory', () => {
  const newlyLinked = reviewedIdahoAwardLinks.filter(link =>
    link.recordId.startsWith('ID:sha256:69fbb80ffe27ceaba58581ce78f3ae2bee59cfcea3ff80a3fc0e1ec40539b69b:'));
  assert.equal(newlyLinked.length, 8);
  for (const link of newlyLinked) {
    const evidence = findProviderEvidenceByConfirmedKeys([link.providerKey])!;
    const award = evidence.funding?.find(entry => entry.evidenceId === link.recordId);
    assert.ok(award);
    assert.equal(award.status, 'Awarded');
    assert.ok(award.reportedCounty);
    assert.match(award.basis, /not a verified provider headquarters or service territory/);
    assert.match(award.source.url, /FY22-FY26-EMSAVE-Report_Final\.pdf#page=(7|9|11)$/);
    assert.equal(Boolean(evidence.equipment?.some(item => item.source.url.includes('FY22-FY26-EMSAVE-Report'))), false);
    assert.equal((award as unknown as Record<string, unknown>).supplier, undefined);
  }
});

test('FY2027 complete original edition and exact provider relationships', () => {
  const current = fy2027Rows as StateEmsAward[];
  const text = ['FY2027 EMS Agency Vehicle and', 'Equipment (EMSAVE) Grant Awards',
    ...['vehicles','equipment'].flatMap(section => [section === 'vehicles' ? 'Vehicles' : 'Equipment',
      ...current.filter(r => r.rowId.startsWith(section + '-')).map(r =>
        r.rowId.split('-')[1] + '. ' + r.recipient + '    ' + r.purpose + '    $' +
        r.reportedAward.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}))])
  ].join('\n');
  assert.deepEqual(parseIdahoFy2027Awards(text), current);
  assert.equal(current.length,39);
  assert.equal(new Set(current.map(r=>r.recordId)).size,39);
  assert.equal(current.reduce((s,r)=>s+Math.round(r.reportedAward*100),0),169964000);
  assert.throws(()=>parseIdahoFy2027Awards(text.replace(/^34\..+$/m,'')));
  assert.ok(current.every(r=>stateEmsAwardRecords.some(v=>v.recordId===r.recordId)));
  const resolved=resolveStateEmsAwards('ID', identities, current, reviewedIdahoAwardLinks);
  const attached=Object.values(resolved.byProvider).flat();
  assert.equal(attached.length,14);
  assert.equal(Object.keys(resolved.byProvider).length,14);
  assert.equal(resolved.candidates.length,25);
  assert.equal(attached.reduce((s,r)=>s+Math.round(r.amount!*100),0),54194413);
  assert.ok(attached.every(r=>r.status==='Awarded' && r.spendBy===undefined && r.awardedOn===null &&
    (r as unknown as Record<string,unknown>).supplier===undefined &&
    (r as unknown as Record<string,unknown>).quantity===undefined));
  assert.equal(resolved.byProvider['FDID:ID:57301'][0].title,'Idaho EMSAVE · Monitor/AED');
  assert.ok(resolved.byProvider['NERIS:FD16015191']);
  const neris=JSON.parse(readFileSync(new URL('../../public/registry/neris-stations/ID.json', import.meta.url),'utf8')) as {id:string;name:string;state:string}[];
  assert.equal(neris.filter(r=>r.id==='FD16015191' && r.state==='ID' && r.name==='Wilderness Ranch Fire Protection District').length,1);
});
