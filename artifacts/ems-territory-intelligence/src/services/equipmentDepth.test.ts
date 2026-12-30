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
  assert.deepEqual(facts.map(f => f.value), ['Monitor / defibrillator', 'LIFEPAK-15', 'Stryker']);
  assert.ok(facts.every(f => f.source.url.endsWith('/261567.pdf') && f.source.date === '2026-10-06'));
  assert.deepEqual(equipmentDepth(ref, [{...p, name:'Other'}]), []);
  assert.deepEqual(equipmentChecks({...ref, id:'1313'}), []);
});
