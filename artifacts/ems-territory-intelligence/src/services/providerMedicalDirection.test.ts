import assert from 'node:assert/strict';
import test from 'node:test';
import floridaMqaBatch from '../data/providerFloridaMqaBatch.json';
import { findProviderEvidenceByConfirmedKeys } from '../data/providerProfileEvidence';
import { departmentAliases, profileSourceKey } from './departmentIdentity';
import { reconcileProviderEvidence } from './reconcileProviderEvidence';

test('medical oversight attaches to the existing Florida departments and excludes neighboring providers', () => {
  const pairs = [
    ['FDID:FL:11062', 'STATE-EMS:FL:license:101', '1699086843'],
    ['FDID:FL:19182', 'STATE-EMS:FL:license:501', '1437260791'],
    ['FDID:FL:19012', 'STATE-EMS:FL:license:516', '1437260791'],
  ];
  for (const [key, credential, npi] of pairs) {
    const aliases = departmentAliases('FL', key);
    assert.ok(aliases.includes(credential));
    const evidence = findProviderEvidenceByConfirmedKeys([key, ...aliases]);
    assert.equal(evidence?.registryKey, key);
    const records = evidence?.medicalOversight;
    assert.equal(records?.length, 1);
    assert.equal(records?.[0].person.npi, npi);
    assert.equal(reconcileProviderEvidence([evidence!, evidence!])?.medicalOversight?.length, 1);
  }
  assert.equal(findProviderEvidenceByConfirmedKeys(['FDID:FL:19011'])?.medicalOversight, undefined);
});

test('Austin clinical actuals preserve fiscal periods and unknown denominators independently of oversight', () => {
  const key = profileSourceKey({ state: 'TX', source: 'regional-ems', id: 'TX-DSHS:license:227007' });
  const evidence = findProviderEvidenceByConfirmedKeys([key]);
  assert.equal(evidence?.medicalOversight?.[0].scope, 'Austin and Travis County EMS system');
  assert.equal(evidence?.medicalOversight?.[0].reportedEffectiveOn, undefined);
  const metrics = evidence?.quality ?? [];
  assert.deepEqual(metrics.map(row => [row.reportingPeriod, row.value]), [['FY2024', 28.6], ['FY2025', 29.2], ['FY2024', 49], ['FY2025', 51]]);
  for (const { clinicalObservation } of metrics) {
    assert.equal(clinicalObservation?.scope, 'provider');
    assert.equal(clinicalObservation?.numerator, null);
    assert.equal(clinicalObservation?.denominator, null);
  }
  assert.deepEqual(metrics.map(row => row.clinicalObservation?.kind), ['outcome', 'outcome', 'process', 'process']);
});

test('Florida expansion preserves operating routes and allows state license corroboration without an NPI', () => {
  for (const [key, id, npi] of [
    ['FDID:FL:52021', '201', '1477013555'],
    ['STATE-EMS:FL:license:304', '304', '1164429874'],
    ['STATE-EMS:FL:license:401', '401', '1780828988'],
    ['FDID:FL:18022', '3611', '1255354973'],
    ['STATE-EMS:FL:license:803', '803', '1376565606'],
    ['STATE-EMS:FL:license:10021', '10021', '1629166137'],
    ['FDID:FL:07072', '4803', undefined],
  ] as const) {
    const credential = 'STATE-EMS:FL:license:' + id;
    const aliases = departmentAliases('FL', key);
    assert.ok(key === credential || aliases.includes(credential));
    const [relationship] = findProviderEvidenceByConfirmedKeys([key, ...aliases])?.medicalOversight ?? [];
    assert.equal(relationship?.scope, 'Provider license ' + id);
    assert.equal(relationship.person.npi, npi);
    assert.match(relationship.person.license, /^FL ME[0-9]+$/);
  }
});

test('the Florida MQA batch binds every qualified service credential to one existing provider route', () => {
  const ids = new Set<string>();
  for (const row of floridaMqaBatch.records) {
    const source = 'STATE-EMS:FL:license:' + row.providerLicense;
    assert.ok(row.registryKey === source || departmentAliases('FL', row.registryKey).includes(source));
    assert.ok(!ids.has(source));
    ids.add(source);
    const evidence = findProviderEvidenceByConfirmedKeys([row.registryKey, ...departmentAliases('FL', row.registryKey)]);
    assert.equal(evidence?.registryKey, row.registryKey);
    const relationship = evidence.medicalOversight?.find(item => item.scope === 'Provider license ' + row.providerLicense);
    assert.ok(relationship);
    assert.equal(relationship.person.license, 'FL ' + row.physicianLicense);
    assert.equal(relationship.person.npi, row.npi ?? undefined);
    assert.equal(relationship.reportedEffectiveOn, row.reportedEffectiveOn);
    const board = new URL(relationship.corroboration[0].url);
    assert.equal(board.searchParams.get('LicInd'), String(row.boardRecord));
    assert.equal(board.searchParams.get('ProCde'), String(row.boardProfession));
  }
  assert.equal(ids.size, floridaMqaBatch.counts.acceptedRelationships);
  const boca = findProviderEvidenceByConfirmedKeys(['STATE-EMS:FL:license:5003']);
  const bonita = findProviderEvidenceByConfirmedKeys(['STATE-EMS:FL:license:3606']);
  assert.equal(boca?.medicalOversight?.[0].person.name, 'Jeniel Parmar, MD');
  assert.equal(bonita?.medicalOversight?.[0].person.license, 'FL OS13845');
  assert.equal(findProviderEvidenceByConfirmedKeys(['STATE-EMS:FL:license:5220'])?.medicalOversight, undefined);
});

test('DC clinical measures retain provider scope and actual values without importing targets or other cohorts', () => {
  const evidence = findProviderEvidenceByConfirmedKeys(['FDID:DC:11001']);
  const observations = evidence?.quality?.filter(row => row.clinicalObservation) ?? [];
  assert.deepEqual(observations.map(row => row.value), [8.73, 36.5]);
  assert.deepEqual(observations.map(row => row.clinicalObservation?.kind), ['outcome', 'process']);
  for (const row of observations) {
    assert.equal(row.reportingPeriod, 'FY2025');
    assert.equal(row.clinicalObservation?.scope, 'provider');
    assert.equal(row.clinicalObservation?.denominator, null);
  }
});
