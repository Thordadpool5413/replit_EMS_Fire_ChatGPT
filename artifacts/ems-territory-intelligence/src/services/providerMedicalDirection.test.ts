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
