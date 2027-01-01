import { checkProblem } from '../../../../shared/publicVisit.mjs';
import type { VisitPlan } from './providerVisitPlan';

export const checkStatuses = ['Needs verification', 'Disputed', 'Document supplied'];
export const identityTopic = 'Service identity';
export const clinicalTopic = 'Clinical performance';
export const replacementTopic = 'Replacement timing';
export const deviceTopics = [
  'Installed equipment',
  'Competing manufacturers',
  'Purchasing history',
  replacementTopic,
];

export const checkLabels = {
  topic: 'Topic',
  status: 'Status',
  source: 'Public source or document',
  sourceDate: 'Source date',
  detail: 'Scope and evidence',
  cohort: 'Cohort and measure',
  period: 'Reporting period',
  age: 'Age group',
  numerator: 'Numerator',
  denominator: 'Denominator',
  manufacturer: 'Manufacturer',
  model: 'Device model',
  custodian: 'Custodian organization or team',
  purchaseDate: 'Purchase date',
  deliveryDate: 'Delivery date',
  deploymentDate: 'Deployment date',
  replacementWindow: 'Replacement date or fiscal window',
  replacementSource: 'Replacement plan or budget reference',
  reviewDate: 'Budget review date',
  owner: 'Owner organization',
  unit: 'Assigned unit or base',
  orderId: 'Order reference',
  receiptId: 'Receipt reference',
  agreement: 'Agreement reference',
  effectiveDate: 'Agreement effective date',
  termEnd: 'Agreement end date',
  nextStep: 'Next step',
  nextDate: 'Follow-up date',
};
type Key = keyof typeof checkLabels;
const aggregate: Key[] = ['cohort', 'period', 'age', 'numerator', 'denominator'];
const equipment: Key[] = [
  'manufacturer',
  'model',
  'custodian',
  'owner',
  'unit',
  'orderId',
  'receiptId',
  'purchaseDate',
  'deliveryDate',
  'deploymentDate',
];
const replacement: Key[] = ['replacementWindow', 'replacementSource', 'reviewDate'];

export function checkDay(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

function validDate(value: string) {
  const parsed = new Date(value + 'T00:00:00Z');
  return (
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    !value.startsWith('0000') &&
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

// Keep one physical line per field, including pasted text, before escaping spreadsheet formulas.
const clean = (s: string) => s.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').trim();
const cell = (s: string) =>
  '"' + (/^[=+@-]/.test(s.normalize('NFKC')) ? "'" : '') + s.replaceAll('"', '""') + '"';
const contact =
  /\S+@\S+\.\S+|(?:^|\D)(?:\+?1[.\s-]?)?\(?[2-9]\d{2}\)?[.\s-]?[2-9]\d{2}[.\s-]?\d{4}(?!\d)|\b(?:MRN|DOB|SSN)\b/i;

export function prepareVisitCheck(
  plan: Pick<VisitPlan, 'route' | 'name' | 'topics'>,
  data: FormData,
  today = checkDay(),
) {
  const read = (key: Key) => clean(String(data.get(key) ?? ''));
  const topic = read('topic'),
    status = read('status');
  if (topic !== identityTopic && !plan.topics.some((t) => t.label === topic))
    return { error: 'Choose a visit topic.' };
  if (!checkStatuses.includes(status)) return { error: 'Choose a review status.' };

  // Only export fields for the active topic. Keep a stable CSV schema across visits.
  const relevant: Key[] = ['topic', 'status', 'source', 'sourceDate', 'detail', 'nextStep', 'nextDate'];
  if (topic === 'Medical leadership') relevant.push('agreement', 'effectiveDate', 'termEnd');
  if (topic === clinicalTopic) relevant.push(...aggregate);
  if (deviceTopics.includes(topic)) relevant.push(...equipment);
  if (topic === replacementTopic) relevant.push(...replacement);
  for (const key of relevant) {
    const value = read(key);
    if (contact.test(value))
      return { error: 'Remove contact details and personal identifiers from ' + checkLabels[key] + '.' };
    if (
      key.endsWith('Date') &&
      value &&
      (!validDate(value) || (key !== 'nextDate' && key !== 'reviewDate' && value > today))
    )
      return { error: 'Check ' + checkLabels[key] + '. Use past dates for recorded events.' };
  }
  if (!read('detail') || !read('nextStep') || !read('nextDate'))
    return { error: 'Enter the scope, next step and follow-up date.' };
  if ((status === 'Document supplied' || read('sourceDate')) && !read('source'))
    return { error: 'Identify the source document.' };
  if (status === 'Document supplied' && !read('sourceDate'))
    return { error: 'Enter the date on the supplied document.' };
  if (topic === clinicalTopic && (read('numerator') || read('denominator'))) {
    const n = read('numerator'),
      d = read('denominator');
    if (
      ![n, d].every((s) => /^\d+$/.test(s) && Number.isSafeInteger(Number(s))) ||
      Number(d) <= 0 ||
      Number(n) > Number(d)
    )
      return {
        error:
          'Use whole counts with a positive denominator and a numerator between zero and the denominator.',
      };
    if (!read('cohort') || !read('period') || !read('age'))
      return { error: 'Include the cohort, reporting period and age group for these counts.' };
  }
  if (topic === replacementTopic && read('replacementWindow') && !read('replacementSource'))
    return { error: 'Add the plan or budget reference for this window, or leave the window blank.' };

  const fields = Object.fromEntries(relevant.map((k) => [k, read(k)]).filter(([, v]) => v));
  const issue = checkProblem(fields, today);
  if (issue) return { error: issue };
  const rows = [
    ['Provider', clean(plan.name)],
    ['Profile', clean(plan.route)],
    ['Recorded', today],
    ['Review', 'Pending independent review'],
  ];
  for (const key of Object.keys(checkLabels) as Key[])
    rows.push([checkLabels[key], relevant.includes(key) ? read(key) : '']);
  const text = rows
    .filter(([, value]) => value)
    .map(([label, value]) => label + ' — ' + value)
    .join('\n');
  const csv = [0, 1].map((i) => rows.map((row) => cell(row[i])).join(',')).join('\r\n');
  return { text, csv, fields };
}
