import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  accountResearch,
  ohioSourceNotes,
  accountNotes,
  unassignedNotes,
  municipalMatch, municipalReferences, remainingReviews,
  studyRate,
  reviewLinks,
  researchDirectory,
  ohioGrantPage,
  strokeIndex,
  researchAreas,
} from './accountResearch';
import { ohioRosterReview, ohioComparisonRoute } from './clinicalOhioReview';
import { parseProviderProfileRef } from '../navigation/providerProfileUrl';
import { loadPublicProviderProfile } from './publicProviderProfile';
import { professionalSource } from './professionalContacts';
import { register } from './providerReviewRegister';
import fieldMap from './accountResearch/fieldMap.json';
import awards from './accountResearch/awards.json';
import directory from './accountResearch/ohioDirectory.json';
import documents from './accountResearch/documents.json';
import retainedOhio from './accountResearch/retainedOhio.json';

test('original queue and roster reviews keep candidate routes separate', () => {
  assert.equal(new Set(reviewLinks.map((r) => r.route)).size, 1023);
  assert.equal(reviewLinks.filter((r) => r.compare).length, 38);
  for (const { route, compare } of reviewLinks) {
    assert.ok(parseProviderProfileRef(route));
    if (compare) {
      assert.notEqual(compare, route);
      assert.ok(parseProviderProfileRef(compare));
    }
  }
  const crmLinks = reviewLinks.filter((r) => r.group === 'CRM');
  assert.equal(crmLinks.length, 6);
  for (const { route, name } of crmLinks) {
    const check = accountResearch(parseProviderProfileRef(route)!, [], name);
    assert.match(check.follow?.crmRow ?? '', /^\d+$/);
    assert.equal(check.facts.length, 0);
  }
  const holds = researchDirectory.filter((r) => ohioRosterReview(parseProviderProfileRef(r.route)!).length);
  assert.equal(holds.length, 17);
  for (const { route, name } of holds) {
    const comparison = ohioComparisonRoute(parseProviderProfileRef(route)!);
    assert.ok(comparison && parseProviderProfileRef(comparison));
    assert.notEqual(comparison, route);
    const research = accountResearch(parseProviderProfileRef(route)!, [], name);
    assert.ok(research.readings.length > 0);
    assert.ok(!research.facts.some((f) => f.key.startsWith('medical.')));
  }
});

test('all account notes are accessible without assigning unmatched rows or counting CRM equipment', () => {
  const assigned = researchDirectory.flatMap((r) => accountNotes(r.route, r.name));
  assert.equal(assigned.length, 198);
  assert.equal(unassignedNotes.length, 44);
  const all = [...assigned, ...unassignedNotes];
  assert.equal(all.filter((n) => n.label === 'CRM history').length, 134);
  assert.equal(all.filter((n) => n.ref.startsWith('Cohorts')).length, 28);
  const route = 'OH/state-ems/08-E010';
  assert.equal(accountNotes(route, 'Other agency').length, 0);
  const r = accountResearch(parseProviderProfileRef(route)!, [], 'Russellville Life Squad');
  assert.ok(r.notes.some((n) => n.detail.includes('X Series')));
  assert.equal(r.facts.length, 0);
  assert.deepEqual(accountNotes('OH/registry/usfa:OH:08010', 'Russellville Life Squad'), []);
});

