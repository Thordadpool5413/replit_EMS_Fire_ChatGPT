import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CountyFigureSourceDetails } from './CountyFigureSourceDetails';

test('all eight county figures remain visible without disclosures, including zeroes', () => {
  const html = renderToStaticMarkup(<CountyFigureSourceDetails countyFips="12001" record={{
    population: 0, averageTransportMinutes: 0, annualCardiacArrestIncidents: 0,
    annualEmergencyTransports: 0, seniorPopPct: 0, medianIncome: 0, povertyRatePct: 0,
    primaryCathLabDistanceMiles: 0,
  }} />);
  assert.equal((html.match(/data-figure-key=/g) ?? []).length, 8);
  assert(!html.includes('<details'));
  assert(!html.includes('Not reported'));
  assert(!html.includes('Source details are not attached'));
  assert(html.includes('county FIPS 12001'));
});

test('source, vintage, scope and reporting period remain associated with their figure', () => {
  const html = renderToStaticMarkup(<CountyFigureSourceDetails countyFips="12001" sources={{
    population: { source: 'Population reference', sourceUrl: 'https://example.org/county', vintage: '2025',
      scope: 'County equivalent', reportingPeriod: 'Calendar year 2024' },
    povertyRatePct: { source: 'Poverty reference', sourceUrl: 'javascript:alert(1)' },
  }} />);
  for (const text of ['Population reference', 'https://example.org/county', '2025', 'County equivalent', 'Calendar year 2024', 'Poverty reference']) {
    assert(html.includes(text), `Missing source metadata: ${text}`);
  }
  assert(!html.includes('href="javascript:'));
  assert(html.includes('Population'));
  assert(!html.includes('<details'));
});

test('summary metrics can be shown above without duplicating their values in details', () => {
  const html = renderToStaticMarkup(<CountyFigureSourceDetails countyFips="12001" record={{ population: 123456,
    annualEmergencyTransports: 1500 }} omitValuesFor={['population', 'averageTransportMinutes', 'annualCardiacArrestIncidents']} />);
  assert.equal((html.match(/data-figure-key=/g) ?? []).length, 5);
  assert(!html.includes('123,456'));
  assert(html.includes('1,500'));
  assert(html.includes('Not reported'));
});

test('directory cards can suppress only general explanations without hiding source metadata', () => {
  const html = renderToStaticMarkup(<CountyFigureSourceDetails countyFips="12001" showValues={false} showGeneralNotes={false}
    sources={{ population: { source: 'County population record', sourceUrl: 'https://example.org/population',
      vintage: '2025', scope: 'County', reportingPeriod: '2024' } }} />);
  for (const value of ['County population record', 'https://example.org/population', '2025', 'County', '2024']) {
    assert(html.includes(value), `Source information lost: ${value}`);
  }
  assert(!html.includes('data standard'));
  assert(!html.includes('does not establish'));
  assert(!html.includes('<details'));
});

test('empty source footers are omitted without duplicating the figures above', () => {
  const html = renderToStaticMarkup(<CountyFigureSourceDetails countyFips="12001" showValues={false} showGeneralNotes={false} record={{population: 123456}} />);
  assert.equal(html, '');
});

test('brief variant leads with census figures and omits unsourced operations', () => {
  const html = renderToStaticMarkup(<CountyFigureSourceDetails countyFips="12001" variant="brief" showGeneralNotes={false}
    record={{ population: 285492, seniorPopPct: 15.3, medianIncome: 61949, povertyRatePct: 21.2,
      annualEmergencyTransports: 15165, annualCardiacArrestIncidents: 318, averageTransportMinutes: 18.3,
      primaryCathLabDistanceMiles: 16.1 }}
    sources={{ population: { source: 'Census ACS', vintage: '2024' } }} />);
  assert.equal((html.match(/data-figure-key=/g) ?? []).length, 4);
  const pos = (k: string) => html.indexOf(`data-figure-key="${k}"`);
  assert(pos('population') < pos('seniorPopPct') && pos('seniorPopPct') < pos('medianIncome'));
  assert(pos('medianIncome') < pos('povertyRatePct'));
  assert(html.includes('285,492') && html.includes('15.3') && html.includes('61,949') && html.includes('21.2'));
  assert(!html.includes('15,165') && !html.includes('318') && !html.includes('18.3') && !html.includes('16.1'));
  assert(html.includes('are not published'));
  assert(!html.includes('No source mapped'));
  assert(html.includes('Census ACS') && html.includes('2024'));
  assert(!html.includes('Not provided'));
  assert(!html.includes('<table'));
});

test('brief variant keeps a sourced operational figure, including an explicit blank', () => {
  const html = renderToStaticMarkup(<CountyFigureSourceDetails countyFips="12001" variant="brief" showGeneralNotes={false}
    record={{ population: 10, annualEmergencyTransports: 0, averageTransportMinutes: null, annualCardiacArrestIncidents: 312 }}
    sources={{
      annualEmergencyTransports: { source: 'County EMS report', sourceUrl: 'https://example.org/ems' },
      averageTransportMinutes: { source: 'County time study' },
    }} />);
  assert(html.includes('data-figure-key="annualEmergencyTransports"'));
  assert(html.includes('data-figure-key="averageTransportMinutes"'));
  assert(html.includes('Not reported'));
  assert(html.includes('County EMS report'));
  assert(!html.includes('data-figure-key="annualCardiacArrestIncidents"'));
  assert(!html.includes('are not published'));
});

test('brief values and citations can be rendered as separate visual sections', () => {
  const sources = { population: { source: 'Census ACS', vintage: '2023' } };
  const values = renderToStaticMarkup(<CountyFigureSourceDetails countyFips="12001" variant="brief"
    record={{ population: 278468 }} sources={sources} showGeneralNotes={false} showCitations={false} />);
  const citations = renderToStaticMarkup(<CountyFigureSourceDetails countyFips="12001" variant="brief"
    record={{ population: 278468 }} sources={sources} showValues={false} showGeneralNotes={false} />);

  assert.match(values, /278,468/);
  assert.doesNotMatch(values, /Census ACS|cfs-cites/);
  assert.match(citations, /Census ACS/);
  assert.doesNotMatch(citations, /278,468|data-figure-key=/);
});
