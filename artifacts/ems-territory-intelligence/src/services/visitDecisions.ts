import type { VisitPlan } from './providerVisitPlan';
import type { PublicCheck } from './publicChecks';
import { checkStatuses, clinicalTopic, deviceTopics, identityTopic, replacementTopic } from './visitCheck';

// Conversation prompts only. Neither a model mention nor a pending check qualifies an opportunity.
const plays = {
  [identityTopic]: [
    'Agency administrator',
    'Which service credential covers this site and the crews who respond from it?',
    'Ask operations and administration to reconcile the agency code and staffed bases.',
    'Which record would rule out the other operator?',
  ],
  'Medical leadership': [
    'Clinical coordinator',
    'Who signs the protocols for this base and who reviews cases with the crews?',
    'Have leadership confirm the current agreement, its dates and the scope of each role.',
    'Which decision stays with the physician and which belongs to operations?',
  ],
  [clinicalTopic]: [
    'Quality lead',
    'How do you define an eligible case? Can we compare the last complete period with pediatric cases separate?',
    'Ask the quality lead and medical director to review one measure, exclusions and underlying counts.',
    'Could another change in the cohort explain the result?',
  ],
  'Installed equipment': [
    'Fleet or equipment lead',
    'Which units carry this device today, who holds title and who maintains it?',
    'Compare the asset register with unit assignments and ask a crew lead to validate the workflow.',
    'What separates an active unit from a reserve or loaner?',
  ],
  'Competing manufacturers': [
    'Crew supervisor',
    'What do crews want to keep about the current setup? Where do they lose time?',
    'Ask a crew lead and technical evaluator to agree on one comparison criterion before a trial.',
    'Can you explain why the crew might stay with its current equipment?',
  ],
  'Purchasing history': [
    'Purchasing lead',
    'Which signed order, receiving log and unit assignments can we match by model and serial number?',
    'Trace the order with purchasing and ask operations to identify the receiving site and deployment log.',
    'What proves delivery, and what proves the equipment entered service?',
  ],
  [replacementTopic]: [
    'Capital budget lead',
    'Which devices have an approved replacement line and when are the specifications finalized?',
    'Ask finance and operations to identify the funded units and agree on a review date.',
    'Which document distinguishes approval from a planning estimate?',
  ],
} as const;
type Topic = keyof typeof plays;

const products = [
  {
    label: 'ALS monitor',
    pattern:
      /\b(?:monitor\s*[/–-]\s*defibrillators?|cardiac monitors?|(?:LIFEPAK|LP)[ -]?(?:15|35)|X Series|Zenix)\b/i,
    ask: 'How does a 12-lead get from the crew to the receiving team? Where does that handoff slow down?',
  },
  {
    label: 'BLS AED',
    pattern: /\b(?:AEDs?|automated external defibrillators?|LIFEPAK[ -]?(?:1000|CR2))\b/i,
    ask: 'Who checks readiness at each site and retrieves the event data after use?',
  },
  {
    label: 'NXT mechanical CPR',
    pattern: /\b(?:LUCAS|AutoPulse|mechanical (?:CPR|chest compressions?|compressions?))\b/i,
    ask: 'How do crews divide responsibilities during movement and transport? What would you want to observe in a drill?',
  },
];
export function reviewProducts(model: string) {
  return products.filter((p) => p.pattern.test(model)).map(({ label, ask }) => ({ label, ask }));
}
const day = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !s.startsWith('0000') &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
const gapDays = (target: string, today: string) => (Date.parse(target) - Date.parse(today)) / 86400000;

function timing(row: PublicCheck, today: string) {
  const { replacementWindow: w, replacementSource } = row.fields;
  if (
    row.topic !== replacementTopic ||
    row.status !== 'Document supplied' ||
    !replacementSource?.trim() ||
    !w
  )
    return;
  // Only exact calendar dates and calendar years can be compared. Fiscal windows stay as text.
  if (day(w)) {
    const days = gapDays(w, today);
    return days < 0 ? 'Past date' : days <= 90 ? 'Within 90 days' : 'Later date';
  }
  if (/^20\d\d$/.test(w)) {
    const year = today.slice(0, 4);
    return w < year ? 'Past year' : w === year ? 'This year' : 'Later year';
  }
  return 'Verify window';
}