test('documented fields and dated service observations have traceable sources and exact names', () => {
  assert.equal(documents.length, 118);
  assert.deepEqual(
    [...new Set(documents.flatMap((d) => Object.keys(d.fields)))].sort(),
    fieldMap.sources['documents.json'],
  );
  for (const name of ['crm.json', 'notes.json', 'studies.json', 'followUp.json'] as const)
    assert.deepEqual(fieldMap.sources[name], []);
  for (const key of Object.values(fieldMap.sources).flat()) {
    const [group, field] = key.split('.');
    assert.ok([...register.fields[group], ...(register.supplements[group] ?? [])].includes(field), key);
  }
  for (const d of documents) {
    assert.ok(d.date && d.scope && professionalSource(d.url) && d.ask && d.finding && researchAreas[d.topic]);
    const ref = parseProviderProfileRef(d.route)!;
    assert.ok(ref);
    const r = accountResearch(ref, [], d.name);
    assert.ok(r.readings.some((a) => a.finding === d.finding));
    assert.equal(accountResearch(ref, [], 'unrelated agency').readings.length, 0);
    if (Object.keys(d.fields).includes('fleet.units'))
      assert.match(d.finding, /in daily EMS use|carried on each fire engine/);

    if (d.route.startsWith('TX/')) {
      assert.equal(d.topic, 4);
      assert.deepEqual(d.fields, {});
    }
  }
  const licking = accountResearch(
    parseProviderProfileRef('OH/state-ems/45-229')!,
    [],
    documents.find((d) => d.route === 'OH/state-ems/45-229')!.name,
  );
  for (const key of ['fleet.purchased', 'fleet.deployment'])
    assert.ok(licking.facts.some((f) => f.key === key));
  assert.ok(!licking.facts.some((f) => ['fleet.owner', 'fleet.replaceDate'].includes(f.key)));
});

test('cohort arithmetic distinguishes true zeros, missing cases, admission and discharge', () => {
  assert.equal(studyRate(0, 3), '0.0%');
  assert.equal(studyRate(8, 38), '21.1%');
  assert.equal(studyRate(2, 38), '5.3%');
  for (const pair of [
    [-1, 1],
    [1, 0],
    [1, 1.1],
    [4, 3],
    [NaN, 6],
  ])
    assert.throws(() => studyRate(pair[0], pair[1]));
  const result = accountResearch(
    parseProviderProfileRef('OH/registry/usfa:OH:25009')!,
    [],
    'Columbus Division of Fire',
  );
  assert.equal(result.facts.find((f) => f.key === 'outcome.numerator')?.value, '2');
  assert.equal(result.facts.find((f) => f.key === 'outcome.denominator')?.value, '38');
  assert.ok(result.notes.some((n) => n.detail.includes('8 of 38')));
});

test('Ohio observations require unique exact code, source edition and locality, with separate award categories', async () => {
  assert.equal(new Set(directory.map((x) => x[0])).size, directory.length);
  assert.equal(directory.filter((x) => x[4]).length, 1507);
  assert.equal(directory.filter((x) => x[5]).length, 711);
  assert.equal(ohioSourceNotes().length, 1509);
  assert.equal(ohioSourceNotes().filter((x) => x.detail.includes('2026–27 awards')).length, 658);
  assert.equal(awards.length, 665);
  assert.equal(new Set(awards.map((x) => x[0])).size, 658);
  assert.equal(
    awards.reduce((s, r) => s + Number(r[2]), 0),
    250606034,
  );
  const saved = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const path = String(input).replace(/^\//, '');
    assert.match(path, /^registry\/[\w./-]+$/);
    assert.ok(!path.includes('..'));
    return new Response(readFileSync(new URL('../../public/' + path, import.meta.url)));
  };
  try {
    const ref = { state: 'OH', source: 'state-ems' as const, id: '70-M179' };
    const row = (await loadPublicProviderProfile(ref))!;
    const get = (records: (typeof row)[]) => accountResearch(ref, records, row.name);
    assert.equal(get([row]).facts.find((f) => f.key === 'leadership.leader')?.value, 'Bradley Williams');
    assert.equal(get([row, row]).facts.length, 0);
    assert.equal(get([{ ...row, city: 'Other' }]).facts.length, 0);
    assert.equal(get([{ ...row, source: { ...row.source, date: '1999-10-01' } }]).facts.length, 0);
    const contested = { ...ref, id: '12-113' };
    const a = (await loadPublicProviderProfile(contested))!;
    const result = accountResearch(contested, [a], a.name);
    assert.ok(result.readings.some((r) => r.finding.includes('Conflicting chief')));
    assert.ok(result.readings.some((r) => r.source.url === strokeIndex));
    assert.ok(!result.facts.some((f) => f.key.startsWith('leadership.') || f.key.startsWith('outcome.')));
    const grant = { ...ref, id: '74-001' };
    const b = (await loadPublicProviderProfile(grant))!;
    const evidence = accountResearch(grant, [b], b.name);
    assert.ok(
      evidence.facts.some(
        (f) => f.key === 'grant.amount' && f.value === '$1,200.00' && f.source.url === ohioGrantPage,
      ),
    );
    assert.ok(!evidence.facts.some((f) => f.key.startsWith('fleet.')));
  } finally {
    globalThis.fetch = saved;
  }
});

