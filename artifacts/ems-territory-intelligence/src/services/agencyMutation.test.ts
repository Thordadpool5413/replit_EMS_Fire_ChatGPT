import assert from 'node:assert/strict';
import test from 'node:test';
import type { Agency, FieldNote, SyncOutboxItem } from '../types';
import { EMPTY_TM_PROFILE } from './tmProfile';
import { applyAgencyMutation } from './agencyMutation';

const task: FieldNote = {
  id: 'synthetic-task-1',
  date: '2026-12-27T12:00:00.000Z',
  repName: 'Workspace editor',
  meetingType: 'Standalone task',
  notes: 'Review synthetic staffing',
  nextAction: 'Confirm synthetic staffing period',
  dueDate: '2027-01-15',
  followUpStatus: 'open',
  taskOnly: true,
  owner: 'Workspace team',
  priority: 'normal',
};

function item(change: Partial<SyncOutboxItem> = {}): SyncOutboxItem {
  return {
    id: 'mutation-1',
    timestamp: '2026-12-27T12:00:00.000Z',
    agencyId: 'synthetic-provider',
    agencyName: 'Synthetic EMS',
    actionType: 'CREATE_FOLLOW_UP',
    status: 'PENDING',
    payload: { task, base: agency() },
    ...change,
  };
}

function agency(): Agency {
  return {
    id: 'synthetic-provider',
    name: 'Synthetic EMS',
    stateCode: 'FL',
    workspaceProfile: structuredClone(EMPTY_TM_PROFILE),
    _tmProfileEvents: [],
    _revision: 4,
    isCloudPersisted: true,
  } as unknown as Agency;
}

test('private follow-up mutation preserves the profile and creates one task', () => {
  const current = agency();
  const updated = applyAgencyMutation(current, item(), true);
  assert.equal(updated.workspaceProfile?.operator, null);
  assert.deepEqual(updated._tmProfileEvents, []);
  assert.deepEqual(updated.followUpTasks, [{ ...task, history: [{
    id: 'mutation-1',
    at: '2026-12-27T12:00:00.000Z',
    before: {},
    after: {
      nextAction: task.nextAction,
      dueDate: task.dueDate,
      owner: task.owner,
      priority: task.priority,
      followUpStatus: 'open',
    },
  }] }]);
});

test('follow-up retry with the same task ID is idempotent and duplicate open actions are rejected', () => {
  const once = applyAgencyMutation(agency(), item(), true);
  const replay = applyAgencyMutation(once, item({ id: 'mutation-2', payload: { task, base: agency() } }), true);
  assert.equal(replay.followUpTasks?.length, 1);
  assert.throws(
    () => applyAgencyMutation(once, item({
      id: 'mutation-3',
      payload: { task: { ...task, id: 'synthetic-task-2' }, base: agency() },
    }), true),
    /open next action already exists/,
  );
});

test('invalid follow-up dates are rejected', () => {
  assert.throws(
    () => applyAgencyMutation(agency(), item({
      payload: { task: { ...task, dueDate: '2026-02-30' }, base: agency() },
    }), true),
    /task needs an agency and action/,
  );
});