function clinicalCounts(row: PublicCheck) {
  if (row.topic !== clinicalTopic || row.status !== 'Document supplied') return;
  const { numerator: n, denominator: d, age, cohort, period } = row.fields;
  if (
    !age?.trim() ||
    !cohort?.trim() ||
    !period?.trim() ||
    ![n, d].every((x) => /^\d+$/.test(x) && Number.isSafeInteger(Number(x))) ||
    Number(d) < 1 ||
    Number(n) > Number(d)
  )
    return;
  const years: string[] = period.match(/\b(?:19|20)\d{2}\b/g) ?? [];
  const dates: string[] = period.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  if (
    years.some((year) => year > row.sourceDate.slice(0, 4)) ||
    dates.some((date) => !day(date) || date > row.sourceDate)
  )
    return;
  if (dates.length === 2 && dates[0] > dates[1]) return;
  return [
    cohort,
    age,
    period,
    n + ' of ' + d + ' (' + ((Number(n) / Number(d)) * 100).toFixed(1) + '%)',
  ].join(' · ');
}

function reviewCheck(row: PublicCheck, today: string) {
  const disputed = row.status === 'Disputed';
  const days = gapDays(row.nextDate, today);
  const window = timing(row, today);
  const past = window === 'Past date' || window === 'Past year';
  const soon = window === 'Within 90 days' || window === 'This year';
  const due = days < 0 ? 'Overdue' : days === 0 ? 'Due today' : days <= 6 ? 'Next six days' : 'Follow up';
  const f = row.fields;
  const documented = row.status === 'Document supplied';
  const device = deviceTopics.includes(row.topic);
  const agreement =
    documented &&
    row.topic === 'Medical leadership' &&
    f.agreement &&
    day(f.effectiveDate) &&
    f.effectiveDate <= row.sourceDate &&
    (!f.termEnd || (day(f.termEnd) && f.termEnd >= f.effectiveDate));
  const expired = agreement && f.termEnd && f.termEnd < today;
  const budgetReview =
    documented && row.topic === replacementTopic && f.replacementSource?.trim() && day(f.reviewDate);
  const approaching = budgetReview && gapDays(f.reviewDate, today) >= 0 && gapDays(f.reviewDate, today) <= 90;
  const priority = disputed
    ? 0
    : days < 0
      ? 1
      : days === 0
        ? 2
        : days <= 6
          ? 3
          : past || soon || expired || approaching
            ? 4
            : 5;
  const [who, question, next, coach] = plays[row.topic as Topic];
  const products = device && !disputed ? reviewProducts(f.model ?? '') : [];
  // Every event comes from this single check. Never join separate orders by name or model.
  const stages =
    device && documented
      ? [
          ['Purchase', f.purchaseDate],
          ['Delivery', f.deliveryDate],
          ['Deployment', f.deploymentDate],
        ].filter(([, date]) => !!date)
      : [];
  const chronological = stages.every(
    ([, date], i) => day(date) && date <= row.sourceDate && (!i || date >= stages[i - 1][1]),
  );
  const questionForRecord = () => {
    if (disputed)
      return 'Which dated record resolves the disagreement, and whose responsibility is it to confirm the scope?';
    if (expired)
      return 'Has the agreement been renewed? Which bases and dates does the signed renewal cover?';
    if (!chronological) return 'Which records establish the actual order, delivery and deployment dates?';
    if (past) return 'Did the planned replacement happen? Which assets are still in service?';
    if (approaching) return 'Who can confirm the budget review date and which line items will be discussed?';
    if (soon) return 'Does the cited plan still apply? When will the budget owner review specifications?';
    if (device && documented && f.purchaseDate && !f.deliveryDate)
      return 'Can we match the signed order with the receiving record and verify the actual delivery date?';
    if (device && documented && f.deliveryDate && !f.deploymentDate)
      return 'Which serial numbers were put into service? Can we compare the delivery record with the unit log?';
    return question;
  };
  const reported = [
    clinicalCounts(row),
    agreement &&
      [
        f.agreement,
        'From ' + f.effectiveDate,
        f.termEnd && (expired ? 'Term ended ' : 'Listed end ') + f.termEnd,
      ]
        .filter(Boolean)
        .join(' · '),
    budgetReview && 'Budget review ' + f.reviewDate + ' · ' + f.replacementSource,
    ...(chronological
      ? stages.map(([label, date]) => label + ' ' + date)
      : ['Check transaction dates against the document']),
    device && documented && f.orderId && 'Order reference ' + f.orderId,
    device && documented && f.receiptId && 'Receipt reference ' + f.receiptId,
    device && documented && f.owner && 'Reported owner ' + f.owner,
    device && documented && f.custodian && 'Custodian ' + f.custodian,
    device && documented && f.unit && 'Unit or site ' + f.unit,
    window && [window, row.fields.replacementWindow, row.fields.replacementSource].join(' · '),
    device && documented && [f.manufacturer, f.model].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    priority,
    due,
    topic: row.topic,
    date: row.nextDate,
    status: row.status,
    who,
    source: [row.source, row.sourceDate].filter(Boolean).join(' · '),
    nextStep: row.nextStep,
    reported,
    products,
    ask: questionForRecord(),
    next: disputed
      ? 'Withhold the disputed claim and agree on a reviewer and resolution date.'
      : past
        ? 'Compare the receiving log with current assignments before planning an evaluation.'
        : next,
    coach: disputed ? 'What would change your conclusion?' : coach,
  };
}

