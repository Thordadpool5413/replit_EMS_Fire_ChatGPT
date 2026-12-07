import assert from 'node:assert/strict';
import test from 'node:test';
import type { Agency } from '../types';
import { publicAgencyProfilePayload, agencyIdentityTransportPayload } from '../../../api-server/src/lib/publicAgencyProfile';
import { registryClaims, hasConfirmedRegistryClaim } from './registryAccountLink';
import { matchedWorkspaceAgency, savedDepartmentRef } from './matchedWorkspaceFacts';
import { readPublicRegistryLinks } from '../../../../shared/registryIdentity.mjs';
import { applyAgencySourceRecordData, stripBrowserLocalAgencySourceData } from './agencySourceRecordStore';

const association = (overrides = {}) => ({
  id: 'private-review-id', sourceName: 'NERIS', sourceRecordId: 'FD12009171',
  sourceUrl: 'https://services5.arcgis.com/', decision: 'confirmed',
  matchBasis: 'PRIVATE_REVIEW_TEXT', decidedAt: '2026-11-29T00:00:00Z', decidedBy: 'PRIVATE_REVIEWER',
  sourceFields: { stateCode: 'FL', nerisId: 'FD12009171', internalNotes: 'PRIVATE_SOURCE_NOTE' },
  ...overrides,
});
const agency = (overrides = {}) => ({
  id: 'synthetic-only', name: 'Synthetic Fire Department', stateCode: 'FL',
  sourceRecordAssociations: [association()], fieldNotes: [{ text: 'PRIVATE_FIELD_NOTE' }],
  ...overrides,
}) as unknown as Agency;
const publicView = (a: Agency) => publicAgencyProfilePayload(a as unknown as Record<string, unknown>) as unknown as Agency;

test('anonymous source-only links survive actual API privacy projection and resolve to the same profile', () => {
  const original = agency(), projected = publicView(original);
  assert.deepEqual(registryClaims(projected).keys, registryClaims(original).keys);
  assert.deepEqual(savedDepartmentRef(projected), savedDepartmentRef(original));
  assert.equal(matchedWorkspaceAgency({ state: 'FL', source: 'neris', id: 'FD12009171' }, [projected])?.id, original.id);
  assert.equal(matchedWorkspaceAgency({ state: 'CA', source: 'neris', id: 'FD12009171' }, [projected]), undefined);
  for (const secret of ['PRIVATE_REVIEW_TEXT', 'PRIVATE_REVIEWER', 'PRIVATE_SOURCE_NOTE', 'PRIVATE_FIELD_NOTE', 'private-review-id']) {
    assert.ok(!JSON.stringify(projected).includes(secret));
  }
  assert.equal(projected.sourceRecordAssociations, undefined);
  assert.equal(projected.fieldNotes, undefined);
  assert.equal(hasConfirmedRegistryClaim(projected, 'NERIS:FD12009171'), true);
  assert.equal(original.sourceRecordAssociations?.[0].matchBasis, 'PRIVATE_REVIEW_TEXT');
});

test('bad, cross-state and conflicting reviews cannot become public identity confirmations', () => {
  for (const rows of [
    [association({ sourceUrl: 'https://untrusted.invalid/' })],
    [association({ sourceFields: { stateCode: 'CA', nerisId: 'FD12009171' } })],
    [association({ decidedAt: 'not-a-date' })],
    [association(), association({ sourceRecordId: 'FD12000001', sourceFields: { stateCode: 'FL', nerisId: 'FD12000001' } })],
    [association({ sourceName: 'NPPES', sourceUrl: 'https://npiregistry.cms.hhs.gov/', sourceRecordId: '1234567890', sourceFields: { stateCode: 'FL', npi: '1234567890' } })],
  ]) {
    const p = publicView(agency({ sourceRecordAssociations: rows }));
    assert.equal(p.publicRegistryLinks?.blocked, true);
    assert.deepEqual(p.publicRegistryLinks.keys, []);
    assert.equal(savedDepartmentRef(p), undefined);
  }
  const undecided = publicView(agency({ sourceRecordAssociations: [association({ decision: 'candidate' })] }));
  assert.equal(undecided.publicRegistryLinks, undefined);
});

test('server ignores forged projections on anonymous and authenticated transport paths', () => {
  const forged = { id: 'synthetic', stateCode: 'FL', publicRegistryLinks: { version: 1, stateCode: 'FL', keys: ['NERIS:FD12009171'], blocked: false } };
  assert.equal(publicAgencyProfilePayload(forged).publicRegistryLinks, undefined);
  assert.equal(agencyIdentityTransportPayload(forged).publicRegistryLinks, undefined);
  const wrongState = { ...forged, stateCode: 'CA' } as unknown as Agency;
  assert.deepEqual(registryClaims(wrongState).keys, []);
});

test('browser-local hydration does not erase server identities, but conflicting local confirmations still block joining', () => {
  const p = publicView(agency());
  const hydrated = applyAgencySourceRecordData(stripBrowserLocalAgencySourceData(p), { sourceRecordAssociations: [], sourceFacts: [] });
  assert.deepEqual(savedDepartmentRef(hydrated), savedDepartmentRef(p));
  const conflict = applyAgencySourceRecordData(p, { sourceRecordAssociations: [association({
    sourceRecordId: 'FD12000001', sourceFields: { stateCode: 'FL', nerisId: 'FD12000001' },
  })] as NonNullable<Agency['sourceRecordAssociations']>, sourceFacts: [] });
  assert.equal(savedDepartmentRef(conflict), undefined);
});

test('public state-license keys retain exact-state confirmation without revealing license review history', () => {
  const a = agency({
    stateCode: 'MA',
    sourceRecordAssociations: [association({
      sourceName: 'State EMS', sourceRecordId: 'MA:AMB-1234',
      sourceUrl: 'https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts',
      sourceFields: { stateCode: 'MA', stateAgencyId: 'AMB-1234', headquartersState: 'MA', identifierKind: 'license' },
    })],
  });
  const p = publicView(a);
  assert.equal(hasConfirmedRegistryClaim(p, 'STATE-EMS:MA:license:AMB-1234'), true);
  assert.equal(readPublicRegistryLinks({ ...p, stateCode: 'FL' }), undefined);
  assert.deepEqual(savedDepartmentRef(p), savedDepartmentRef(a));
});

test('a matching primary identity and confirmed association do not create a false conflict', () => {
  const p = publicView(agency({ registryIdentity: { sourceName: 'NERIS', identifier: 'FD12009171', stateCode: 'FL' } }));
  assert.equal(p.publicRegistryLinks?.blocked, false);
  assert.deepEqual(p.publicRegistryLinks.keys, ['NERIS:FD12009171']);
});
