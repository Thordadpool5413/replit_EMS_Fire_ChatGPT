import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import type { StateEmsAward } from '../src/data/stateEmsAwardTypes';

const money = (raw: string) => Number(raw.replace(/[$,\s]/g, ''));
const cents = (value: number) => Math.round(value * 100);

/** Bounded to the two rechecked editions. Unknown layouts fail, rather than silently dropping rows. */
export function parseStateEmsAwards(state: 'FL' | 'VA', text: string, documentId: string): StateEmsAward[] {
  const florida = state === 'FL';
  assert.match(text, florida ? /State EMS Matching Grant Awards 2026/ : /July 1, 2026 - June 30, 2027/);
  const rows: StateEmsAward[] = [];
  let recipient = '', code = '', item = 0, recipientCount = 0;
  const pages = text.split('\f').filter(page => page.trim());
  pages.forEach((page, index) => {
    for (const line of page.split('\n')) {
      const heading = /^\s*(\d+)\.\s+(.+?)\s+\(\s*([A-Z]{2}-C\d+\/06-26)\s*\)\s*$/.exec(line);
      if (heading) {
        recipient = heading[2]; code = heading[3]; item = 0; recipientCount++;
      }
      const fl = florida && /^\s*(.+?)\s{2,}(Partial|Fully|Full)\s+\$\s*([\d,]+\.\d{2})\s+\$\s*([\d,]+\.\d{2}|-)\s+\$\s*([\d,]+\.\d{2})\s+(.+?)\s*$/.exec(line);
      const va = !florida && /^\s*(.+?)\s+-\s+\$([\d,]+\.\d{2})\((\d+)\s*\/\s*(\d+)\)\s*State\/Local Match/.exec(line);
      if (!fl && !va) {
        assert.ok(!/State\/Local Match Avg Grade/.test(line) && !/^\s*.+\s+(?:Partial|Fully|Full)\s+\$/.test(line), 'Unparsed award row: ' + line);
        continue;
      }
      assert.ok(fl || (recipient && code), 'RSAF item without recipient');
      const rowId = fl ? 'row-' + (rows.length + 1) : code + ':item-' + (++item);
      const reportedAward = money(fl ? fl[3] : va![2]);
      const localMatch = fl && fl[4] !== '-' ? money(fl[4]) : null;
      const projectTotal = fl ? money(fl[5]) : null;
      if (fl) assert.equal(cents(reportedAward + (localMatch ?? 0)), cents(projectTotal!), 'Florida project split changed');
      rows.push({
        recordId: documentId + ':' + rowId, documentId, rowId, page: index + 1, state,
        program: florida ? 'Florida EMS Matching Grants' : 'Virginia RSAF',
        cycle: florida ? '2026 awards' : '2026-07-01 – 2027-06-30',
        recipient: fl ? fl[1] : recipient, awardCode: fl ? null : code,
        purpose: fl ? fl[6] : va![1], status: 'Awarded',
        fundingStatus: fl ? fl[2] : 'RSAF grant award',
        reportedAward, stateAward: fl ? reportedAward : null, localMatch, projectTotal,
        matchText: fl ? fl[4] : va![3] + ' / ' + va![4] + ' State/Local Match',
        amountBasis: florida ? 'State award; grantee match and project total reported separately' :
          'Published RSAF item award; state/local dollar shares and project total not separately stated; not derived from match ratio',
        // Neither an upload-path date nor an award cycle is a publication/transaction date.
        publishedOn: null, awardedOn: null, observedOn: '2026-11-29',
        sourceUrl: florida ? 'https://www.floridahealth.gov/wp-content/uploads/2026/02/ems-matching-grants-awarded.pdf' :
          'https://www.vdh.virginia.gov/content/uploads/sites/23/egift_awards_060826.pdf',
        excerpt: line.trim().replace(/\s+/g, ' '),
      });
    }
  });
  assert.equal(rows.length, florida ? 43 : 130);
  if (!florida) assert.equal(recipientCount, 63);
  assert.equal(rows.reduce((total, row) => total + cents(row.reportedAward), 0), florida ? 194199197 : 460321462);
  return rows;
}

async function main() {
  const [directory, output] = process.argv.slice(2);
  assert.ok(directory && output, 'Usage: tsx build/importStateEmsAwards.ts <directory containing fl/va.pdf and fl/va.txt from pdftotext -layout> <output.json>');
  const rows: StateEmsAward[] = [];
  for (const state of ['FL', 'VA'] as const) {
    const stem = directory + '/' + state.toLowerCase();
    const digest = createHash('sha256').update(await readFile(stem + '.pdf')).digest('hex');
    rows.push(...parseStateEmsAwards(state, await readFile(stem + '.txt', 'utf8'), state + ':sha256:' + digest));
  }
  await writeFile(output, JSON.stringify(rows, null, 2) + '\n');
  console.log('Imported public state EMS award rows:', rows.length);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
