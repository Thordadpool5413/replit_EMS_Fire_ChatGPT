import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import type {loadLicenseContacts} from './departmentBrief';
import {documentDepth} from './documentDepth';
import {floridaRegistryIdentity, validateFloridaRoster} from './floridaEmsRoster';
import {register} from './providerReviewRegister';
import type {PublicProviderProfile} from './publicProviderProfile';

const file = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const roster = validateFloridaRoster(JSON.parse(file('../../public/registry/state-ems/FL.json')));
const contacts: Awaited<ReturnType<typeof loadLicenseContacts>> =
  JSON.parse(file('../../public/registry/state-ems/FL-contacts.json'));
const licenseRef = (id: string) => ({state:'FL', source:'state-ems' as const, id});
function profile(id: string): PublicProviderProfile {
  const row = roster.records.find(r => r.identifier === id)!;
  const identity = floridaRegistryIdentity(roster, row, new Map())!;
  return {
    name:identity.name, kind:'EMS organization', state:'Florida', stateCode:'FL',
    identifier:id, registryKey:'STATE-EMS:FL:license:' + id, identity,
    source:{name:roster.sourceName, url:roster.sourceUrl, date:roster.sourceDate},
  };
}
const coralRef = {state:'FL', source:'registry' as const, id:'usfa:FL:10151'};
const coral = {stateCode:'FL', registryKey:'FDID:FL:10151',
  name:'Coral Springs-Parkland Fire Department'} as PublicProviderProfile;

test('an exact roster entry supports a name and title, never deduced email or medical authority', () => {
  const facts = documentDepth(licenseRef('10017'), [profile('10017')], contacts);
  assert.deepEqual(facts.map(f => [f.key, f.value]), [
    ['leadership.leader', 'Jeff Avinger'], ['leadership.role', 'Director Of Operations'],
  ]);
  assert.ok(facts.every(f => f.source.url === roster.sourceUrl + '#page=2' &&
    f.source.date === roster.sourceDate && f.scope.includes('FL license 10017')));
  assert.ok(!JSON.stringify(facts).includes('@'));
  const medical = documentDepth(licenseRef('9513'), [profile('9513')], contacts);
  assert.ok(medical.length > 0 && medical.every(f => f.key.startsWith('leadership.')));
});

test('only same-edition, unambiguous, in-state license observations qualify', () => {
  const p = profile('1312');
  const ref = licenseRef('1312');
  assert.equal(documentDepth(ref,[p],contacts).length, 2);
  assert.deepEqual(documentDepth(ref,[p]), []);
  assert.deepEqual(documentDepth(ref,[p],{...contacts,sourceDate:'2025-01-01'}), []);
  for (const records of [[p,p], [profile('5001')], [{...p,stateCode:'GA'}],
    [{...p,identity:undefined}], [{...p,source:{...p.source,url:'https://example.test'}}],
    [{...p,identity:{...p.identity!,headquartersState:'GA'}}],
    [{...p,identity:{...p.identity!,identifier:'5001'}}]]) {
    assert.deepEqual(documentDepth(ref, records, contacts), []);
  }
  for (const row of [{sourcePage:0}, {rosterContact:'Roster Contact, Operations Manage'},
    {rosterContact:'General Manager'}, {rosterContact:'Not Reported, Fire Chief'},
    {rosterContact:'M. Example, Billing Coordinator'}, {rosterContact:'A. Chief, B. Chief, Fire Chief'}]) {
    const edition = {...contacts, records:{1312:{...contacts.records['1312'], ...row}}};
    assert.deepEqual(documentDepth(ref,[p],edition), []);
  }
});

test('an existing reviewed alias joins only the license already bound to the department', () => {
  const ref = {...coralRef,id:'usfa:FL:18051'};
  const department = {stateCode:'FL', registryKey:'FDID:FL:18051'} as PublicProviderProfile;
  const matching = profile('10025'), unrelated = profile('1312');
  const facts = documentDepth(ref,[department, unrelated, matching],contacts);
  assert.deepEqual(facts.map(f => f.value), ['Jeff Pawul', 'Fire Chief']);
  assert.deepEqual(documentDepth(ref,[unrelated,matching],contacts), []);
  assert.deepEqual(documentDepth(ref,[department,unrelated],contacts), []);
  assert.deepEqual(documentDepth(ref,[department,matching,matching],contacts), []);
});

test('the annual report is pinned to one agency and preserves the actual precision and scope', () => {
  const facts = documentDepth(coralRef, [coral]);
  const report = file('../../../../research/sources/followup-coral.md');
  for (const {key,source} of facts) {
    const [topic, field] = key.split('.');
    assert.ok([...register.fields[topic], ...(register.supplements[topic] ?? [])].includes(field), key);
    assert.ok(report.startsWith('Source: ' + source.url + '\n'));
    assert.equal(source.date, 'FY2025');
  }
  const byKey = (key: string) => facts.filter(f => f.key === key);
  assert.deepEqual(byKey('leadership.effective').map(f => [f.scope.split(' · ')[0],f.value]),
    [['Jason Gonzalez','August 2024'], ['Michael Moser','February 2020']]);
  assert.deepEqual(byKey('leadership.through').map(f => [f.scope,f.value]),
    [['Scott Nebrasky · Battalion Chief · retirement month','February 2025']]);
  assert.ok(!byKey('leadership.leader').some(f => f.value.includes('Nebrasky')));
  assert.ok(byKey('leadership.authority').some(f => f.scope.startsWith('Patrick Staab') &&
    f.value.includes('equipment oversight')));
  for (const fact of byKey('leadership.contact')) assert.ok(report.includes(fact.value));
  assert.deepEqual(byKey('operator.operator').map(f => f.value), [coral.name]);
  assert.match(byKey('operator.site')[0].value, /^Station 80 · 2825 Coral Springs Drive/);
  assert.deepEqual(byKey('purchasing.contact').map(f => f.value), ['Robin MacDonald','Lisa Weiss']);
  assert.ok(byKey('purchasing.scope')[0].scope.includes('approval powers unverified'));
  for (const key of ['purchasing.leader','purchasing.limitAmount','operations.mutualAid',
    'operations.crew','fleet.custodian','fleet.station','medical.contact']) assert.deepEqual(byKey(key), []);
  assert.deepEqual(documentDepth(coralRef, [{...coral,name:'Another department'}]), []);
  assert.deepEqual(documentDepth(coralRef, [coral,coral]), []);
  assert.deepEqual(documentDepth({...coralRef,state:'GA'}, [coral]), []);
  assert.deepEqual(documentDepth({...coralRef,id:'usfa:FL:10150'}, [coral]), []);
});
