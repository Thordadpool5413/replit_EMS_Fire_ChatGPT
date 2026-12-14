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

export const idahoFy2027AwardSource = { sha256: 'c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4', layoutSha256: '58f9e14295cd8b0d90d0ea3be8467e6e87a2de871be60e90bd51799fba41a8d7', url: 'https://ems.idaho.gov/wp-content/uploads/2026/06/Award-List-Published-062926.pdf' };

/** Only pinned reviewed editions; a changed document requires fresh review. */
function parseIdahoAwardEdition(text: string, source: typeof idahoAwardSource, cycle: string, observedOn: string, sections: readonly (readonly [string, number, number])[]): StateEmsAward[] {
  assert.ok(text.includes(cycle + ' EMS Agency Vehicle and'), 'Unexpected edition heading');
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
    const documentId = 'ID:sha256:' + source.sha256;
    const amount = Number(match[4].replace(/,/g, ''));
    assert.ok(Number.isFinite(amount) && amount > 0, 'Invalid award amount');
    rows.push({
      recordId: documentId + ':' + rowId, documentId, rowId, page: 1, state: 'ID',
      program: 'Idaho EMSAVE', cycle, recipient: match[2],
      awardCode: null, purpose: match[3], status: 'Awarded',
      fundingStatus: section === 'vehicles' ? 'Vehicle grant award' : 'Equipment grant award',
      reportedAward: amount, stateAward: amount, localMatch: null, projectTotal: null,
      matchText: 'Not separately reported',
      amountBasis: 'Published state grant award; not a purchase price, expenditure, payment or delivered quantity',
      publishedOn: null, awardedOn: null, observedOn,
      sourceUrl: source.url, excerpt: line.trim().replace(/\s+/g, ' '),
    });
  }
  for (const [sectionName, count, cents] of sections) {
    const selected = rows.filter(row => row.rowId.startsWith(sectionName + '-'));
    assert.equal(selected.length, count, 'Incomplete award section');
    assert.equal(selected.reduce((sum, row) => sum + Math.round(row.reportedAward * 100), 0),
      cents, 'Published section total changed');
  }
  return rows;
}

export function parseIdahoEmsAwards(text: string): StateEmsAward[] {
  return parseIdahoAwardEdition(text, idahoAwardSource, 'FY2025', '2026-11-30', [['vehicles', 6, 85_000_000], ['equipment', 44, 85_000_000]]);
}
export function parseIdahoFy2027Awards(text: string): StateEmsAward[] {
  return parseIdahoAwardEdition(text, idahoFy2027AwardSource, 'FY2027', '2026-12-14', [['vehicles', 5, 102_000_000], ['equipment', 34, 67_964_000]]);
}

async function main() {
  const [pdf, text, output, cycle = 'FY2025'] = process.argv.slice(2);
  assert.ok(cycle === 'FY2025' || cycle === 'FY2027', 'Unsupported edition');
  const source = cycle === 'FY2027' ? idahoFy2027AwardSource : idahoAwardSource;
  assert.ok(pdf && text && output, 'Usage: importIdahoEmsAwards.ts <source.pdf> <layout.txt> <output.json>');
  assert.equal(createHash('sha256').update(await readFile(pdf)).digest('hex'), source.sha256,
    'Source edition changed; do not reuse reviewed links');
  const layout = await readFile(text, 'utf8');
  assert.equal(createHash('sha256').update(layout).digest('hex'), source.layoutSha256,
    'Extracted source text changed; do not reuse reviewed links');
  const rows = cycle === 'FY2027' ? parseIdahoFy2027Awards(layout) : parseIdahoEmsAwards(layout);
  await writeFile(output, JSON.stringify(rows, null, 2) + '\n');
  console.log(JSON.stringify({ sourceRows: rows.length, state: 'ID', amount: rows.reduce((sum, row) => sum + Math.round(row.reportedAward * 100), 0) / 100 }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
