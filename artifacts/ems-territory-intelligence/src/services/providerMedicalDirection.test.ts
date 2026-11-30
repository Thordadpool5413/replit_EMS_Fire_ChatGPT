import assert from 'node:assert/strict';
import test from 'node:test';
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
  assert.equal(findProviderEvidenceByConfirmedKeys(['FDID:FL:19052'])?.medicalOversight, undefined);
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
