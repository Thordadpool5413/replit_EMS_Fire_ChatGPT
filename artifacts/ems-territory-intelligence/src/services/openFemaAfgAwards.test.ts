import assert from 'node:assert/strict';
import test from 'node:test';
import type { DirectoryProvider } from './providerCatalog';
import { resolveOpenFemaAfgAwards } from './openFemaAfgAwards';

const provider = (id: string, state: string, name: string, aliases: string[] = []): DirectoryProvider =>
  ({
    ref: { source: 'usfa', state, id },
    name,
    aliases,
  }) as DirectoryProvider;

const row = (overrides: Partial<{
  id: string;
  awardNumber: string;
  vendorState: string;
  vendorName: string;
  awardAmount: number | null;
  fiscalYear: number;
  programName: string;
}> = {}) => ({
  id: 'fema-record-1',
  awardNumber: 'EMW-2024-FG-00001',
  vendorState: 'FL',
  vendorName: 'Cocoa Fire Rescue',
  awardAmount: 125000,
  fiscalYear: 2024,
  programName: 'Assistance to Firefighters Grants',
  ...overrides,
});

const edition = (records: ReturnType<typeof row>[]) => ({
  checked: '2026-12-01',
  firstFiscalYear: 2005,
  lastFiscalYear: 2024,
  records,
});

test('attaches historical AFG records only to one exact normalized same-state provider', () => {
  const agencies = [
    provider('cocoa', 'FL', 'Cocoa Fire Department', ['Cocoa Fire Rescue']),
    provider('other-state', 'GA', 'Cocoa Fire Rescue'),
  ];
  const result = resolveOpenFemaAfgAwards('FL', agencies, edition([row()]));
  const events = Object.values(result.byProvider).flat();
  assert.equal(result.counters.sourceRows, 1);
  assert.equal(result.counters.attachedRows, 1);
  assert.equal(result.dispositions[0].status,'linked');
  assert.equal(result.dispositions[0].providerKeys.length,1);
  assert.equal(result.dispositions[0].evidenceId,events[0].evidenceId);
  assert.equal(result.counters.profileCount, 1);
  assert.equal(events.length, 1);
  assert.equal(events[0].evidenceType, 'fema-afg');
  assert.equal(events[0].recipient, 'Cocoa Fire Rescue');
  assert.equal(events[0].fiscalYear, 2024);
  assert.equal(events[0].amount, 125000);
  assert.equal(events[0].source.url, 'https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/fema-record-1');
  assert.match(events[0].basis, /does not establish a specific item/);
});

test('withholds ambiguous and unmatched awardees and never moves awards across states', () => {
  const agencies = [
    provider('first', 'FL', 'Cocoa Fire Rescue'),
    provider('second', 'FL', 'Cocoa Fire Rescue'),
    provider('elsewhere', 'GA', 'Titusville Fire Department'),
  ];
  const result = resolveOpenFemaAfgAwards('FL', agencies, edition([
    row({ id: 'ambiguous' }),
    row({ id: 'unmatched', vendorName: 'Titusville Fire Department' }),
  ]));
  assert.deepEqual(Object.keys(result.byProvider), []);
  assert.equal(result.counters.sourceRows, 2);
  assert.equal(result.counters.ambiguousRows, 1);
  assert.deepEqual(result.dispositions.map(r=>[r.status,r.providerKeys.length]),[['ambiguous',2],['unmatched',0]]);
  assert.equal(result.counters.unmatchedRows, 1);
  assert.equal(result.counters.attachedRows, 0);
});

test('common township abbreviations match one canonical provider', () => {
  const result = resolveOpenFemaAfgAwards('OH', [
    provider('OH-1', 'OH', 'Austintown Township Fire Department'),
  ], edition([
    row({ id: 'township-abbrev', vendorName: 'AUSTINTOWN TWP FIRE DEPT', vendorState: 'OH' }),
  ]));

  assert.equal(result.counters.attachedRows, 1);
  assert.equal(result.counters.ambiguousRows, 0);
});

test('township abbreviation collisions stay ambiguous', () => {
  const result = resolveOpenFemaAfgAwards('OH', [
    provider('OH-1', 'OH', 'Austintown Township Fire Department'),
    provider('OH-2', 'OH', 'Austintown Township Fire Dept'),
  ], edition([
    row({ id: 'township-collision', vendorName: 'AUSTINTOWN TWP FIRE DEPARTMENT', vendorState: 'OH' }),
  ]));

  assert.equal(result.counters.attachedRows, 0);
  assert.equal(result.counters.ambiguousRows, 1);
});

test('does not attach a different FEMA program through a matching name', () => {
  const result = resolveOpenFemaAfgAwards(
    'FL',
    [provider('cocoa', 'FL', 'Cocoa Fire Rescue')],
    edition([row({ programName: 'Other Preparedness Grant' })]),
  );
  assert.deepEqual(Object.keys(result.byProvider), []);
  assert.equal(result.counters.unmatchedRows, 1);
});

test('detects duplicate source identifiers instead of duplicating provider evidence', () => {
  assert.throws(
    () => resolveOpenFemaAfgAwards(
      'FL',
      [provider('cocoa', 'FL', 'Cocoa Fire Rescue')],
      edition([row(), row()]),
    ),
    /Duplicate OpenFEMA AFG source record/,
  );
});
