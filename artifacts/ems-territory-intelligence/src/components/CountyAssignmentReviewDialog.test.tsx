import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Agency } from '../types';
import type { CountyAssignmentReviewRecord } from '../utils/countyEquipmentRecords';
import { CountyAssignmentReviewDialog } from './CountyAssignmentReviewDialog';

const agency = {
  id: 'review-agency',
  name: 'Sample EMS',
  state: 'Florida',
  stateCode: 'FL',
  city: 'Sample Town',
  address: '15 Main Street',
  zipCode: '32000',
  county: 'Unknown county',
  countyFips: '',
  sourceCountyName: 'Original county label',
  geographicLinks: [
    { relationship: 'serves', level: 'county', label: 'Hillsborough County', sourceGeographyId: '12057', matchBasis: 'source-id', sourceName: 'Service agreement', sourceUrl: 'https://example.gov/service-area' },
  ],
  registryIdentity: {
    sourceName: 'NPPES',
    identifier: '1234567890',
    stateCode: 'FL',
    name: 'Sample EMS',
    city: 'Sample Town',
    countyName: 'Original county label',
    sourceUrl: 'https://npiregistry.cms.hhs.gov/registry/provider-view/1234567890',
    sourceDate: '2026-06-01',
    retrievedAt: '2026-06-02',
  },
} as unknown as Agency;

const records: CountyAssignmentReviewRecord[] = [{
  agencyId: agency.id,
  agencyName: agency.name,
  stateCode: 'FL',
  issue: 'missing-county',
  agencies: [agency],
  candidateCounties: [],
}];

test('review dialog presents original location, source evidence, and separate service-area context', () => {
  const html = renderToStaticMarkup(
    <CountyAssignmentReviewDialog
      open
      onClose={() => undefined}
      records={records}
      counties={[
        { stateCode: 'FL', countyFips: '12005', countyName: 'Bay County' },
        { stateCode: 'TX', countyFips: '48001', countyName: 'Anderson County' },
      ]}
      states={[{ code: 'FL', state: 'Florida' }, { code: 'TX', state: 'Texas' }]}
      onConfirm={async () => undefined}
    />,
  );
  assert.match(html, /Review unresolved agency locations/);
  assert.match(html, /Original county label/);
  assert.match(html, /15 Main Street/);
  assert.match(html, /NPPES/);
  assert.match(html, /1234567890/);
  assert.match(html, /Service-area geography · context only, not used for county assignment/);
  assert.match(html, /Confirm primary county/);
  assert.match(html, /Bay County · 12005/);
  assert.doesNotMatch(html, /Anderson County · 48001/);
});
