import assert from 'node:assert/strict';
import test from 'node:test';
import { departmentCouncilRecords } from '../data/departmentCouncilRecords';
import { expandedProviderRecords } from '../data/providerSourceExpansion';

test('Fairfax neurologic status describes the same survivors as the discharge measure', () => {
  const metrics = expandedProviderRecords.find(row => row.registryKey === 'FDID:VA:05900')!.quality!;
  const status = metrics.find(m => m.clinicalObservation?.measureId === 'fairfax-2023-utstein-survivors-cpc-1-2')!;
  const survival = metrics.find(m => m.clinicalObservation?.measureId === 'fairfax-2023-discharge')!;
  assert.equal(status.source.url, survival.source.url);
  assert.equal(status.reportingPeriod, 'CY2023');
  assert.equal(status.reportingPeriod, survival.reportingPeriod);
  assert.equal(status.value, 28);
  assert.equal(status.format, undefined);
  assert.equal(status.clinicalObservation?.numerator, 28);
  assert.equal(status.clinicalObservation?.denominator, survival.clinicalObservation?.numerator);
  assert.equal(survival.clinicalObservation?.denominator, 61);
  assert.match(status.clinicalObservation!.cohort, /survivors/i);
});

test('Lauderhill arrest volume stays separate from ROSC eligibility and counts', () => {
  const metrics = departmentCouncilRecords.find(row => row.registryKey === 'FDID:FL:10062')!.quality!;
  const arrests = metrics.find(m => m.label === 'Reported cardiac arrests')!;
  const rate = metrics.find(m => m.clinicalObservation?.measureId === 'lauderhill-2021-22-rosc')!;
  assert.equal(arrests.source.url, rate.source.url);
  assert.equal(arrests.reportingPeriod, rate.reportingPeriod);
  assert.equal(arrests.value, 107);
  assert.equal(arrests.clinicalObservation, undefined);
  assert.equal(rate.value, 23);
  assert.equal(rate.clinicalObservation?.numerator, null);
  assert.equal(rate.clinicalObservation?.denominator, null);
});
