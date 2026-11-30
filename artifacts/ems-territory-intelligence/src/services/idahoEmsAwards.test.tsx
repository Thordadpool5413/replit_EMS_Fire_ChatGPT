import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { parseIdahoEmsAwards } from '../../build/importIdahoEmsAwards';
import rows from '../data/idahoEmsAwardRecords.json';
import { reviewedIdahoAwardLinks } from '../data/idahoEmsAwardLinks';
import { findProviderEvidenceByConfirmedKeys } from '../data/providerProfileEvidence';
import { resolveStateEmsAwards, stateAwardFunding } from './stateEmsAwards';
import type { StateEmsAward } from '../data/stateEmsAwardTypes';

const records = rows as StateEmsAward[];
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

test('only reviewed recipients attach: 12 awards, 11 departments; the other 38 stay in review', () => {
  const resolved = resolveStateEmsAwards('ID', identities);
  assert.equal(Object.keys(resolved.byProvider).length, 11);
  assert.equal(Object.values(resolved.byProvider).flat().length, 12);
  assert.equal(resolved.candidates.length, 38);
  assert.deepEqual(resolveStateEmsAwards('ID', identities, records, []).byProvider, {});
  assert.deepEqual(resolveStateEmsAwards('VA', identities, records).byProvider, {});
  const record = records[0];
  const foreign = { recordId: record.recordId, providerKey: 'FDID:VA:85334',
    providerName: 'Foreign', reviewedOn: '2026-11-30', method: 'Review', evidenceUrls: ['https://ems.idaho.gov/'] };
  assert.deepEqual(resolveStateEmsAwards('ID', [{ key: foreign.providerKey, name: foreign.providerName }],
    [record], [foreign]).byProvider, {});
});

test('reviewed source identities still match the bundled USFA names, state and county', () => {
  const national = JSON.parse(readFileSync(new URL('../../public/registry/national/ID.json', import.meta.url), 'utf8')) as string[][];
  for (const link of reviewedIdahoAwardLinks) {
    const matches = national.filter(row => 'FDID:' + row[0].slice(5) === link.providerKey);
    assert.equal(matches.length, 1);
    assert.equal(matches[0][2], link.providerName);
    assert.equal(matches[0][3], 'ID');
    assert.match(matches[0][6], /^16\d{3}$/);
    assert.ok(matches[0][10]);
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
    assert.ok(!evidence.equipment?.some(entry => entry.source.url.includes('FY2025-Award')));
    assert.ok(award.rowId);
    assert.match(award.source.url, /ems\.idaho\.gov\/.+#page=1$/);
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
