import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewProducts, visitDecisions, visitDecisionText } from './visitDecisions';
import type { PublicCheck } from './publicChecks';
import type { VisitPlan } from './providerVisitPlan';

const today = '2026-12-31';
const source = { label: 'Agency report', url: 'https://example.org/annual', date: '2026-05-01' };
const plan: VisitPlan = {
  name: 'Example service',
  route: 'OH/state-ems/XX-000',
  who: 'Operations lead',
  ask: 'Which document confirms the appointment?',
  start: 'Confirm the response team',
  topics: [
    'Medical leadership',
    'Clinical performance',
    'Installed equipment',
    'Competing manufacturers',
    'Purchasing history',
    'Replacement timing',
  ].map((label) => ({ label, ask: 'Question about ' + label, status: 'Ask', records: [] })),
  research: { facts: [], notes: [], readings: [], follow: undefined },
  operational: [],
  contact: undefined,
  context: undefined,
  nextQuestion: undefined,
};
function row(overrides: Partial<PublicCheck> = {}): PublicCheck {
  return {
    id: 'check-1',
    route: plan.route,
    topic: 'Purchasing history',
    status: 'Document supplied',
    detail: 'Review source',
    source: 'Board minutes',
    sourceDate: '2026-11-06',
    recorded: '2026-11-08',
    nextStep: 'Ask for the report',
    nextDate: '2027-02-12',
    fields: {},
    ...overrides,
  };
}
function first(r: PublicCheck) {
  return visitDecisions(plan, [r], today).actions[0];
}

test('exact route, valid dates, supported status and a dated document gate the plan and copy', () => {
  const bad = [
    row({ route: 'OH/state-ems/00-004', nextStep: 'Unrelated content' }),
    row({ nextDate: '2027-02-29' }),
    row({ status: 'Withdrawn' }),
    row({ sourceDate: '2026-11-09' }),
    row({ recorded: '2027-01-01' }),
    row({ source: '' }),
    row({ topic: 'toString' }),
  ];
  assert.equal(visitDecisions(plan, bad, today).actions.length, 0);
  assert.doesNotMatch(visitDecisionText(plan, bad), /Unrelated content/);
  assert.equal(visitDecisions(plan, [row()], 'bad date').actions.length, 0);
});

test('disputes outrank overdue checks and six upcoming UTC days stop before the seventh', () => {
  const rows = ['2027-01-07', '2027-01-06', '2026-12-31', '2026-12-26'].map((nextDate) =>
    row({ id: nextDate, nextDate }),
  );
  rows.push(row({ status: 'Disputed', fields: { model: 'LUCAS', purchaseDate: '2026-03-05' } }));
  const { actions, focus } = visitDecisions(plan, rows, today);
  assert.deepEqual(
    actions.map((a) => a.priority),
    [0, 1, 2, 3, 5],
  );
  assert.equal(actions[0].reported, '');
  assert.equal(focus.products.length, 0);
  assert.match(focus.ask, /disagreement/);
  assert.equal(rows[0].nextDate, '2027-01-07');
});

test('clinical percentages require a complete cohort, age group and valid counts for the reporting period', () => {
  const fields = {
    numerator: '0',
    denominator: '38',
    cohort: 'Survived to discharge',
    age: 'Under 18',
    period: '2024',
  };
  const clinical = (patch: Record<string, string>) =>
    first(row({ topic: 'Clinical performance', fields: { ...fields, ...patch } })).reported;
  assert.match(clinical({}), /Under 18 · 2024 · 0 of 38 \(0.0%\)/);
  assert.match(clinical({ numerator: '2' }), /5.3%/);
  const invalid: Record<string, string>[] = [
    { denominator: '0' },
    { numerator: '39' },
    { age: '' },
    { period: '2029' },
    { period: '2024-12-31 to 2024-02-02' },
    { cohort: '' },
    { period: '' },
    { numerator: '2.4' },
  ];
  for (const f of invalid) assert.equal(clinical(f), '');
});

test('delivery, order and deployment remain separate and model mentions create questions only', () => {
  const a = first(
    row({ fields: { purchaseDate: '2025-01-03', deploymentDate: '2026-12-30', model: 'LIFEPAK 35' } }),
  );
  assert.match(a.reported, /Check transaction dates/);
  assert.doesNotMatch(a.reported, /Delivery|Deployment|in service/);
  assert.equal(a.products[0].label, 'ALS monitor');
  assert.equal(reviewProducts('ZOLL, monitor stand, training supplies').length, 0);
  assert.deepEqual(
    reviewProducts('LIFEPAK 1000 AED • LP15 • LUCAS 3').map((p) => p.label),
    ['ALS monitor', 'BLS AED', 'NXT mechanical CPR'],
  );
  assert.match(a.ask, /actual order/);
});

