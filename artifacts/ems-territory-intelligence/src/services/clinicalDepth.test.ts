import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {documentDepth} from './documentDepth';
import {floridaRegistryIdentity,validateFloridaRoster} from './floridaEmsRoster';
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
  assert.deepEqual(lee.checks.map(c => c.topic),['Medical oversight','Physician identity']);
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

const read = (path:string) => JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));

test('OhioHealth route holds match both retained editions without attributing a physician or crediting a field', () => {
  const edition = read('../../../../research/clinical-intelligence/ohiohealth-medical-direction-2026-12-02.json');
  const audit = read('../../../../docs/clinical-intelligence/2026-12-02-second-pass-reconciliation-audit.json');
  const ohio = read('../../public/registry/state-ems/OH.json');
  const expected = new Set<string>();
  let rows = 0;
  for (const r of audit.rows) {
    if (r.state !== 'OH' || r.secondPassStatus !== 'hold_distinct_canonical_profiles') continue;
    const [key,other] = r.canonicalCandidates;
    const id = key.split(':').at(-1);
    const ref = {source:'state-ems' as const,state:'OH',id};
    assert.equal(key,profileSourceKey(ref));
    assert.ok(r.matchedNativeKeys.includes(key));
    assert.equal(ohio.records.filter((x:{identifier:string}) => x.identifier === id).length,1);
    assert.ok(edition.rows.some((x:Record<string,string>) => x.agency === r.agency && x.city === r.city &&
      x.person === r.person && x.role === r.role && x.source === r.source));
    const checks = clinicalChecks(ref);
    assert.equal(checks.length,1);
    const [c] = checks;
    assert.equal(c.topic,'Roster review');
    assert.equal(c.source.url,r.source);
    assert.equal(c.source.date,'Accessed '+edition.observedOn);
    assert.ok(c.value.includes(r.agency) && c.value.includes(other) && c.value.includes(r.city));
    assert.ok(!JSON.stringify(c).includes(r.person));
    assert.ok(c.value.includes(id === '51-113' ? 'Two different primary directors' : r.role));
    assert.deepEqual(clinicalDepth(ref,[]),[]);
    assert.deepEqual(clinicalChecks({...ref,state:'MA'}),[]);
    expected.add(id);
    rows++;
  }
  assert.equal(rows,21);
  assert.equal(expected.size,17);
  for (const row of ohio.records) {
    const ref = {source:'state-ems' as const,state:'OH',id:row.identifier};
    assert.equal(clinicalChecks(ref).length,expected.has(row.identifier)?1:0);
  }
});

test('Florida title additions are scoped to the exact license, including the complete comma-bearing role', () => {
  const roster = validateFloridaRoster(read('../../public/registry/state-ems/FL.json'));
  const contacts = read('../../public/registry/state-ems/FL-contacts.json');
  for (const id of ['1315','10105','3610','5109','4501','10019','10036','10107','9519']) {
    const row = roster.records.find(r => r.identifier === id)!;
    const identity = floridaRegistryIdentity(roster,row,new Map())!;
    const ref = {source:'state-ems' as const,state:'FL',id};
    const p = {identity,name:row.name,registryKey:profileSourceKey(ref),stateCode:'FL',
      source:{name:roster.sourceName,url:roster.sourceUrl,date:roster.sourceDate}} as PublicProviderProfile;
    const facts = documentDepth(ref,[p],contacts);
    if (['10036','10107','9519'].includes(id)) {
      assert.deepEqual(facts,[]);
      continue;
    }
    assert.deepEqual(facts.map(f => f.key),['leadership.leader','leadership.role']);
    assert.equal(facts.map(f => f.value).join(', '),contacts.records[id].rosterContact);
    assert.ok(facts.every(f => f.source.date === roster.sourceDate && f.scope.includes('roster contact only')));
    const changed = {...contacts.records[id],rosterContact:contacts.records[id].rosterContact+', unknown'};
    assert.deepEqual(documentDepth(ref,[p],{...contacts,records:{[id]:changed}}),[]);
  }
});

test('a municipal leader and their exact official channel stay distinct from approval or medical authority', () => {
  const {ref,record,e,facts} = fixture('FL','usfa:FL:07212');
  assert.equal(facts[0].value,'Shannon Teamer');
  assert.equal(facts[1].value,'Interim Orlando Fire Chief');
  assert.match(facts[2].value,/shannon\.teamer@orlando\.gov · 407\.246\.3125/);
  assert.ok(facts.every(f => /^leadership\.(leader|role|contact)$/.test(f.key) && f.source.date === '2026-11-25'));
  assert.ok(facts.every(f => !f.value.includes('Administration Bureau')));
  const changed = {...e,contacts:[{...e.contacts![0],email:'other@example.test'}]};
  assert.deepEqual(clinicalDepth(ref,[record],changed),[]);
  assert.deepEqual(clinicalDepth(ref,[record,record],e),[]);
  assert.deepEqual(clinicalDepth(ref,[],e),[]);
  const philly = fixture('PA','usfa:PA:51001');
  assert.deepEqual(philly.facts.map(f => f.value),['Jeffrey Thompson','Fire Commissioner']);
  const houston = fixture('TX','usfa:TX:KA926');
  assert.equal(houston.facts[0].value,'Thomas Muñoz');
  assert.ok(houston.facts.some(f => f.scope.includes('Matthew White · Assistant Chief, Emergency Medical Services')));
});

