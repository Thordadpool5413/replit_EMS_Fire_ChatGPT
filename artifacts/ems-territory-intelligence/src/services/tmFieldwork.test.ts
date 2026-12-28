import assert from 'node:assert/strict';
import test from 'node:test';
import type { Agency } from '../types';
import { EMPTY_TM_PROFILE, stableTmSnapshot, type TmProfileEvent } from './tmProfile';
import {
  buildTmCoverage,
  buildTmWorklist,
  isTmFieldVerified,
  TM_DIRECTORY_SNAPSHOT,
} from './tmFieldwork';

function agency(overrides: Record<string, unknown> = {}): Agency {
  return {
    id: 'synthetic-provider',
    name: 'Synthetic EMS',
    stateCode: 'FL',
    county: 'Sample County',
    city: 'Sample City',
    workspaceProfile: { ...EMPTY_TM_PROFILE },
    ...overrides,
  } as unknown as Agency;
}

function eventFor(profile: Agency['workspaceProfile'], field: TmProfileEvent['field'], action: TmProfileEvent['action'], revision = 1): TmProfileEvent {
  const value = profile?.[field];
  return {
    id: `event-${field}-${revision}`,
    field,
    action,
    note: 'Synthetic retained source review',
    sourceSnapshot: '{"sourceName":"Synthetic report"}',
    valueSnapshot: stableTmSnapshot(value),
    verifierId: 'synthetic-editor',
    verifiedAt: `2026-01-0${Math.min(revision, 9)}T12:00:00.000Z`,
    revision,
  };
}

const source = { sourceName: 'Synthetic report', sourceDate: '2026-01-10', sourceRecordId: 'synthetic-aggregate-row' };

test('worklist prioritizes overdue follow-ups and keeps providers without map points', () => {
  const value = agency({
    followUpTasks: [{ id: 'follow-up-1', nextAction: 'Confirm current staffing', dueDate: '2026-01-01', followUpStatus: 'open' }],
    factEvidence: { frontlineApparatusStations: { sourceName: 'Synthetic retained station report', sourceRecordId: 'row-1' } },
    latitude: undefined,
    longitude: undefined,
  });
  const items = buildTmWorklist([value], 'all', 'all', '2026-01-10');
  assert.equal(items[0]?.kind, 'due-follow-up');
  assert.equal(items[0]?.hasMapPoint, false);
  assert.ok(items.some((item) => item.kind === 'phase12-lead' && item.gapType === 'staffing'));
});

test('flagged evidence is a conflict, not verified coverage', () => {
  const profile = {
    ...EMPTY_TM_PROFILE,
    staffing: [{ id: 'staff-1', category: 'EMS personnel' as const, count: 4, periodStart: '2025-01-01', periodEnd: '2025-12-31', source }],
  };
  const value = agency({
    workspaceProfile: profile,
    _tmProfileEvents: [eventFor(profile, 'staffing', 'flag')],
  });
  assert.equal(isTmFieldVerified(value, 'staffing'), false);
  assert.ok(buildTmWorklist([value]).some((item) => item.kind === 'evidence-conflict'));
});

test('verification requires a matching snapshot and counts each agency-field once', () => {
  const profile = {
    ...EMPTY_TM_PROFILE,
    staffing: [{ id: 'staff-1', category: 'EMS personnel' as const, count: 4, periodStart: '2025-01-01', periodEnd: '2025-12-31', source }],
  };
  const value = agency({
    workspaceProfile: profile,
    _tmProfileEvents: [
      eventFor(profile, 'staffing', 'confirm', 1),
      eventFor(profile, 'staffing', 'confirm', 2),
    ],
  });
  assert.equal(isTmFieldVerified(value, 'staffing'), true);
  const coverage = buildTmCoverage([value], 'all', TM_DIRECTORY_SNAPSHOT);
  const row = coverage.rows.find((item) => item.field === 'staffing');
  assert.equal(row?.numerator, 1);
  assert.equal(row?.denominator, 1);
  assert.equal(coverage.overall.verifiedDenominator, 7);

  const stale = agency({
    workspaceProfile: profile,
    _tmProfileEvents: [{ ...eventFor(profile, 'staffing', 'confirm'), valueSnapshot: '{"different":true}' }],
  });
  assert.equal(isTmFieldVerified(stale, 'staffing'), false);
});

test('coverage separates private saved facts from the dated public route snapshot', () => {
  const value = agency({
    factEvidence: { clinicalOutcomes: { sourceName: 'Synthetic retained report', sourceRecordId: 'aggregate-row' } },
  });
  const result = buildTmCoverage([value], 'all', TM_DIRECTORY_SNAPSHOT);
  assert.equal(result.overall.factualProfiles, 1);
  assert.equal(result.overall.factualDenominator, 1);
  assert.equal(result.overall.directoryProfiles, 45581);
  assert.equal(result.overall.directorySnapshotDate, '2026-12-02');
});