test('capital prompts distinguish elapsed dates, 90-day boundaries and fiscal windows', () => {
  const capital = (replacementWindow: string, replacementSource = 'Budget p. 9') =>
    first(row({ topic: 'Replacement timing', fields: { replacementWindow, replacementSource } }));
  assert.match(capital('2026-12-30').ask, /Did the planned replacement happen/);
  assert.match(capital('2027-03-31').reported, /Within 90 days/);
  assert.match(capital('2027-04-01').reported, /Later date/);
  assert.match(capital('2026').reported, /This year/);
  assert.match(capital('FY 2027').reported, /Verify window/);
  assert.equal(capital('2027', '').reported, '');
});

test('roster and site holds take precedence over equipment checks and hide product suggestions', () => {
  const services = structuredClone(plan);
  services.research.facts.push({ key: 'fleet.model', source, scope: 'Historical', value: 'X Series' });
  services.topics[1].records.push({ source, text: 'Annual outcome report' });
  const before = structuredClone(services);
  const baseline = visitDecisions(services, [], today);
  assert.equal(baseline.focus.topic, 'Clinical performance');
  assert.equal(baseline.focus.products.length, 1);
  assert.deepEqual(services, before);
  for (const start of ['Resolve the roster match', 'Confirm the service and location']) {
    const action = visitDecisions({ ...services, start }, [row({ fields: { model: 'LUCAS' } })], today);
    assert.ok(action.guard);
    assert.equal(action.focus.products.length, 0);
    assert.equal(action.focus.ask, plan.ask);
  }
});

test('a second field check cannot close a dispute, combine unit assignments or imply receipt', () => {
  const order = row({ id: 'o', fields: { orderId: '100', purchaseDate: '2026-03-05', model: 'X Series' } });
  const receipt = row({
    id: 'r',
    fields: { orderId: '101', receiptId: '70', deliveryDate: '2026-03-07', model: 'X Series' },
  });
  const challenge = row({ id: 'd', status: 'Disputed', recorded: '2026-01-01' });
  const decision = visitDecisions(plan, [order, challenge, receipt], today);
  assert.equal(decision.actions[0].status, 'Disputed');
  assert.match(first(order).ask, /receiving record/);
  assert.doesNotMatch(first(order).reported, /Delivery|Receipt/);
  assert.match(first(receipt).reported, /Receipt reference 70/);
  assert.doesNotMatch(first(receipt).reported, /Purchase|Deployment/);
  assert.match(first(receipt).ask, /serial numbers/);
});

test('medical terms and budget meetings are separate prompts with no automatic current appointments', () => {
  const agreement = first(
    row({
      topic: 'Medical leadership',
      fields: { agreement: 'Contract', effectiveDate: '2024-03-02', termEnd: '2026-03-01' },
    }),
  );
  assert.match(agreement.reported, /Term ended/);
  assert.match(agreement.ask, /renewed/);
  const budget = first(
    row({ topic: 'Replacement timing', fields: { reviewDate: '2027-02-01', replacementSource: 'Agenda 4' } }),
  );
  assert.match(budget.reported, /Budget review/);
  assert.doesNotMatch(budget.reported, /Replacement|Purchase|Deployment/);
  assert.match(budget.ask, /line items/);
});

test('dated service records inform product questions without using grant or unit descriptions', () => {
  const topics = plan.topics.map((t) =>
    t.label !== 'Installed equipment'
      ? t
      : {
          ...t,
          status: 'Dated service record',
          records: [
            { text: 'LIFEPAK 15 · In service reported', source },
            { text: 'Grant purpose · AED', source },
          ],
        },
  );
  const { focus } = visitDecisions({ ...plan, topics }, [], today);
  assert.deepEqual(
    focus.products.map((p) => p.label),
    ['ALS monitor'],
  );
});

test('receipt follow-up outranks an undated service question without overriding identity holds',()=>{
  const copy=structuredClone(plan);
  copy.topics[5].status='Check dates';
  copy.topics[5].records.push({text:'Warranty expires',source});
  copy.topics[1].status='Outcome reported';
  copy.topics[1].records.push({text:'Reported outcome',source});
  assert.equal(visitDecisions(copy,[],today).focus.topic,'Clinical performance');
  copy.topics[4].trails=[{title:'AED Plus',status:'Receipt documented',ask:'Which serial numbers were deployed?',
    steps:[{stage:'Receipt',date:'2022',source,record:'Receiving report'}]}];
  assert.match(visitDecisions(copy,[],today).focus.ask,/AED Plus.*serial numbers/);
  copy.start='Confirm the service and location';
  assert.equal(visitDecisions(copy,[],today).focus.ask,copy.ask);
});