test('physician identity references require a matching individual source and stay outside contact coverage', () => {
  const lee = fixture('FL','3602','state-ems');
  assert.match(lee.checks[1].source.url,/mqa-internet\.doh\.state\.fl\.us/);
  assert.match(lee.checks[1].value,/FL ME111185/);
  const tx = fixture('TX','usfa:TX:KP414');
  const source = tx.checks.find(c => c.topic === 'Physician identity')!;
  assert.equal(source.source.url,'https://npiregistry.cms.hhs.gov/provider-view/1407866056');
  assert.match(source.value,/Individual NPI 1407866056/);
  assert.deepEqual(tx.facts,[]);
  const role = tx.e.medicalOversight![0];
  const changed = {...tx.e,medicalOversight:[{...role,person:{...role.person,npi:'1234567890'}}]};
  assert.deepEqual(clinicalChecks(tx.ref,changed),[]);
  assert.ok(!fixture('OH','05-E209','state-ems').checks.some(c => c.topic === 'Physician identity'));
});

test('process measures preserve published counts, lower bounds and periods without outcome credit', () => {
  const westPalm = fixture('FL','usfa:FL:06272');
  const process = westPalm.checks.filter(c => c.topic === 'Clinical process');
  assert.equal(process.length,2);
  assert.match(process[0].value,/Public AED use · 9\.6% · 5 of 52/);
  assert.match(process[1].value,/Bystander CPR · 60\.4% · 64 of 106/);
  const durham = fixture('NC','nppes:1437159613');
  assert.match(durham.checks.find(c => c.topic === 'Clinical process')!.value,/ · >70% · Case counts unavailable/);
  const austin = fixture('TX','TX-DSHS:license:227007','regional-ems');
  const checks = austin.checks.filter(c => c.topic === 'Clinical process');
  assert.equal(checks.length,2);
  assert.match(checks[0].value,/FY2024.*naloxone.*49%/i);
  assert.match(checks[1].value,/FY2025.*naloxone.*51%/i);
  assert.deepEqual(austin.facts,[]);
});

test('workload is neither an eligible denominator nor a patient outcome', () => {
  const lauderhill = fixture('FL','usfa:FL:10062');
  assert.match(lauderhill.checks.find(c => c.topic === 'Clinical workload')!.value,/Reported cardiac arrests 107/);
  assert.ok(lauderhill.measures.every(c => !c.value.includes('107')));
  const coral = fixture('FL','usfa:FL:10151');
  const volume = coral.checks.filter(c => c.topic === 'Clinical workload');
  assert.equal(volume.length,5);
  assert.match(volume[0].value,/FY2025 · Cardiac arrests 100.*2025-06 · 6/);
  assert.equal(volume[1].value,'FY2024 · Cardiac arrests 73');
  assert.match(volume[2].value,/FY2025 report · Stroke alerts 243.*Trauma alerts 420/);
  const fairfax = fixture('VA','usfa:VA:05900');
  assert.match(fairfax.checks.find(c => c.topic === 'Clinical workload')!.value,/resuscitation attempts 605/);
  assert.ok(fairfax.measures.every(c => !c.value.includes('605')));
});

test('Coral Springs report v82 separates its historical associate, review workload and regional program from outcome credit', () => {
  const report = readFileSync(new URL('../../../../research/sources/followup-coral.md',import.meta.url),'utf8').replace(/\s+/g,' ');
  const {ref,e,checks,facts,measures} = fixture('FL','usfa:FL:10151');
  const edition = checks.filter(c => c.source.url.includes('/v/82/'));
  assert.equal(edition.length,7);
  assert.match(report,/Strengthened pediatric readiness initiatives/);
  assert.match(report,/Expanded airway management training with advanced devices and real-time feedback/);
  assert.ok(edition.some(c=>c.topic==='Clinical process' && c.value.includes('no pediatric outcome rate')));
  assert.ok(edition.every(c => report.includes(c.source.url) && c.source.date.includes('FY2025')));
  assert.match(report,/In 2024, CSPFD welcomed Dr. Charlie Ingram as Associate Medical Director/);
  assert.match(report,/910 total reviews that included 17 Drug Facilitated Intubations RSI\/DSI and 90 Reports review for billing compliance/);
  assert.match(report,/130 new patients with a total of nearly 300 patient contacts/);
  assert.match(report,/over 130 new patients/);
  assert.match(report,/administered regionally/);
  assert.match(checks[0].value,/Antevy/);
  assert.match(edition[0].value,/Historical role.*Charlie Ingram.*2024.*unverified/);
  assert.ok(edition.some(c => /910 case reviews.*17.*90 billing/.test(c.value)));
  assert.ok(edition.some(c => /nearly 300.*130.*over 130/.test(c.value)));
  assert.ok(edition.some(c => /fellowship.*Florida Atlantic University/.test(c.value)));
  assert.ok(edition.every(c => !/90%|500 units/.test(c.value) && c.topic !== 'Clinical outcome'));
  assert.ok(facts.every(f => !f.source.url.includes('/v/82/')));
  assert.equal(measures.length,14);
  assert.ok(!clinicalChecks(ref,{...e,accountContext:[]}).some(c => c.source.url.includes('/v/82/')));
});
