import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import type { StateEmsAward } from '../src/data/stateEmsAwardTypes';

export const idahoAwardSource = {
  sha256: '5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba',
  layoutSha256: '3dfe1f25a41deeb94b0b25d11cdc82cc45b12e6c347a5a5f60c4dccca943b0c8',
  url: 'https://ems.idaho.gov/wp-content/uploads/2026/06/FY2025-Award-List-Final.pdf',
};

/** This reviewed edition only. A changed document requires a fresh identity review. */
export function parseIdahoEmsAwards(text: string): StateEmsAward[] {
  assert.match(text, /FY2025 EMS Agency Vehicle and/);
  assert.match(text, /Equipment \(EMSAVE\) Grant Awards/);
  const rows: StateEmsAward[] = [];
  let section: 'vehicles' | 'equipment' | undefined;
  let sequence = 0;
  for (const line of text.split('\n')) {
    if (/^\s*V\s*eh\s*i\s*cl\s*es\s*$/.test(line)) {
      assert.equal(section, undefined, 'Repeated vehicle heading');
      section = 'vehicles'; sequence = 0; continue;
    }
    if (/^\s*E\s*q\s*u\s*i\s*pm\s*e\s*nt\s*$/.test(line)) {
      assert.equal(section, 'vehicles', 'Equipment heading out of order');
      section = 'equipment'; sequence = 0; continue;
    }
    const match = /^\s*(\d+)\.\s+(.+?)\s{2,}(.+?)\s+\$([\d,]+\.\d{2})\s*$/.exec(line);
    if (!match) {
      assert.ok(!/^\s*\d+\.\s/.test(line), 'Unparsed award row');
      continue;
    }
    assert.ok(section, 'Award outside a named section');
    assert.equal(Number(match[1]), ++sequence, 'Missing or repeated source row');
    const rowId = section + '-' + match[1];
    const documentId = 'ID:sha256:' + idahoAwardSource.sha256;
    const amount = Number(match[4].replace(/,/g, ''));
    assert.ok(Number.isFinite(amount) && amount > 0, 'Invalid award amount');
    rows.push({
      recordId: documentId + ':' + rowId, documentId, rowId, page: 1, state: 'ID',
      program: 'Idaho EMSAVE', cycle: 'FY2025', recipient: match[2],
      awardCode: null, purpose: match[3], status: 'Awarded',
      fundingStatus: section === 'vehicles' ? 'Vehicle grant award' : 'Equipment grant award',
      reportedAward: amount, stateAward: amount, localMatch: null, projectTotal: null,
      matchText: 'Not separately reported',
      amountBasis: 'Published state grant award; not a purchase price, expenditure, payment or delivered quantity',
      publishedOn: null, awardedOn: null, observedOn: '2026-11-30',
      sourceUrl: idahoAwardSource.url, excerpt: line.trim().replace(/\s+/g, ' '),
    });
  }
  for (const [sectionName, count] of [['vehicles', 6], ['equipment', 44]] as const) {
    const selected = rows.filter(row => row.rowId.startsWith(sectionName + '-'));
    assert.equal(selected.length, count, 'Incomplete award section');
    assert.equal(selected.reduce((sum, row) => sum + Math.round(row.reportedAward * 100), 0),
      85_000_000, 'Published section total changed');
  }
  return rows;
}

async function main() {
  const [pdf, text, output] = process.argv.slice(2);
  assert.ok(pdf && text && output, 'Usage: importIdahoEmsAwards.ts <source.pdf> <layout.txt> <output.json>');
  assert.equal(createHash('sha256').update(await readFile(pdf)).digest('hex'), idahoAwardSource.sha256,
    'Source edition changed; do not reuse reviewed links');
  const layout = await readFile(text, 'utf8');
  assert.equal(createHash('sha256').update(layout).digest('hex'), idahoAwardSource.layoutSha256,
    'Extracted source text changed; do not reuse reviewed links');
  const rows = parseIdahoEmsAwards(layout);
  await writeFile(output, JSON.stringify(rows, null, 2) + '\n');
  console.log(JSON.stringify({ sourceRows: rows.length, state: 'ID', amount: 1_700_000 }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
