import { rosterReview } from './retainedTrace';
import definitions from './accountResearch/fieldTasks.json';
import { accountNotes, researchDirectory, reviewLinks } from './accountResearch';
import { reviewProducts } from './visitDecisions';
import { publicRoute, publicTopics } from '../../../../shared/publicVisit.mjs';
import { utcDay, type PublishedCheck } from './publicChecks';
import { parseProviderProfileRef, providerProfileHref } from '../navigation/providerProfileUrl';

const topics: Record<string, [string, string]> = {
  medical: ['Medical direction', 'Medical leadership'],
  fleet: ['Equipment assignment', 'Installed equipment'],
  purchasing: ['Purchase authority', 'Purchasing history'],
  grant: ['Grant beneficiary', 'Purchasing history'],
  operations: ['Operating sites', 'Service identity'],
  operator: ['Station operator', 'Service identity'],
  organization: ['Organization match', 'Service identity'],
  outcome: ['Outcome cohort', 'Clinical performance'],
};
export type VisitAction = {
  route: string;
  name: string;
  task: string;
  topic: string;
  label: string;
  question: string;
  urgency: number;
  group: string;
  reason: string;
  date: string;
  products: string;
  search: string;
};
const names = new Map([...reviewLinks, ...researchDirectory].map((x) => [x.route, x.name]));
function withContext(item: Omit<VisitAction, 'search' | 'products'>, model = ''): VisitAction {
  const notes = accountNotes(item.route, item.name);
  const products = reviewProducts(
    [model, ...notes.filter((n) => n.label === 'CRM history').map((n) => n.detail)].join(' '),
  )
    .map((p) => p.label)
    .join(', ');
  return {
    ...item,
    products,
    search: [
      item.name,
      item.route,
      item.label,
      item.question,
      item.topic,
      item.reason,
      products,
      ...notes.flatMap((n) => [n.account, n.ref, n.detail]),
    ]
      .join(' ')
      .toLowerCase(),
  };
}
export const fieldTasks = definitions.tasks.map(([key, kind, priority, index]) => {
  const route = String(key),
    name = names.get(route),
    pair = topics[String(kind)],
    question = (kind === 'medical' ? rosterReview(route)?.question : undefined) ?? definitions.prompts[Number(index)];
  if (!publicRoute(route) || !name || !pair || !question || ![1, 2, 3].includes(Number(priority)))
    throw Error('Invalid review task ' + route);
  const [label, topic] = pair;
  return withContext({
    name,
    route,
    label,
    topic,
    question,
    task: 'phase20-' + kind,
    date: '',
    group: 'Research',
    urgency: 3 + Number(priority),
    reason: ['', 'Roster conflict', 'Verify evidence', 'Confirm identity'][Number(priority)],
  });
});
const byRoute = new Map<string, VisitAction[]>();
for (const row of fieldTasks) byRoute.set(row.route, [...(byRoute.get(row.route) ?? []), row]);
export function tasksFor(route: string, name: string) {
  return (byRoute.get(route) ?? []).filter((r) => r.name === name);
}
export function actionHref(row: VisitAction) {
  const ref = parseProviderProfileRef(row.route);
  if (!ref || [ref.state, ref.source, ref.id].join('/') !== row.route) return;
  return providerProfileHref(ref) + '&' + new URLSearchParams({ visitTask: row.task, visitTopic: row.topic });
}
export function requestedTopic(route: string, name: string, query: string) {
  const qs = new URLSearchParams(query);
  if (qs.get('profile') !== route) return;
  const task = qs.get('visitTask'),
    topic = qs.get('visitTopic');
  if (task?.startsWith('phase20-')) return tasksFor(route, name).find((t) => t.task === task)?.topic;
  if (task?.startsWith('report-') && topic && publicTopics.includes(topic)) return topic;
  return undefined;
}
export function weeklyActions(checks: PublishedCheck[], today = utcDay()) {
  const reported = checks.map((c) => {
    const days = (Date.parse(c.nextDate) - Date.parse(today)) / 86400000;
    const urgency = c.status === 'Disputed' ? 0 : days < 0 ? 1 : days === 0 ? 2 : days <= 6 ? 3 : 7;
    const group =
      urgency === 0
        ? 'Disputed'
        : urgency === 1
          ? 'Overdue'
          : urgency === 2
            ? 'Today'
            : urgency === 3
              ? 'Next six days'
              : 'Later';
    return withContext(
      {
        route: c.route,
        name: c.name,
        task: 'report-' + c.id,
        topic: c.topic,
        label: c.topic,
        question: c.nextStep,
        urgency,
        group,
        reason: group + ' · ' + c.status,
        date: c.nextDate,
      },
      c.fields.model,
    );
  });
  return [...fieldTasks, ...reported].sort(
    (a, b) =>
      a.urgency - b.urgency ||
      a.date.localeCompare(b.date) ||
      a.name.localeCompare(b.name) ||
      a.route.localeCompare(b.route) ||
      a.task.localeCompare(b.task),
  );
}
export function actionsCsv(rows: VisitAction[]) {
  const cell = (s: string) => {
    const value = s.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').trim();
    return '"' + (/^[=+@-]/.test(value.normalize('NFKC')) ? "'" : '') + value.replaceAll('"', '""') + '"';
  };
  return [
    [
      'Provider',
      'Route',
      'Task',
      'Topic',
      'Subject',
      'Reason',
      'Due (UTC)',
      'Question or next step',
      'Product leads for review',
      'Review status',
    ],
    ...rows.map((r) => [
      r.name,
      r.route,
      r.task,
      r.topic,
      r.label,
      r.reason,
      r.date,
      r.question,
      r.products,
      'Unverified',
    ]),
  ]
    .map((r) => r.map(cell).join(','))
    .join('\r\n');
}
