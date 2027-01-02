import type { ProviderProfileRef } from '../navigation/providerProfileUrl';
import type { PublicProviderProfile } from './publicProviderProfile';
import type { DepthFact } from './retainedDepth';
import { departmentAliases, profileSourceKey } from './departmentIdentity';
import directory from './accountResearch/ohioDirectory.json';
import awards from './accountResearch/awards.json';
import retainedOhio from './accountResearch/retainedOhio.json';
import originalDocuments from './accountResearch/documents.json';
import followUp from './accountResearch/followUp.json';
import crm from './accountResearch/crm.json';
import notes from './accountResearch/notes.json';
import studies from './accountResearch/studies.json';

const ohioIndex = new Map(directory.map((row) => [row[0], row]));
const inQueue = new Map(followUp.map((row) => [row[0], row]));
const awardIndex = new Map<string, { category: string; cents: number }[]>();
for (const [code, category, cents] of awards) {
  if (
    typeof code !== 'string' ||
    typeof category !== 'string' ||
    typeof cents !== 'number' ||
    !Number.isSafeInteger(cents) ||
    cents <= 0
  )
    throw Error('Invalid grant');
  awardIndex.set(code, [...(awardIndex.get(code) ?? []), { category, cents }]);
}

export const ohioRoster = 'https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list';
export const strokeIndex = 'https://ems.ohio.gov/programs-services/medical-direction/acute-stroke-guidelines';
export const ohioGrantPage = 'https://ems.ohio.gov/programs-services/ems-grants/ohio-ems-grants-awards';
export const researchAreas = [
  'Medical leadership',
  'Clinical performance',
  'Installed equipment',
  'Competing manufacturers',
  'Purchasing history',
  'Replacement timing',
  'Service and operations',
];
type Citation = DepthFact['source'];
export type Reading = { topic: number; finding: string; scope: string; ask: string; source: Citation };
export type AccountNote = {
  label: string;
  account: string;
  detail: string;
  action: string;
  ref: string;
  url?: string;
};
type ReviewLink = { route: string; name: string; group: string; compare: string };
export const reviewLinks: ReviewLink[] = followUp.map(([route, name, group, compare]) => ({
  route,
  name,
  group,
  compare,
}));
const roster = new Map<string, AccountNote[]>();
function register(route: string, name: string, note: AccountNote) {
  const key = JSON.stringify([route, name]);
  roster.set(key, [...(roster.get(key) ?? []), note]);
}
// Candidate routes from the account review never create an identity or a checklist fact.
for (const [route, name, account, model, use, qty, date, qualification, status, product, row, code] of crm) {
  register(route, name, {
    label: 'CRM history',
    account,
    detail: [model, use, qty && 'Listed quantity ' + qty, date && 'CRM date ' + date, 'CRM status ' + status]
      .filter(Boolean)
      .join(' · '),
    ref: ['CRM row ' + row, product, code && 'Ohio reference ' + code].filter(Boolean).join(' · '),
    action: [
      qualification,
      'Verify the receiving record, asset owner and current assignment before counting units.',
    ]
      .filter(Boolean)
      .join('. '),
  });
}
for (const [route, name, account, stage, date, detail, action, url, ref, row] of notes) {
  register(route, name, {
    account,
    label: stage + ' · ' + date,
    detail,
    action,
    url,
    ref: ref + ' · CRM row ' + row,
  });
}
export function studyRate(n: number, d: number) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || n < 0 || d <= 0 || n > d)
    throw Error('Invalid outcome counts');
  return ((100 * n) / d).toFixed(1) + '%';
}
for (const [route, name, date, metric, num, den, scope, url, ref] of studies) {
  if (typeof num !== 'number' || typeof den !== 'number') throw Error('Missing cohort counts');
  register(String(route), String(name), {
    account: String(name),
    label: 'Historical cohort · ' + date,
    detail: metric + ' · ' + num + ' of ' + den + ' (' + studyRate(num, den) + ')',
    action: String(scope),
    url: String(url),
    ref: String(ref),
  });
}
export function accountNotes(route: string, name: string) {
  return roster.get(JSON.stringify([route, name])) ?? [];
}
export const unassignedNotes = accountNotes('', '');
const normalize = (s: string) => s.trim().replace(/\s+/g, ' ');
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const documents = [...originalDocuments, ...retainedOhio];
// Preserve raw rows for reconciliation. A municipal source link never assigns
// devices to a CRM account, billing identity or individual station.
const cityDocuments = new Map(retainedOhio.filter(d=>
  ['OH/registry/usfa:OH:31089','OH/registry/usfa:OH:13229','OH/registry/usfa:OH:31007'].includes(d.route)
).map(d=>[d.url,d]));
export function municipalMatch(n:AccountNote) {
  return n.url && n.ref.startsWith('Purchasing ') ? cityDocuments.get(n.url) : undefined;
}
export const municipalReferences = unassignedNotes.filter(n=>municipalMatch(n));
export const remainingReviews = unassignedNotes.filter(n=>!municipalMatch(n));
const sourced = new Map<string, typeof documents>();
for (const doc of documents) sourced.set(doc.route, [...(sourced.get(doc.route) ?? []), doc]);
export function accountResearch(
  ref: ProviderProfileRef,
  records: readonly PublicProviderProfile[],
  name: string,
) {
  const route = [ref.state, ref.source, ref.id].join('/');
  const key = profileSourceKey(ref),
    keys = new Set([key, ...departmentAliases(ref.state, key)]);
  const facts: DepthFact[] = [],
    readings: Reading[] = [];
  const queue = inQueue.get(route);
  const follow = queue?.[1] === name ? { group: queue[2], compare: queue[3], crmRow: queue[4] } : undefined;
  for (const doc of sourced.get(route) ?? []) {
    if (doc.name !== name || !doc.url.startsWith('https://') || !doc.date || !researchAreas[doc.topic])
      continue;
    const { topic, finding, scope, ask } = doc;
    const source = { label: new URL(doc.url).hostname.replace(/^www\./, ''), url: doc.url, date: doc.date };
    readings.push({ topic, finding, scope, ask, source });
    for (const [key, value] of Object.entries(doc.fields)) {
      if (typeof value === 'string' && value.trim())
        facts.push({ key, value, scope: finding + ' · ' + scope, source });
    }
  }
  // Check the actual loaded state observation as well as its unique canonical membership.
  // Never derive an EMS code by stripping punctuation from an FDID.
  if (ref.state === 'OH')
    for (const r of records) {
      const id = r.identity;
      if (
        !id ||
        !r.registryKey ||
        !keys.has(r.registryKey) ||
        r.registryKey !== 'STATE-EMS:OH:agency-code:' + id.identifier ||
        records.filter((v) => v.registryKey === r.registryKey).length !== 1 ||
        r.stateCode !== 'OH' ||
        id.stateCode !== 'OH' ||
        id.deactivatedAt ||
        id.sourceName !== 'State EMS' ||
        id.identifierKind !== 'agency-code' ||
        id.sourceDate !== '2026-05-05' ||
        r.source.date !== id.sourceDate ||
        r.source.url !== ohioRoster ||
        id.sourceUrl !== ohioRoster ||
        r.name !== id.name ||
        r.city !== id.city
      )
        continue;
      const code = id.identifier,
        row = ohioIndex.get(code);
      if (
        !row ||
        normalize(row[1]) !== normalize(id.name) ||
        row[2] !== id.city ||
        row[3] !== (id.serviceLevel ?? '')
      )
        continue;
      const entity = id.name + ' · Ohio ' + code;
      if (row[4]) {
        const contested = code === '12-113';
        const source = { label: 'Ohio EMS agency directory', url: ohioRoster, date: id.sourceDate };
        const scope =
          entity + ' · Directory chief. Confirm the current role and purchasing authority separately.';
        if (!contested)
          facts.push(
            { key: 'leadership.leader', value: row[4], scope, source },
            { key: 'leadership.role', value: 'Agency chief', scope, source },
          );
        readings.push({
          topic: 6,
          finding:
            (contested ? 'Conflicting chief listings · State roster reports ' : 'Listed chief · ') + row[4],
          scope,
          source,
          ask: 'Who leads operations today and who signs the medical direction agreement?',
        });
      }
      if (row[5]) {
        readings.push({
          topic: 1,
          finding: entity + ' · Stroke guidance submitted ' + row[5] + '.',
          scope:
            'Submission date only. The index does not measure performance or establish a physician appointment.',
          source: { label: 'Ohio stroke guideline index', date: 'Checked 2026-12-30', url: strokeIndex },
          ask: 'What share of eligible stroke patients reached the designated center last year? Can we review the counts and exclusions?',
        });
      }
      for (const grant of awardIndex.get(code) ?? []) {
        const amount = dollars.format(grant.cents / 100);
        const source = { label: 'Ohio EMS grant awards', url: ohioGrantPage, date: '2026–2027' };
        const scope =
          entity + ' · ' + grant.category + ' · Award only. No product, payment or delivery is established.';
        for (const [key, value] of [
          ['grant.recipient', id.name],
          ['grant.award', grant.category + ' · 2026–2027'],
          ['grant.amount', amount],
          ['grant.currency', 'USD'],
        ]) {
          facts.push({ key, value, scope, source });
        }
        readings.push({
          topic: 4,
          finding: grant.category + ' grant · ' + amount,
          scope,
          source,
          ask: 'What did the award authorize? Can we compare the award letter with the order and receiving record?',
        });
      }
    }
  return { facts, readings, follow, notes: accountNotes(route, name) };
}
export type Research = ReturnType<typeof accountResearch>;
export const researchDirectory = [
  ...new Map(
    [
      ...documents.map((x) => [x.route, x.name] as const),
      ...crm.concat(notes).map((x) => [x[0], x[1]] as const),
    ].filter(([r]) => !!r),
  ),
].map(([route, name]) => ({ route, name }));

// Directory-only entries include organizations outside the provider catalog.
// Searching this list never establishes a profile relationship.
export function ohioSourceNotes(): AccountNote[] {
  return directory.map(([code, name, city, level, chief, stroke]) => {
    const grants = (awardIndex.get(code) ?? []).map(
      (g) => g.category + ' · ' + dollars.format(g.cents / 100),
    );
    return {
      label: 'Ohio ' + code,
      account: name + ' · ' + city,
      detail: [
        level && 'Listed service level · ' + level,
        chief && (code === '12-113' ? 'Conflicting chief listing · ' : 'Chief listed · ') + chief,
        stroke && 'Stroke guidance submitted ' + stroke,
        grants.length && '2026–27 awards · ' + grants.join(' / '),
      ]
        .filter(Boolean)
        .join(' · '),
      action:
        'Confirm the agency code and current role before linking a provider. Awards do not establish purchases.',
      ref: 'Ohio EMS directory · 2026-05-05',
      url: ohioRoster,
    };
  });
}
