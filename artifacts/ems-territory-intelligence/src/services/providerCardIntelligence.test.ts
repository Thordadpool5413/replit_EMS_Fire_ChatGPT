import assert from 'node:assert/strict';
import test from 'node:test';
import { findProviderEvidence } from '../data/providerProfileEvidence';
import type { Agency } from '../types';
import { buildProviderCardFacts, providerCallQuestions } from './providerCardIntelligence';

test('card keeps Flagler equipment, funding and compatibility evidence separate', () => {
  const evidence = findProviderEvidence('FDID:FL:61091', 'Flagler County Fire Rescue');
  const facts = buildProviderCardFacts(evidence);
  assert.deepEqual(facts.equipment.slice(0, 3).map(({ value, status }) => [value, status]), [
    ['County public-access AED program', 'In service reported'],
    ['22 · Requested quantity', 'Proposed purchase'],
    ['15 · Reported replacement quantity', 'Documented historically'],
  ]);
  assert.equal(facts.funding[0].value, '$46,268');
  assert.equal(facts.funding[0].status, 'Requested');
  assert.equal(facts.operations[0].value, '14,138');
  assert.match(providerCallQuestions(evidence)[0], /pads and connectors/);
});

test('card shows department outcomes with their reporting period and cohort', () => {
  const evidence = findProviderEvidence('FDID:FL:10151', 'Coral Springs-Parkland Fire Department');
  const facts = buildProviderCardFacts(evidence);
  const rosc = facts.quality.find(item => item.label.includes('ROSC'));
  assert.equal(rosc?.value, '30%');
  assert.equal(rosc?.source.date, 'FY2025');
  assert.match(rosc?.detail ?? '', /100 cardiac arrests/);
  assert.match(providerCallQuestions(evidence)[0], /review CPR events/);
});

test('saved cards exclude estimates, geographic aggregates and values without agency evidence', () => {
  const agency = {
    utsteinSurvivalRate: 20, bystanderCPRRate: 0, annualCallVolume: 100,
    annual911Transports: 400, stationsCount: 0,
    installedFleet: { defibBrand: 'Example model' },
    factEvidence: {
      clinicalOutcomes: { sourceName: 'County aggregate', sourceRecordId: 'county-001', sourceUrl: 'https://example.org/report', geographicLevel: 'county' },
      annualEmergencyVolume: { sourceName: 'Volume model', sourceRecordId: 'm-1', sourceKind: 'logic', note: 'estimated by population' },
      stationCount: { sourceName: 'Agency annual report', sourceRecordId: 'agency-001', sourceUrl: 'https://example.org/agency', reportingPeriod: '2025' },
    },
  } as unknown as Agency;
  const facts = buildProviderCardFacts(undefined, agency);
  assert.deepEqual(facts.quality, []);
  assert.deepEqual(facts.equipment, []);
  assert.deepEqual(facts.operations.map(({ label, value, source }) => [label, value, source.date]), [['Stations', '0', '2025']]);
});

test('card exposes each source-specific station directory without summing distinct editions',()=>{
  const source={label:'Station directory fixture',date:'2025',url:'https://example.test/2025'};
  const a={source,stations:[{name:'Station fixture',number:'1',category:'Department' as const,address:'Test address'}]};
  const b={source:{...source,date:'2026',url:'https://example.test/2026'},stations:[...a.stations,{name:'Additional fixture',number:'2',category:'Shared' as const,address:'Second address'}]};
  const facts=buildProviderCardFacts({registryKey:'FDID:ZZ:TEST',registryName:'Fixture',stationDirectory:a,stationDirectories:[a,b]});
  assert.deepEqual(facts.operations.filter(x=>x.label==='Locations in department directory').map(x=>[x.value,x.source.date]),[['1','2025'],['2','2026']]);
});

test('reported service capability and funding terms retain their own scope and precision', () => {
  const source = {label:'Department', date:'2025-04-05', url:'https://example.org/report'};
  const funding = {title:'Program', status:'De-obligation' as const, amount:-10.25, basis:'Change only',
    publishedOn:'2025-01-02', awardedOn:'2024-06-01', projectTotal:0, localMatch:0, source};
  const evidence = {registryKey:'test', registryName:'Test', funding:[funding],
    serviceCapabilities:[{label:'Reported EMS capability',value:'BLS',source}]};
  const facts = buildProviderCardFacts(evidence);
  assert.deepEqual(facts.operations, evidence.serviceCapabilities);
  assert.equal(facts.funding[0].value,'-$10.25');
  assert.match(facts.funding[0].detail!,/Published 2025-01-02.*Awarded 2024-06-01.*Local match \$0.*Project total \$0/);
  assert.equal(facts.equipment.length,0);
  assert.ok(providerCallQuestions(evidence).some(q=>q.includes('nontransport')));
  for(const row of [funding,{...funding,status:'Awarded' as const,supersededBy:['later']}]){
    assert.ok(!providerCallQuestions({...evidence,funding:[row]}).some(q=>q.includes('Has the purchase')));
  }
  assert.ok(providerCallQuestions({...evidence,funding:[{...funding,status:'Requested'}]}).some(q=>q.includes('Has the purchase')));
});
