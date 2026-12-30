import assert from 'node:assert/strict';
import test from 'node:test';
import {findProviderEvidenceByConfirmedKeys, type ProviderEvidence} from '../data/providerProfileEvidence';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {clinicalChecks, clinicalDepth} from './clinicalDepth';
import {profileSourceKey} from './departmentIdentity';
import {providerCallPrep} from './providerCallPrep';
import type {PublicProviderProfile} from './publicProviderProfile';

function fixture(state:string,id:string,source:ProviderProfileRef['source']='registry') {
  const ref = {state,source,id};
  const registryKey = profileSourceKey(ref);
  const e = findProviderEvidenceByConfirmedKeys([registryKey]);
  assert.ok(e);
  const record = {registryKey,stateCode:state} as PublicProviderProfile;
  const checks = clinicalChecks(ref,e);
  return {ref,e,record,checks,facts:clinicalDepth(ref,[record],e),
    measures:checks.filter(c => c.topic === 'Clinical outcome')};
}

function plan(ref:ProviderProfileRef,evidence:ProviderEvidence) {
  const provider = {ref,name:evidence.registryName,city:'',county:'',zip:'',kind:'fire' as const};
  return providerCallPrep(ref,undefined,{
    contacts:[],billingContacts:[],publicActivity:[],awards:[],payments:[],medicare:[],evidence,
  },{provider});
}

test('monthly results retain exact period, zero and source without assigning dates to fiscal totals', () => {
  const {facts,measures} = fixture('FL','usfa:FL:10151');
  assert.equal(measures.length,14);
  assert.equal(measures.filter(c => / · 0% · /.test(c.value)).length,2);
  assert.equal(facts.length,24);
  assert.ok(facts.every(f => /^outcome\.(start|end)$/.test(f.key) && /Monthly reported ROSC rate/.test(f.scope)));
  assert.deepEqual(facts.filter(f => f.scope.includes('2025-02')).map(f => f.value),['2025-02-01','2025-02-28']);
  assert.ok(facts.every(f => f.source.url === measures.find(c => c.value.includes('2025-02'))!.source.url));
  assert.ok(measures.every(c => c.value.includes('Case counts unavailable')));
});

test('a patient count remains a count when the denominator is missing', () => {
  const {facts,measures} = fixture('FL','usfa:FL:19182');
  assert.deepEqual(facts.map(f => [f.key,f.value]),[['outcome.unit','Count'],['outcome.unit','Count']]);
  assert.match(measures[0].value,/FY2024–25.*Reported count 173 · Denominator unavailable/);
  assert.match(measures[1].value,/FY2023–24.*Reported count 285 · Denominator unavailable/);
  assert.ok(measures.every(c => !c.value.includes('%') && c.question.includes('eligible')));
});

test('outcomes stay separate from process, unrelated arrests and overlapping survivor cohorts', () => {
  const westPalm = fixture('FL','usfa:FL:06272').measures;
  assert.equal(westPalm.length,3);
  assert.ok(westPalm.every(c => !/Public AED use|Bystander CPR/.test(c.value)));
  const lauderhill = fixture('FL','usfa:FL:10062').measures;
  assert.equal(lauderhill.length,1);
  assert.match(lauderhill[0].value,/23% · Case counts unavailable/);
  assert.doesNotMatch(lauderhill[0].value,/107/);
  const fairfax = fixture('VA','usfa:VA:05900').measures;
  assert.ok(fairfax.some(c => c.value.includes('45.9% · 28 of 61')));
  assert.ok(fairfax.some(c => /28 of 28 · Survivors/.test(c.value)));
});

test('an observed role, appointment date and active professional contact are distinct', () => {
  const lee = fixture('FL','3602','state-ems');
  assert.equal(lee.checks.length,1);
  assert.match(lee.checks[0].value,/Augustine.*Provider license 3602.*effective 2023-03-21.*Observed 2026-11-30/);
  assert.deepEqual(lee.facts,[]);
  const athens = fixture('OH','05-E209','state-ems');
  assert.match(athens.checks[0].value,/Gwen Millesen.*OhioHealth.*unverified.*Observed 2026-12-02/);
  assert.doesNotMatch(athens.checks[0].value,/Reported effective/);
  const texas = fixture('TX','usfa:TX:KP414');
  assert.match(texas.checks[0].value,/TX-DSHS:registration:109017/);
  assert.deepEqual(texas.facts,[]);
});

test('the listed director precedes the deputy in both call views and the retained source order is unchanged', () => {
  for (const fdid of ['25009','25013','25131']) {
    const {ref,e,checks} = fixture('OH','usfa:OH:'+fdid);
    const [deputy,director] = e.medicalOversight!;
    assert.match(deputy.role,/^(?:Assistant|Associate)/);
    assert.ok(checks[0].value.startsWith(director.person.name));
    assert.ok(checks[1].value.startsWith(deputy.person.name));
    const call = plan(ref,e);
    assert.equal(call?.oversight?.name,director.person.name);
    assert.ok(call?.review?.lead.reason.includes(director.person.name));
    assert.equal(e.medicalOversight![0],deputy);
  }
});

test('Missouri identity conflicts require confirmation before offering a director to contact', () => {
  for (const id of ['nppes:1467533125','nppes:1801810429','usfa:MO:09516']) {
    const {ref,e,checks} = fixture('MO',id);
    assert.match(checks[0].value,/Service identity disputed/);
    assert.match(checks[0].question,/competing directory records/);
    assert.equal(plan(ref,e)?.oversight,undefined);
  }
});

test('a modified outcome, copied appointment, wrong state or unrelated route cannot create a fact or check', () => {
  const {ref,e,record} = fixture('FL','usfa:FL:10151');
  const monthly = e.quality!.find(q => q.reportingPeriod === '2025-02' && q.clinicalObservation)!;
  for (const changes of [{value:1},{reportingPeriod:'2025-13'},{source:{...monthly.source,url:'https://example.test'}}]) {
    const changed = {...e,medicalOversight:[],quality:[{...monthly,...changes}]};
    assert.deepEqual(clinicalChecks(ref,changed),[]);
    assert.deepEqual(clinicalDepth(ref,[record],changed),[]);
  }
  assert.deepEqual(clinicalChecks({...ref,state:'TX'},e),[]);
  assert.deepEqual(clinicalDepth(ref,[{...record,stateCode:'TX'}],e),[]);
  const durham = fixture('NC','nppes:1437159613');
  assert.deepEqual(clinicalChecks({...durham.ref,state:'SC'},durham.e),[]);
  assert.deepEqual(clinicalChecks(ref,{...e,quality:[],medicalOversight:durham.e.medicalOversight}),[]);
  assert.deepEqual(clinicalChecks(ref,durham.e),[]);
});
