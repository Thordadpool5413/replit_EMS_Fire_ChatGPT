import test from 'node:test';
import assert from 'node:assert/strict';
import {findProviderEvidenceByConfirmedKeys, type ProviderEvidence} from '../data/providerProfileEvidence';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import type {PublicProviderProfile} from './publicProviderProfile';
import {profileSourceKey} from './departmentIdentity';
import {equipmentChecks, equipmentDepth} from './equipmentDepth';

function fixture(state: string, id: string, source: ProviderProfileRef['source'] = 'registry') {
  const ref = {state, source, id};
  const registryKey = profileSourceKey(ref);
  const evidence = findProviderEvidenceByConfirmedKeys([registryKey]);
  assert.ok(evidence);
  const profile = {registryKey, stateCode:state, name:evidence.registryName} as PublicProviderProfile;
  const facts = (e: ProviderEvidence = evidence) => equipmentDepth(ref, [profile], e);
  const values = (key: string) => facts().filter(f => f.key === 'fleet.' + key).map(f => f.value);
  return {ref, evidence, profile, facts, values, checks:equipmentChecks(ref, evidence)};
}

test('Nowthen payment supports the historical device but no purchase date, custody, quantity or price', () => {
  const {facts, checks, values} = fixture('MN', 'FD27003711', 'neris');
  assert.deepEqual(facts().map(f => f.key), ['fleet.equipment', 'fleet.manufacturer', 'fleet.model']);
  assert.deepEqual(values('model'), ['LIFEPAK 1000']);
  assert.ok(facts().every(f => f.source.date === '2021-10-05' && /Paid.*installation unverified/.test(f.scope)));
  assert.equal(checks.length, 1);
  assert.match(checks[0].value, /0921-599/);
  assert.match(checks[0].question, /receiving record/);
  assert.deepEqual(fixture('MN', 'usfa:MN:86106').facts(), []); // Delano has an invoice without a confirmed payment.
});

test('only explicit purchase years survive, excluding order and payment years and model families', () => {
  const rome = fixture('GA', 'usfa:GA:05702');
  assert.deepEqual(rome.values('purchased'), ['2024']);
  assert.deepEqual(rome.values('owner'), ['Rome–Floyd Fire Department']);
  assert.deepEqual(rome.values('units'), []);
  assert.deepEqual(fixture('VA', 'usfa:VA:84000').values('purchased'), ['2015']);
  const bothell = fixture('WA', 'usfa:WA:17M04');
  assert.deepEqual(bothell.values('purchased'), ['2014']);
  assert.deepEqual(bothell.values('model'), ['HeartStart FR3']);
  assert.ok(bothell.checks.some(c => /September 2025|purchase order/.test(c.value)));
  const cache = fixture('UT', 'usfa:UT:05002');
  assert.deepEqual(cache.values('purchased'), []);
  assert.deepEqual(cache.values('model'), ['AED Plus']);
  const hernando = fixture('FL', 'usfa:FL:40040');
  assert.equal(hernando.values('equipment').length, 3);
  assert.deepEqual(hernando.values('model'), []);
  assert.deepEqual(fixture('FL', 'usfa:FL:19111').facts(), []); // Quoted Malabar model.
});

test('historical ownership, a lease and service-only approvals stay separate', () => {
  const orange = fixture('FL', 'usfa:FL:07252');
  assert.deepEqual(orange.values('owner'), ['Orange County Fire Rescue Department']);
  assert.ok(orange.facts().every(f => f.source.date === '2024-07-30' && /July 2024/.test(f.scope)));
  assert.deepEqual(orange.values('units'), []);
  const cambria = fixture('CA', 'nppes:1710983929');
  assert.deepEqual(cambria.values('owner'), []);
  assert.ok(cambria.facts().length && cambria.facts().every(f => /Leased equipment/.test(f.scope)));
  assert.match(cambria.checks[0].question, /holds title/);
  for (const [state, id] of [['CA', '07090'], ['CA', '30060'], ['IL', 'CS931'], ['AZ', '08183']]) {
    const {facts, checks} = fixture(state, 'usfa:' + state + ':' + id);
    assert.deepEqual(facts(), []);
    assert.ok(checks.length && checks.every(c => c.topic === 'Equipment' && c.source.url.startsWith('https://')));
  }
});

