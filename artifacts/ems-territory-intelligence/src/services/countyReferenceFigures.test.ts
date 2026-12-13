import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CountyHealthRecord } from '../types';
import { publishCountyReference, UNPUBLISHED_COUNTY_OPERATIONS } from './countyReferenceFigures';

const edition = {
  name: 'U.S. Census Bureau, 2020–2024 American Community Survey 5-Year Estimates',
  vintage: '2024 ACS 5-year',
  reportingPeriod: '2020–2024',
  tables: {
    populationAndAge: 'https://data.census.gov/table/ACSDT5Y2024.B01001',
    poverty: 'https://data.census.gov/table/ACSDT5Y2024.B17001',
    householdIncome: 'https://data.census.gov/table/ACSDT5Y2024.B19013',
  },
};

const county = (overrides: Partial<CountyHealthRecord> = {}): CountyHealthRecord => ({
  countyFips: '12001',
  countyName: 'Alachua County',
  stateCode: 'FL',
  stateName: 'Florida',
  countySeat: 'Gainesville',
  population: 184943,
  seniorPopPct: 24.3,
  medianIncome: 73943,
  povertyRatePct: 18.3,
  annualEmergencyTransports: 15165,
  annualCardiacArrestIncidents: 318,
  averageTransportMinutes: 18.3,
  primaryCathLabDistanceMiles: 16.1,
  activeEmsAgencies: 10,
  primaryZipCodes: ['32618', '32615'],
  acsCountyContext: {
    countyFips: '12001',
    population: 285492,
    population65Plus: 43680,
    povertyUniverse: 270000,
    populationBelowPoverty: 57240,
    medianHouseholdIncome: 61949,
  },
  ...overrides,
});

describe('publishCountyReference', () => {
  it('replaces formula county figures with Census ACS demographics', () => {
    const published = publishCountyReference(county(), edition);
    assert.equal(published.population, 285492);
    assert.equal(published.seniorPopPct, 15.3);
    assert.equal(published.povertyRatePct, 21.2);
    assert.equal(published.medianIncome, 61949);
    assert.equal(published.figureSources?.population?.source, edition.name);
    assert.equal(published.figureSources?.population?.sourceUrl, edition.tables.populationAndAge);
    assert.equal(published.figureSources?.medianIncome?.sourceUrl, edition.tables.householdIncome);
    assert.equal(published.figureSources?.povertyRatePct?.reportingPeriod, edition.reportingPeriod);
    assert.equal(published.figureSources?.seniorPopPct?.scope, 'Alachua County');
  });

  it('drops unsourced transports, cardiac arrests, time, cath-lab distance, and agency counts', () => {
    const published = publishCountyReference(county(), edition);
    assert.equal(published.annualEmergencyTransports, null);
    assert.equal(published.annualCardiacArrestIncidents, null);
    assert.equal(published.averageTransportMinutes, null);
    assert.equal(published.primaryCathLabDistanceMiles, null);
    assert.equal(published.activeEmsAgencies, null);
    assert.equal(published.figureSources?.annualEmergencyTransports, undefined);
    assert.match(UNPUBLISHED_COUNTY_OPERATIONS, /are not published/);
    assert.doesNotMatch(UNPUBLISHED_COUNTY_OPERATIONS, /No source mapped/);
  });

  it('keeps an operational figure that already names a source', () => {
    const published = publishCountyReference(county({
      figureSources: {
        annualEmergencyTransports: {
          source: 'County EMS annual report',
          sourceUrl: 'https://example.org/ems',
        },
      },
    }), edition);
    assert.equal(published.annualEmergencyTransports, 15165);
    assert.equal(published.figureSources?.annualEmergencyTransports?.source, 'County EMS annual report');
    assert.equal(published.annualCardiacArrestIncidents, null);
  });

  it('leaves a missing ACS income blank instead of the packed formula', () => {
    const packed = county();
    packed.acsCountyContext = { ...packed.acsCountyContext!, medianHouseholdIncome: null };
    const published = publishCountyReference(packed, edition);
    assert.equal(published.medianIncome, null);
    assert.equal(published.figureSources?.medianIncome, undefined);
    assert.equal(published.population, 285492);
  });

  it('does not apply another county’s ACS row', () => {
    const packed = county();
    packed.acsCountyContext = { ...packed.acsCountyContext!, countyFips: '12009', population: 632780 };
    const published = publishCountyReference(packed, edition);
    assert.equal(published.population, null);
    assert.equal(published.figureSources?.population, undefined);
  });
});