test('public visit keeps the sourced field collection complete and repeatable without promoting review notes', async () => {
  const { providerVisitPlan } = await import('./providerVisitPlan');
  const ref = parseProviderProfileRef('OH/registry/usfa:OH:25009')!;
  const row = {
    name: 'Columbus Division of Fire',
    state: 'Ohio',
    stateCode: 'OH',
    city: 'Columbus',
    kind: 'Fire department' as const,
    registryKey: 'FDID:OH:25009',
    identifier: '25009',
    source: { name: 'USFA', date: '2026-05-05', url: 'https://apps.usfa.fema.gov/registry/search' },
  };
  const brief = {
    records: [row],
    contacts: [],
    billingContacts: [],
    payments: [],
    publicActivity: [],
    medicare: [],
    awards: [],
    evidence: undefined,
  };
  const fields: Parameters<typeof providerVisitPlan>[2] = [];
  const result = providerVisitPlan(ref, brief, fields, [])!;
  assert.ok(result.research.notes.length > 0);
  assert.ok(fields.length > 0);
  assert.deepEqual(fields, result.research.facts);
  assert.equal(fields.filter((f) => f.key === 'outcome.numerator').length, 1);
  providerVisitPlan(ref, brief, fields, []);
  assert.deepEqual(fields, result.research.facts);
  const ambiguous: typeof fields = [];
  assert.equal(providerVisitPlan(ref, { ...brief, records: [row, row] }, ambiguous, []), undefined);
  assert.deepEqual(ambiguous, []);
});

test('retained Ohio readings require the exact agency and preserve the evidence scope', () => {
  assert.equal(new Set(retainedOhio.map(d => d.url)).size, 24);
  assert.equal(new Set(retainedOhio.map(d => d.route)).size, 18);
  assert.deepEqual([...new Set(retainedOhio.flatMap(d => Object.keys(d.fields)))].sort(),
    fieldMap.sources['retainedOhio.json']);
  for (const d of retainedOhio) {
    assert.ok(professionalSource(d.url) && d.ask && d.scope && d.date);
    const ref = parseProviderProfileRef(d.route)!;
    const result = accountResearch(ref, [], d.name);
    assert.ok(result.readings.some(r => r.source.url === d.url && r.finding === d.finding));
    assert.equal(accountResearch(ref, [], 'Other fire department').readings.length, 0);
    assert.ok(!('fleet.replaceDate' in d.fields));
    if (/newborns|pediatric life support|projected|authorized/.test(d.finding))
      assert.deepEqual(d.fields, {});
  }
  const eaton = retainedOhio.find(d => d.name.startsWith('Eaton '))!;
  assert.deepEqual(eaton.fields, { 'outcome.numerator': '8', 'outcome.denominator': '12', 'outcome.measure': 'ROSC with transport', 'outcome.cohort': '2025 reported cardiac arrests', 'outcome.unit': 'Cases' });
});

test('municipal references reconcile repeated purchases without assigning stations', () => {
  assert.equal(municipalReferences.length, 7);
  assert.equal(new Set(municipalReferences.map(n => municipalMatch(n)?.url)).size, 4);
  assert.equal(new Set(municipalReferences.map(n => municipalMatch(n)?.route)).size, 3);
  assert.equal(remainingReviews.length, 37);
  assert.equal(remainingReviews.filter(n => n.label === 'CRM history').length, 36);
  assert.deepEqual(new Set([...municipalReferences, ...remainingReviews]), new Set(unassignedNotes));
  assert.equal(municipalMatch({...municipalReferences[0], ref: 'CRM history'}), undefined);
});