test('replacement proposals, approved exchanges and historical events have distinct questions and no inferred dates', () => {
  const plan = fixture('FL', '5003', 'state-ems');
  assert.deepEqual(plan.facts(), []);
  assert.ok(plan.checks.some(c => /Approved CIP/.test(c.value) && /signed order/.test(c.question)));
  const exchange = fixture('FL', 'usfa:FL:10082');
  assert.deepEqual(exchange.values('model'), ['LIFEPAK 15 V1']);
  assert.ok(exchange.checks.some(c => /trade-in receipts/.test(c.question)));
  const flagler = fixture('FL', 'usfa:FL:61091');
  assert.ok(flagler.checks.some(c => c.source.date === '2023' && /retired and installed/.test(c.question)));
  assert.ok(flagler.checks.some(c => c.source.date === '2026-08-27' && /retired and installed/.test(c.question)));
  for (const f of [...flagler.facts(), ...exchange.facts()]) {
    assert.ok(['fleet.equipment', 'fleet.manufacturer', 'fleet.model'].includes(f.key));
  }
});

test('require the original route, one matching profile and unaltered provider evidence', () => {
  const {ref, profile, evidence, facts, checks} = fixture('MN', 'FD27003711', 'neris');
  const row = evidence.equipment![0];
  for (const wrong of [{...ref, state:'WI'}, {...ref, id:'FD27003718'}]) {
    assert.deepEqual(equipmentChecks(wrong, evidence), []);
    assert.deepEqual(equipmentDepth(wrong, [{...profile, stateCode:wrong.state}], evidence), []);
  }
  for (const records of [[], [profile, profile], [{...profile, stateCode:'WI'}]])
    assert.deepEqual(equipmentDepth(ref, records, evidence), []);
  for (const edited of [{...row, model:'Other'}, {...row, quantity:3}, {...row, source:{...row.source, date:'2021-02-30'}}]) {
    const changed = {...evidence, equipment:[edited]};
    assert.deepEqual(facts(changed), []);
    assert.deepEqual(equipmentChecks(ref, changed), []);
  }
  assert.deepEqual(equipmentChecks(ref, {...evidence, equipment:[row, row]}), checks);
  assert.deepEqual(facts({...evidence, equipment:[row, row]}), facts());
});

test('Miami-Dade memo separates the model used on its date from the planned retrofit', () => {
  const ref = {state:'FL', source:'state-ems' as const, id:'1312'};
  const p = {registryKey:profileSourceKey(ref), name:'Miami-Dade County Fire Rescue Department', stateCode:'FL'} as PublicProviderProfile;
  const facts = equipmentDepth(ref, [p]);
  assert.deepEqual(facts.map(f => f.value), ['Monitor / defibrillator', 'LIFEPAK-15', 'Stryker', 'Use reported in October 2026']);
  assert.ok(facts.every(f => f.source.url.endsWith('/261567.pdf') && f.source.date === '2026-10-06'));
  assert.deepEqual(equipmentDepth(ref, [{...p, name:'Other'}]), []);
  assert.deepEqual(equipmentChecks({...ref, id:'1313'}), []);
});

test('record the competing manufacturer only with explicit historical use, allocation or ownership', () => {
  for (const [state, id] of [['FL','19182'], ['FL','07252'], ['MA','23052'], ['OH','25009'], ['MI','04117'], ['WY','39405']]) {
    const {facts} = fixture(state, 'usfa:' + state + ':' + id);
    const rows = facts().filter(f => f.key === 'fleet.competitor');
    assert.equal(rows.length, 1);
    assert.match(rows[0].value, /Stryker/);
    assert.ok(rows[0].source.url.startsWith('https://') && rows[0].source.date && rows[0].scope);
  }
  // Payment, approvals, an unverified exchange and an already credited incumbent.
  for (const provider of [fixture('MN','FD27003711','neris'), fixture('AZ','usfa:AZ:08183'),
    fixture('FL','usfa:FL:10082'), fixture('RI','usfa:RI:03500'), fixture('WA','usfa:WA:17M04')])
    assert.deepEqual(provider.values('competitor'), []);
});

