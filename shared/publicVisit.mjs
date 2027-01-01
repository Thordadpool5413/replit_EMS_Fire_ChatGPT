// Public contributions are review material only. No arbitrary keys, contact
// fields, attachments or HTML. Date-only comparisons use UTC.
export const publicTopics = [
  'Medical leadership',
  'Clinical performance',
  'Installed equipment',
  'Competing manufacturers',
  'Purchasing history',
  'Replacement timing',
  'Service identity',
];
export const statuses = ['Needs verification', 'Disputed', 'Document supplied'];
const computeDay = (s) =>
  typeof s === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  !s.startsWith('0000') &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
const clean = (value, limit) =>
  typeof value === 'string' &&
  value.length <= limit &&
  value.trim() === value &&
  !/[\p{Cc}\p{Cf}\u2028\u2029<>]/u.test(value) &&
  !/(?:\S+@\S+\.\S+|(?:^|\D)(?:\+?1[.\s-]?)?\(?[2-9]\d{2}\)?[.\s-]?[2-9]\d{2}[.\s-]?\d{4}(?!\d)|\b(?:MRN|DOB|SSN|patient name|medical record number|date of birth|bearer)\b|\b\d{3}-\d{2}-\d{4}\b|(?:password|api[_-]?key|token|signature|credential)\s*[:=]|:\/\/[^\s/]+@)/i.test(
    value,
  );
const object = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export function publicRoute(route) {
  return (
    typeof route === 'string' &&
    route.length <= 145 &&
    /^[A-Z]{2}\/(registry|neris|state-ems|regional-ems)\/[a-zA-Z0-9][a-zA-Z0-9:._-]{0,119}$/.test(route) &&
    (!route.includes('/registry/usfa:') ||
      route.startsWith(route.slice(0, 2) + '/registry/usfa:' + route.slice(0, 2) + ':'))
  );
}
export function checkProblem(f, today) {
  if (!object(f) || !computeDay(today) || !publicTopics.includes(f.topic) || !statuses.includes(f.status))
    return 'Choose a topic and status.';
  const keys = ['topic', 'status', 'detail', 'source', 'sourceDate', 'nextStep', 'nextDate'];
  const clinical = f.topic === publicTopics[1];
  const asset = publicTopics.slice(2, 6).includes(f.topic);
  if (clinical) keys.push('cohort', 'period', 'age', 'numerator', 'denominator');
  if (asset)
    keys.push(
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
    );
  if (f.topic === publicTopics[5]) keys.push('replacementWindow', 'replacementSource', 'reviewDate');
  if (f.topic === publicTopics[0]) keys.push('agreement', 'effectiveDate', 'termEnd');
  for (const [k, v] of Object.entries(f)) {
    if (!keys.includes(k) || !clean(v, k === 'detail' ? 1200 : 250))
      return 'Remove personal or contact information, restricted text or unsupported fields.';
    if (
      (k.endsWith('Date') || k === 'termEnd') &&
      v &&
      (!computeDay(v) || (!['nextDate', 'termEnd', 'reviewDate'].includes(k) && v > today))
    )
      return 'Check the evidence dates. Future dates are for plans and follow-up only.';
  }
  if (!f.detail || !f.nextStep || !f.nextDate)
    return 'Enter the observation, next action and follow-up date.';
  if ((f.status === 'Document supplied' || f.sourceDate) && !(f.source && f.sourceDate))
    return 'Include the document and its date.';
  if (f.effectiveDate && f.termEnd && f.termEnd < f.effectiveDate) return 'Check the agreement term.';
  if (f.effectiveDate && f.sourceDate && f.effectiveDate > f.sourceDate)
    return 'Check the effective date against the agreement source.';
  if (clinical && (f.numerator || f.denominator)) {
    const n = Number(f.numerator),
      d = Number(f.denominator);
    if (
      ![f.numerator, f.denominator].every((t) => /^\d{1,16}$/.test(t) && Number.isSafeInteger(Number(t))) ||
      d <= 0 ||
      n > d
    )
      return 'Check the numerator and denominator.';
    if (!f.age || !f.cohort || !f.period) return 'Enter the cohort, age and reporting period.';
  }
  if (asset) {
    const timeline = [f.purchaseDate, f.deliveryDate, f.deploymentDate].filter(Boolean);
    if (timeline.some((d, i) => i > 0 && d < timeline[i - 1]))
      return 'Check the order of purchase, receipt and deployment. Record different transactions separately.';
    if (f.sourceDate && timeline.some((d) => d > f.sourceDate))
      return 'Check event dates against the source date.';
    const window = f.replacementWindow,
      last = timeline.at(-1);
    if (window && /^\d{4}-\d{2}-\d{2}$/.test(window) && (!computeDay(window) || (last && window < last)))
      return 'Check the replacement date against the transaction history.';
    if (window && /^\d{4}$/.test(window) && (window === '0000' || (last && window < last.slice(0, 4))))
      return 'Check the replacement year against the transaction history.';
    if ((f.replacementWindow || f.reviewDate) && !f.replacementSource)
      return 'Include the capital plan or budget reference.';
  }
  return '';
}