export function visitDecisions(
  plan: VisitPlan,
  checks: readonly PublicCheck[],
  today = new Date().toISOString().slice(0, 10),
) {
  const actions = checks
    .filter(
      (r) =>
        day(today) &&
        r.route === plan.route &&
        Object.hasOwn(plays, r.topic) &&
        checkStatuses.includes(r.status) &&
        r.id &&
        r.fields &&
        r.nextStep?.trim() &&
        day(r.recorded) &&
        r.recorded <= today &&
        day(r.nextDate) &&
        (r.status !== 'Document supplied' ||
          (r.source?.trim() && day(r.sourceDate) && r.sourceDate <= r.recorded)),
    )
    .map((r) => reviewCheck(r, today))
    .sort(
      (a, b) => a.priority - b.priority || a.date.localeCompare(b.date) || a.topic.localeCompare(b.topic),
    );

  const hold = plan.start === 'Confirm the service and location' || plan.research.follow?.compare;
  const roster = plan.start === 'Resolve the roster match' || plan.topics[0]?.status === 'Resolve identity';
  const hasOutcome =
    plan.research.facts.some((f) => f.key === 'outcome.measure') ||
    plan.topics[1]?.status === 'Outcome reported';
  const buying = plan.topics.find(t=>t.label==='Purchasing history');
  const missingStep = buying?.trails?.find(t=>t.status==='Check event dates'||t.status==='Conflicting project records')
    ?? buying?.trails?.find(t=>t.status==='Receipt documented')
    ?? buying?.trails?.find(t=>t.status==='Order documented');
  const serviceOnly=plan.topics[5]?.status==='Check dates';
  const order=hasOutcome?[1,4,2,3,0]:[4,2,3,1,0];
  const priorityOrder=serviceOnly?[...order,5]:[5,...order];
  const preferred = hold
    ? identityTopic
    : roster
      ? 'Medical leadership'
      : missingStep ? 'Purchasing history' : priorityOrder
          .map((i) => plan.topics[i])
          .find((t) => t?.records.length && t.status !== 'Unit list only')?.label;
  const topic = preferred && Object.hasOwn(plays, preferred) ? (preferred as Topic) : identityTopic;
  const [who, question, next, coach] = plays[topic];
  const evidence = plan.topics.find((t) => t.label === topic);
  const follow = topic==='Purchasing history' ? missingStep : undefined;
  const source = follow?.steps[0]?.source ?? evidence?.records[0]?.source ?? plan.context?.source;
  const inventory = plan.topics.find(
    (t) => t.label === 'Installed equipment' && t.status === 'Dated service record',
  );
  const productText = [
    ...(inventory?.records.filter((r) => r.text.includes('In service reported')).map((r) => r.text) ?? []),
    ...plan.research.facts
      .filter((f) => ['fleet.model', 'fleet.equipment'].includes(f.key))
      .map((f) => f.value),
  ].join(' · ');
  const baseline = {
    topic,
    who,
    next,
    coach,
    ask: hold || roster ? plan.ask : follow ? follow.title+' · '+follow.ask : (evidence?.ask ?? question),
    source: source ? [source.label, source.date].join(' · ') : '',
    products: hold || roster ? [] : reviewProducts(productText),
  };
  const focus = actions[0]?.priority === 0 || (!hold && !roster && actions.length) ? actions[0] : baseline;
  return {
    focus,
    actions,
    guard: hold
      ? 'Confirm the service identity before attributing evidence.'
      : roster
        ? 'Verify the signed appointment before naming a medical director.'
        : '',
  };
}

export function visitDecisionText(plan: VisitPlan, checks: readonly PublicCheck[]) {
  const { focus, actions, guard } = visitDecisions(plan, checks);
  return [
    'Prepare the conversation · ' + focus.topic,
    guard,
    'Ask for ' + focus.who,
    'Discovery · ' + focus.ask,
    'TPS · ' + focus.next,
    'Coaching · ' + focus.coach,
    ...focus.products.map((p) => p.label + ' · ' + p.ask),
    actions.length ? 'Field checks · Pending independent review' : '',
    ...actions.map((a) =>
      [a.status, a.topic, a.due, a.date, a.source, a.reported, a.nextStep].filter(Boolean).join(' · '),
    ),
  ]
    .filter(Boolean)
    .join('\n');
}