test('Elgin identifies one model in a broader municipal program without assigning the entire count', () => {
  const {facts, values, evidence} = fixture('IL', 'usfa:IL:KA191');
  assert.deepEqual(values('manufacturer'), ['ZOLL']);
  assert.deepEqual(values('model'), ['AED 3']);
  assert.ok(facts().every(f => /subset only/.test(f.scope) && f.source.date === '2025-09-24'));
  assert.deepEqual(values('units'), []);
  assert.deepEqual(facts({...evidence, equipment:evidence.equipment?.filter(a => a.status !== 'In service reported')}), []);
});

test('use and installation observations do not become acquisition dates, station assignments or inventories', () => {
  const brevard = fixture('FL', 'usfa:FL:19182');
  assert.match(brevard.values('deployment')[0], /2016.*April 2022/);
  assert.match(fixture('IL','nppes:1730186271').values('deployment')[0], /2022-09/);
  assert.doesNotMatch(fixture('FL', 'usfa:FL:52021').values('deployment')[0], /primary rescue/i);
  for (const id of ['FL:42082', 'MA:21317']) {
    const site = fixture(id.slice(0,2), 'usfa:' + id);
    assert.match(site.values('deployment')[0], /Public-access/);
    for (const field of ['deployed', 'station', 'units', 'owner', 'purchased', 'replaceDate']) assert.deepEqual(site.values(field), []);
  }
});

test('retain order, approval, purchase, payment, service and planned fiscal periods separately', () => {
  const text = (state: string, id: string) => fixture(state, 'usfa:' + state + ':' + id).checks.map(c => c.value).join('\n');
  assert.match(text('UT','05002'), /Ordered 2021 · Received 2022 · Paid 2022/);
  assert.match(text('WA','17M04'), /Philips · HeartStart FR3 · Purchased 2014/);
  assert.match(text('WA','17M04'), /Stryker · LIFEPAK 15 · Purchase order 2025-09/);
  assert.doesNotMatch(text('WA','17M04'), /Purchased (September )?2025/);
  assert.match(text('FL','07252'), /Reported warranty end 2025-07-30.*Reported service end 2025-07-30/);
  assert.match(text('FL','61091'), /Replacement reported 2023/);
  assert.match(text('FL','10082'), /Replacement authorized 2026-08-05/);
  assert.match(text('FL','10132'), /Replacement proposed 2025-07 · Planning year FY2028/);
  assert.deepEqual(fixture('FL','usfa:FL:10132').values('replacement'), []);
});

test('Gadsden award permits one source-specific prompt only on the reviewed grant recipient', () => {
  const {ref, evidence, facts, checks} = fixture('FL', '2001', 'state-ems');
  assert.equal(checks.length, 1);
  assert.match(checks[0].value, /Video Laryngoscopes.*Gadsden County EMS.*2026 awards.*row-11.*Award only/);
  assert.equal(checks[0].source.date, 'Publication date not reported');
  assert.deepEqual(facts(), []);
  const a = evidence.funding![0];
  assert.deepEqual(equipmentChecks(ref, {...evidence, funding:[a,a]}), checks);
  for (const altered of [{...a, supersededBy:['new']}, {...a, identityReview:undefined},
      {...a, equipmentSource:{...a.equipmentSource!, text:'LIFEPAK 35'}}])
    assert.deepEqual(equipmentChecks(ref, {...evidence, funding:[altered]}), []);
  assert.deepEqual(equipmentChecks({...ref, state:'VA'}, evidence), []);
  const va = fixture('VA', 'nppes:1437215704');
  assert.ok(va.checks.some(c => /1 Lucas 3/.test(c.value)));
  assert.deepEqual(equipmentChecks({...va.ref, state:'FL'}, va.evidence), []);
  assert.deepEqual(va.facts(), []);
});

test('retain each Chicago payment period and the award ceiling separately, without unit prices or installed models', () => {
  const {checks, facts} = fixture('IL','usfa:IL:CS931');
  const payments = checks.filter(c => c.value.includes('reported expenditure'));
  assert.deepEqual(payments.map(c => c.source.date).sort(), ['CY2024', 'CY2025', 'through 2026-10-15']);
  assert.ok(payments.every(c => c.value.includes('Unit price unverified') && c.source.url.endsWith('/243444/payments')));
  assert.equal(checks.filter(c => c.source.url.endsWith('/contracts/243444')).length, 1);
  assert.deepEqual(facts(), []);
});
