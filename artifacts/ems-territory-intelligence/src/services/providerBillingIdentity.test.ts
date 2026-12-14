import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildExactBillingIdentityLinks, buildExactFirePracticeBillingLinks, type BillingIdentityCandidate } from './providerBillingIdentity';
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


import type {SnapshotLocation} from './nationalLocationSnapshot';
test('original WV and UT practice sites corroborate billing-only institution aliases, never geography or account merges',()=>{
 for(const [state,target,npi] of [['WV','FDID:WV:25105','1801892013'],['UT','FDID:UT:53004','1710289830']]){
  const rows=JSON.parse(readFileSync(new URL('../../public/registry/national/'+state+'.json',import.meta.url),'utf8')) as SourceDirectoryRecord[];
  const locations=JSON.parse(readFileSync(new URL('../../public/registry/locations/'+state+'.json',import.meta.url),'utf8')) as SnapshotLocation[];
  const originals=new Map(locations.map(loc=>[loc.key,loc]));
  const selected=rows.filter(row=>row[0]==='usfa:'+target.slice(5)||row[0]==='nppes:'+npi);
  assert.equal(selected.length,2);
  const ground=new Set([npi]),eligible=new Set([target]),none=new Set<string>();
  const run=(raw:SourceDirectoryRecord[]=selected,locs=originals,qualified=ground,blockedTargets=none,blockedNpis=none)=>
   buildExactFirePracticeBillingLinks(state,raw,locs,qualified,eligible,blockedTargets,blockedNpis);
  assert.equal(run()[target]?.npi,npi);
  assert.deepEqual(run(selected,originals,none),{});
  assert.deepEqual(run(selected,originals,ground,eligible),{});
  assert.deepEqual(run(selected,originals,ground,none,ground),{});
  const original=originals.get('NPI:'+npi)!;
  const different=new Map(originals);different.set(original.key,{...original,address:{...original.address!,street:'999 Different Street'}});
  assert.deepEqual(run(selected,different),{});
  const wrongCounty=new Map(originals);wrongCounty.set(original.key,{...original,countyFips:'99999'});
  assert.deepEqual(run(selected,wrongCounty),{});
  const other='NPI:1235103029',duplicated=new Map(originals);duplicated.set(other,{...original,key:other});
  const copied=[...selected.find(r=>r[1]==='NPPES')!] as SourceDirectoryRecord;copied[0]='nppes:1235103029';
  assert.deepEqual(run([...selected,copied],duplicated),{});
 }
});
