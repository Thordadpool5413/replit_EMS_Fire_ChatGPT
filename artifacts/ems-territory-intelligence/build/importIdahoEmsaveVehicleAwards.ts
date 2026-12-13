import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import type { StateEmsAward } from '../src/data/stateEmsAwardTypes';

export const idahoEmsaveVehicleReportSource = {
  sha256: '69fbb80ffe27ceaba58581ce78f3ae2bee59cfcea3ff80a3fc0e1ec40539b69b',
  layoutSha256: '5771c61e9a0c97e34f11228fbf6843290f0fdc8f1b474dce70a5a578cf3af3cb',
  url: 'https://ems.idaho.gov/wp-content/uploads/2026/06/FY22-FY26-EMSAVE-Report_Final.pdf',
};

const sections = [
  { cycle: 'FY2026', heading: 'FIGURE 3:', page: 7, count: 7 },
  { cycle: 'FY2025', heading: 'FIGURE 4:', page: 8, count: 6 },
  { cycle: 'FY2024', heading: 'FIGURE 5:', page: 9, count: 7 },
  { cycle: 'FY2023', heading: 'FIGURE 6:', page: 10, count: 6 },
  { cycle: 'FY2022', heading: 'FIGURE 7:', page: 11, count: 9 },
] as const;

export function parseIdahoEmsaveVehicleAwardLine(
  line: string, cycle: string, documentId: string, page: number,
): StateEmsAward {
  const parts = line.trim().split(/\s{2,}/);
  assert.equal(parts.length, 5, `Unparsed ${cycle} vehicle row: ${line}`);
  const [ordinalText, reportedCounty, recipient, vehicleType, amountText] = parts;
  assert.match(ordinalText, /^\d+$/);
  assert.ok(reportedCounty && recipient && vehicleType, `Incomplete ${cycle} row`);
  assert.match(amountText, /^\$[\d,]+(?:\.\d{2})?$/, `Invalid ${cycle} amount`);
  const amount = Number(amountText.slice(1).replace(/,/g, ''));
  assert.ok(Number.isFinite(amount) && amount > 0, `Invalid ${cycle} amount`);
  const rowId = `vehicles-${cycle}-${ordinalText}`;
  return {
    recordId: documentId + ':' + rowId, documentId, rowId, page,
    state: 'ID', program: 'Idaho EMSAVE', cycle,
    recipient, reportedCounty, awardCode: null, purpose: vehicleType,
    status: 'Awarded', fundingStatus: 'Vehicle grant award',
    reportedAward: amount, stateAward: amount, localMatch: null, projectTotal: null,
    matchText: 'Not separately reported by recipient',
    amountBasis: 'Idaho EMSAVE report lists a vehicle grant award; not a purchase price, invoice, payment or verified delivered vehicle',
    publishedOn: null, awardedOn: null, observedOn: '2026-11-30',
    sourceUrl: idahoEmsaveVehicleReportSource.url,
    excerpt: line.trim().replace(/\s+/g, ' '),
  };
}

/** Parses the five published vehicle-award tables, retaining their report county and page. */
export function parseIdahoEmsaveVehicleAwards(text: string): StateEmsAward[] {
  assert.match(text, /FY\s*2022\s*-\s*2026[\s\S]*EMS AGENCY VEHICLE AND/);
  const rows: StateEmsAward[] = [];
  for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex++) {
    const section = sections[sectionIndex];
    const start = text.indexOf(section.heading);
    assert.notEqual(start, -1, `Missing ${section.cycle} vehicle table`);
    const nextHeading = sections[sectionIndex + 1]?.heading ?? 'TABLE 3:';
    const end = text.indexOf(nextHeading, start + section.heading.length);
    assert.notEqual(end, -1, `Missing end boundary for ${section.cycle} vehicle table`);
    const block = text.slice(start, end);
    let sequence = 0;
    for (const line of block.split('\n')) {
      if (!/^\s*\d+\s{2,}/.test(line)) continue;
      const documentId = 'ID:sha256:' + idahoEmsaveVehicleReportSource.sha256;
      const parsed = parseIdahoEmsaveVehicleAwardLine(line, section.cycle, documentId, section.page);
      assert.equal(Number(parsed.rowId.split('-').at(-1)), ++sequence,
        `Missing or repeated ${section.cycle} row`);
      rows.push(parsed);
    }
    assert.equal(sequence, section.count, `Incomplete ${section.cycle} vehicle table`);
  }
  assert.equal(rows.length, 35);
  assert.equal(new Set(rows.map(row => row.recordId)).size, 35);
  return rows;
}

