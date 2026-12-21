import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildExactBillingIdentityLinks, type BillingIdentityCandidate } from './providerBillingIdentity';
import type { SourceDirectoryRecord } from './nationalSourceDirectory';

const provider: BillingIdentityCandidate = {
  profileKey: 'STATE-EMS:FL:license:503',
  stateCode: 'FL',
  identities: [{ name: 'Coastal Health Systems Of Brevard, Inc.', city: 'Rockledge', postalCode: '32955' }],
};
const nppes = (name: string, city: string, zip: string, state = 'FL', deactivated = '') =>
  ['nppes:1235103029', 'NPPES', name, state, city, zip, '', '', 'unassigned', deactivated, '', 'https://npiregistry.cms.hhs.gov/provider-view/1235103029'] as SourceDirectoryRecord;

test('exact unique organization, city, and ZIP can supply a billing NPI reference', () => {
  const links = buildExactBillingIdentityLinks([provider], [
    nppes('COASTAL HEALTH SYSTEMS OF BREVARD, INC.', 'ROCKLEDGE', '329554800'),
  ]);
  assert.deepEqual(links[provider.profileKey], {
    npi: '1235103029',
    sourceUrl: 'https://npiregistry.cms.hhs.gov/provider-view/1235103029',
    matchBasis: 'Exact organization name, city, and ZIP',
  });
});

test('Florida Brevard license 503 matches its exact NPPES organization identity', () => {
  const roster = JSON.parse(readFileSync(new URL('../../public/registry/state-ems/FL.json', import.meta.url), 'utf8'));
  const directory = JSON.parse(readFileSync(new URL('../../public/registry/national/FL.json', import.meta.url), 'utf8')) as SourceDirectoryRecord[];
  const license = roster.records.find((row: { identifier: string }) => row.identifier === '503');
  assert.ok(license);
  const links = buildExactBillingIdentityLinks([{
    profileKey: 'STATE-EMS:FL:license:503',
    stateCode: 'FL',
    identities: [{ name: license.name, city: license.city, postalCode: license.postalCode }],
  }], directory);
  assert.equal(links['STATE-EMS:FL:license:503']?.npi, '1235103029');
});

test('different state, city, name, ZIP, or a deactivated NPI cannot link', () => {
  for (const row of [
    nppes('COASTAL HEALTH SYSTEMS OF BREVARD, INC.', 'ROCKLEDGE', '329554800', 'GA'),
    nppes('COASTAL HEALTH SYSTEMS OF BREVARD, INC.', 'MELBOURNE', '329554800'),
    nppes('COASTAL HEALTH SYSTEMS OF BREVARD', 'ROCKLEDGE', '329554800'),
    nppes('COASTAL HEALTH SYSTEMS OF BREVARD, INC.', 'ROCKLEDGE', '329014800'),
    nppes('COASTAL HEALTH SYSTEMS OF BREVARD, INC.', 'ROCKLEDGE', '329554800', 'FL', '2026-01-01'),
  ]) {
    assert.deepEqual(buildExactBillingIdentityLinks([provider], [row]), {});
  }
});

test('missing ZIP and ambiguous or reused NPI matches remain unlinked', () => {
  const row = nppes('COASTAL HEALTH SYSTEMS OF BREVARD, INC.', 'ROCKLEDGE', '329554800');
  assert.deepEqual(buildExactBillingIdentityLinks([{
    ...provider, identities: [{ name: 'Coastal Health Systems Of Brevard, Inc.', city: 'Rockledge', postalCode: '' }],
  }], [row]), {});
  assert.deepEqual(buildExactBillingIdentityLinks([provider], [
    row,
    ['nppes:1235103028', 'NPPES', 'COASTAL HEALTH SYSTEMS OF BREVARD, INC.', 'FL', 'ROCKLEDGE', '329554800', '', '', 'unassigned', '', '', ''] as SourceDirectoryRecord,
  ]), {});
  assert.deepEqual(buildExactBillingIdentityLinks([
    provider,
    { ...provider, profileKey: 'STATE-EMS:FL:license:999' },
  ], [row]), {});
});

test('a second department with multiple possible NPIs still prevents reuse of one of those NPIs', () => {
  const row = nppes('COASTAL HEALTH SYSTEMS OF BREVARD, INC.', 'ROCKLEDGE', '329554800');
  const other = nppes('Separate billing identity', 'ROCKLEDGE', '32955');
  other[0] = 'nppes:1235103028';
  const ambiguous: BillingIdentityCandidate = {
    ...provider,
    profileKey: 'STATE-EMS:FL:license:999',
    identities: [...provider.identities, { name: 'Separate billing identity', city: 'Rockledge', postalCode: '32955' }],
  };
  assert.deepEqual(buildExactBillingIdentityLinks([provider, ambiguous], [row, other]), {});
});
