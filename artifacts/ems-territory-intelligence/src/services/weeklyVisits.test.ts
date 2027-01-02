import assert from 'node:assert/strict';
import test from 'node:test';
import { actionsCsv, actionHref, fieldTasks, requestedTopic, tasksFor, weeklyActions } from './weeklyVisits';
import { checkProblem } from '../../../../shared/publicVisit.mjs';
import type { PublishedCheck } from './publicChecks';
const today = '2026-12-31';
test('one question per route and task including all three multi-question providers', () => {
  assert.equal(fieldTasks.length, 1061);
  assert.equal(new Set(fieldTasks.map((r) => r.route)).size, 1058);
  assert.equal(new Set(fieldTasks.map((r) => r.route + r.task)).size, 1061);
  assert.equal(new Set(fieldTasks.map((r) => r.route.slice(0, 2))).size, 49);
  assert.deepEqual(
    [4, 5, 6].map((p) => fieldTasks.filter((t) => t.urgency === p).length),
    [17, 81, 963],
  );
  const multiple = new Set<string>();
  for (const r of fieldTasks) {
    const link = actionHref(r);
    assert.ok(link, r.route);
    assert.equal(requestedTopic(r.route, r.name, link), r.topic);
    assert.equal(requestedTopic(r.route, r.name + '2', link), undefined);
    if (tasksFor(r.route, r.name).length > 1) multiple.add(r.route);
    assert.equal(r.date, '');
  }
  assert.equal(multiple.size, 3);
});
function check(day: string, status = 'Needs verification'): PublishedCheck {
  return {
    route: 'OH/state-ems/21-111',
    name: '=Formula',
    topic: 'Clinical performance',
    status,
    id: 'sample' + day,
    fields: {},
    recorded: today,
    source: '',
    sourceDate: '',
    nextStep: '@check',
    nextDate: day,
    detail: 'Verify cohort',
    cursor: '1',
  };
}
test('public disputes, overdue items and the current seven-day window precede undated work', () => {
  const actions = weeklyActions(
    [
      check('2027-01-07'),
      check('2027-01-06'),
      check(today),
      check('2026-12-29'),
      check('2027-01-30', 'Disputed'),
    ],
    today,
  );
  assert.deepEqual(
    actions.slice(0, 5).map((r) => r.group),
    ['Disputed', 'Overdue', 'Today', 'Next six days', 'Research'],
  );
  assert.equal(actions.at(-1)?.group, 'Later');
  assert.equal(actions[4].reason, 'Roster conflict');
  assert.equal(actions.length, 1066);
  const csv = actionsCsv(actions.slice(0, 1));
  assert.ok(csv.includes("'=Formula") && csv.includes("'@check") && csv.includes('Unverified'));
});
test('replacement timing must follow purchase and commissioning and be supported by a plan', () => {
  const base = {
    topic: 'Replacement timing',
    detail: 'One unit',
    status: 'Document supplied',
    source: 'Asset and budget report',
    sourceDate: '2026-12-10',
    nextStep: 'Check dates',
    nextDate: '2027-01-03',
    purchaseDate: '2025-02-01',
    deploymentDate: '2026-06-01',
    replacementSource: 'Plan page 7',
  };
  for (const w of ['2026', '2027-02-01', 'FY 2028'])
    assert.equal(checkProblem({ ...base, replacementWindow: w }, today), '');
  for (const w of ['2025', '2026-05-30', '2027-02-29'])
    assert.ok(checkProblem({ ...base, replacementWindow: w }, today));
  assert.ok(checkProblem({ ...base, sourceDate: '2026-05-30' }, today));
});