const fy2025Crosswalk: Record<string, string> = {
  'vehicles-FY2025-1': 'vehicles-6',
  'vehicles-FY2025-2': 'vehicles-5',
  'vehicles-FY2025-3': 'vehicles-1',
  'vehicles-FY2025-4': 'vehicles-4',
  'vehicles-FY2025-5': 'vehicles-3',
  'vehicles-FY2025-6': 'vehicles-2',
};

/** The multi-year report repeats FY2025 rows already held in the detailed schedule. */
export function removeAlreadyImportedIdahoFy2025VehicleAwards(
  reportRows: readonly StateEmsAward[],
  existingRows: readonly StateEmsAward[],
): StateEmsAward[] {
  const repeated = reportRows.filter(row => row.cycle === 'FY2025');
  const existing = existingRows.filter(row =>
    row.state === 'ID' && row.program === 'Idaho EMSAVE' &&
    row.cycle === 'FY2025' && row.rowId.startsWith('vehicles-'));
  assert.equal(repeated.length, 6);
  assert.equal(existing.length, 6);
  for (const reportRow of repeated) {
    const existingRowId = fy2025Crosswalk[reportRow.rowId];
    assert.ok(existingRowId, `Missing reviewed FY2025 source-row crosswalk for ${reportRow.rowId}`);
    const prior = existing.find(row => row.rowId === existingRowId);
    assert.ok(prior, `Missing imported FY2025 vehicle row ${existingRowId}`);
    const recipientAliases: Record<string, string> = {
      'Intermountain Cassia Hospital Paramedics': 'Intermountain Cassia Reg Hosp Paramedics',
    };
    assert.equal(recipientAliases[reportRow.recipient] ?? reportRow.recipient, prior.recipient);
    assert.equal(reportRow.reportedAward, prior.reportedAward, 'FY2025 award amount changed between official reports');
  }
  return reportRows.filter(row => row.cycle !== 'FY2025');
}

async function main() {
  const [pdf, text, existingJson, output] = process.argv.slice(2);
  assert.ok(pdf && text && existingJson && output,
    'Usage: importIdahoEmsaveVehicleAwards.ts <source.pdf> <layout.txt> <existing-awards.json> <output.json>');
  assert.equal(createHash('sha256').update(await readFile(pdf)).digest('hex'),
    idahoEmsaveVehicleReportSource.sha256, 'Source edition changed; review before reusing links');
  const layout = await readFile(text, 'utf8');
  assert.equal(createHash('sha256').update(layout).digest('hex'),
    idahoEmsaveVehicleReportSource.layoutSha256, 'Extracted report text changed; review before reusing links');
  const parsed = parseIdahoEmsaveVehicleAwards(layout);
  const existing = JSON.parse(await readFile(existingJson, 'utf8')) as StateEmsAward[];
  const rows = removeAlreadyImportedIdahoFy2025VehicleAwards(parsed, existing);
  assert.equal(rows.length, 29);
  await writeFile(output, JSON.stringify(rows, null, 2) + '\n');
  console.log(JSON.stringify({ parsedVehicleRows: parsed.length, existingFy2025RowsVerified: 6, newRows: rows.length }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
