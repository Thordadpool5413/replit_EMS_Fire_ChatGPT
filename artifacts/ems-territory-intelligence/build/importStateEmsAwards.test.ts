import assert from 'node:assert/strict';
import test from 'node:test';
import { parseStateEmsAwards } from './importStateEmsAwards';
import { stateEmsAwardRecords } from '../src/services/stateEmsAwards';

const currency = (n: number) => n.toFixed(2);
// Local layout fixtures reconstructed from the checked public observations, not network requests.
const flRows = stateEmsAwardRecords.filter(row => row.state === 'FL');
const florida = [1, 2].map(page => [
  'State EMS Matching Grant Awards 2026',
  ...flRows.filter(row => row.page === page).map(row =>
    `${row.recipient}  ${row.fundingStatus}  $ ${currency(row.stateAward!)}  $ ${row.localMatch === null ? '-' : currency(row.localMatch)}  $ ${currency(row.projectTotal!)} ${row.purpose}`),
].join('\n')).join('\f');
const vaRows = stateEmsAwardRecords.filter(row => row.state === 'VA');
const virginia = 'July 1, 2026 - June 30, 2027\n' + vaRows.map((row, index) =>
  (row.rowId.endsWith(':item-1') ? `${index + 1}. ${row.recipient} ( ${row.awardCode} )\n` : '') +
  `${row.purpose} - $${currency(row.reportedAward)}(${row.matchText.replace(' State/Local Match', '')}) State/Local Match Avg Grade: 1.00`,
).join('\n');

test('Florida layout import retains pages, multiple recipient projects and all three amounts', () => {
  const rows = parseStateEmsAwards('FL', florida, 'FL:test-document');
  assert.equal(rows.length, 43);
  assert.equal(rows[36].page, 2);
  assert.equal(rows[0].recipient, rows[1].recipient);
  assert.notEqual(rows[0].recordId, rows[1].recordId);
  assert.equal(rows[0].stateAward, 117000);
  assert.equal(rows[0].localMatch, 13000);
  assert.equal(rows[0].projectTotal, 130000);
  assert.equal(rows[0].publishedOn, null);
});

test('Virginia layout import retains native award codes and item identity across recipients', () => {
  const rows = parseStateEmsAwards('VA', virginia, 'VA:test-document');
  assert.equal(rows.length, 130);
  assert.equal(new Set(rows.map(row => row.rowId)).size, 130);
  assert.equal(rows[0].awardCode, 'ES-C03/06-26');
  assert.equal(rows[0].stateAward, null);
  assert.equal(rows[0].localMatch, null);
});

test('changed columns, missing rows, unsupported cycles and inconsistent totals fail explicitly', () => {
  assert.throws(() => parseStateEmsAwards('FL', florida.replace('$ 117000.00', '$ 117001.00'), 'changed'));
  assert.throws(() => parseStateEmsAwards('FL', florida.replace('Partial  $', 'Partial  USD'), 'changed'));
  assert.throws(() => parseStateEmsAwards('FL', florida.replace(/State EMS Matching Grant Awards 2026/g, 'Awards 2027'), 'changed'));
  assert.throws(() => parseStateEmsAwards('VA', virginia.replace('July 1, 2026 - June 30, 2027', '2027 awards'), 'changed'));
  assert.throws(() => parseStateEmsAwards('VA', 'July 1, 2026 - June 30, 2027\n1 Device - $100.00(50 / 50) State/Local Match Avg Grade: 1.00', 'changed'));
});
