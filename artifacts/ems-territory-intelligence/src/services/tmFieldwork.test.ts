import assert from 'node:assert/strict';
import test from 'node:test';
import type { Agency } from '../types';
import { EMPTY_TM_PROFILE, stableTmSnapshot, type TmProfileEvent } from './tmProfile';
import {
  buildTmCoverage,
  buildTmWorklist,
  isTmFieldVerified, savedReferences,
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
  assert.equal(isTmFieldVerified(value, 'staffing'), false);
  const coverage = buildTmCoverage([value,value], 'all', TM_DIRECTORY_SNAPSHOT, '2026-01-12');
  const row = coverage.rows.find((item) => item.field === 'staffing');
  assert.equal(row?.numerator, 0);
  assert.equal(row?.denominator, 2);
  assert.equal(coverage.overall.verifiedDenominator, 20);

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

test('one model cannot clear missing lifecycle fields or other clinical cohorts',()=>{
  const p={...EMPTY_TM_PROFILE,
    equipment:[{id:'1',model:'Sample',quantity:null,ownership:'unknown' as const,deployment:'unknown' as const,replacementDateStatus:'unknown' as const,source}],
    outcomes:[{id:'2',measure:'ROSC',cohort:'Adults',periodStart:'2024-01-01',periodEnd:'2024-12-31',numerator:0,denominator:7,source}]};
  const a=agency({workspaceProfile:p,_tmProfileEvents:[eventFor(p,'equipment','confirm'),eventFor(p,'outcomes','confirm')]});
  const result=buildTmCoverage([a,a],'FL',TM_DIRECTORY_SNAPSHOT,'2026-02-01');
  assert.equal(result.overall.verifiedNumerator,2);
  assert.equal(result.overall.verifiedDenominator,20);
  assert.equal(result.overall.supportedNumerator,2);
  assert.match(buildTmWorklist([a],'FL','equipment','2026-02-01')[0].question,/Ownership/);
  assert.match(buildTmWorklist([a],'FL','outcomes','2026-02-01')[0].question,/Pediatric/);
  assert.equal(buildTmCoverage([a],'OH',TM_DIRECTORY_SNAPSHOT).overall.verifiedDenominator,0);
});
test('ended appointments and expired agreements remain visible as gaps',()=>{
 const old={name:'Sample',effectiveFrom:'2019-01-01',effectiveTo:'2020-12-31',source};
 const p={...EMPTY_TM_PROFILE,agreements:[{...old,id:'a',status:'expired' as const}],
   leaders:[{...old,id:'b',role:'medical-director' as const,businessPhone:'555'}],
   operator:{...old,status:'inactive' as const}};
 const a=agency({workspaceProfile:p,_tmProfileEvents:[eventFor(p,'leaders','confirm'),eventFor(p,'agreements','confirm'),eventFor(p,'operator','confirm')]});
 assert.equal(buildTmCoverage([a],'all',TM_DIRECTORY_SNAPSHOT,'2026-02-01').overall.verifiedNumerator,0);
});
test('an edited snapshot or dispute removes confirmed credit',()=>{
 const p={...EMPTY_TM_PROFILE,operator:{name:'Sample',effectiveFrom:'2025-01-01',status:'active' as const,source}};
 const event=eventFor(p,'operator','confirm');
 const count=(e:TmProfileEvent)=>buildTmCoverage([agency({workspaceProfile:p,_tmProfileEvents:[e]})],'all',TM_DIRECTORY_SNAPSHOT,'2026-02-01').overall.verifiedNumerator;
 assert.equal(count(event),1);
 assert.equal(count({...event,valueSnapshot:'stale'}),0);
 assert.equal(count({...event,action:'flag'}),0);
});
test('source references remain distinct from confirmed values',()=>{
 const ref={sourceName:'Sample',sourceRecordId:'1',reportingPeriod:'2024'};
 const a=agency({factEvidence:{aedFleet:ref,cmsClaims:ref},sourceFacts:[{fieldKey:'aedFleet',...ref}]});
 assert.equal(savedReferences(a).length,2);
 assert.equal(savedReferences(a).find(r=>r.key==='aedFleet')?.category,'equipment');
 assert.equal(buildTmCoverage([a],'all',TM_DIRECTORY_SNAPSHOT).overall.verifiedNumerator,0);
});
