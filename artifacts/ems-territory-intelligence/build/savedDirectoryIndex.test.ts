import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Agency } from '../src/types';
import { buildSavedDirectoryIndex } from './savedDirectoryIndex';

test('saved and public scopes share the exact state edition without rewriting the registry', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'saved-directory-test-'));
  const runtime = globalThis as typeof globalThis & { __ATLAS_SAVED_DIRECTORY__?: unknown };
  const fire = (id: string, kind: string) => ({
    ref: { source: 'registry', state: 'FL', id: 'usfa:FL:' + id }, kind,
  });
  const license = { ref: { source: 'state-ems', state: 'FL', id: '99871' }, kind: 'fire' };
  const rows = [fire('00901', 'combined'), fire('00902', 'fire'), license];
  const unknown = { clinical: [], transport: [], observations: [], communityParamedicine: false, noMedicalReported: false, conflictingMedicalScope: false };
  const evidence = {
    ...unknown, clinical: ['BLS'], transport: ['Nontransport'],
    observations: [{ source: 'State EMS', original: 'BLS/N', url: 'https://example.org/', date: null,
      basis: 'state-roster', clinical: ['BLS'], transport: ['Nontransport'] }],
  };
  const edition = { schemaVersion: 1, state: 'FL', byRoute: {
    'registry/usfa:FL:00901': unknown, 'registry/usfa:FL:00902': unknown, 'state-ems/99871': evidence,
  } };
  try {
    await writeFile(path.join(root, 'FL.json'), JSON.stringify(rows));
    await writeFile(path.join(root, 'service-classification-FL.json'), JSON.stringify(edition));
    runtime.__ATLAS_SAVED_DIRECTORY__ = await buildSavedDirectoryIndex(root, ['FL']);
    const { savedDirectoryKind, savedDirectoryLabel, matchesAgencyScope, agencyScopeCounts } = await import('../src/utils/providerRecordTrust');
    const registry = (identifier: string, sourceName = 'USFA NFDR') => Object.freeze({
      id: identifier, name: 'Example Fire & Ambulance', stateCode: 'FL',
      registryIdentity: { sourceName, identifier, stateCode: 'FL', identifierKind: 'license' },
      agencyType: sourceName === 'State EMS' ? 'EMS organization (registry listing)' : 'Fire department (registry listing)',
      providerCategory: sourceName === 'State EMS' ? 'EMS' : 'FIRE',
    } as Agency);
    const combined = registry('00901'), fireOnly = registry('00902'), licensed = registry('99871', 'State EMS');
    assert.equal(savedDirectoryKind(combined), 'combined');
    assert.equal(savedDirectoryKind(fireOnly), 'fire');
    assert.equal(matchesAgencyScope(fireOnly, 'ems'), false);
    assert.equal(savedDirectoryKind(licensed), 'fire');
    assert.equal(matchesAgencyScope(licensed, 'ems'), true);
    assert.match(savedDirectoryLabel(licensed), /EMS reported/);
    assert.equal(licensed.providerCategory, 'EMS');
    assert.deepEqual(agencyScopeCounts([combined, fireOnly, licensed]), { all: 3, fire: 3, ems: 2 });
    assert.equal(savedDirectoryKind({ ...combined, agencyType: 'Municipal EMS' }), 'ems');
    assert.equal(savedDirectoryKind({ ...combined, providerCategory: 'EMS' }), 'ems');
    assert.equal(savedDirectoryKind({ ...combined, stateCode: 'GA' }), 'fire');
    const blocked = { ...combined, publicRegistryLinks: { version: 1, stateCode: 'FL', keys: [], blocked: true } };
    assert.equal(savedDirectoryKind(blocked), 'fire');
    await writeFile(path.join(root, 'service-classification-FL.json'), JSON.stringify({ ...edition, state: 'GA' }));
    await assert.rejects(buildSavedDirectoryIndex(root, ['FL']), /edition/);
  } finally {
    delete runtime.__ATLAS_SAVED_DIRECTORY__;
    await rm(root, { recursive: true, force: true });
  }
});

test('development can start before assembly, reject invalid editions, and apply the same index when ready', async () => {
  const { prepareDevelopmentDirectory } = await import('./savedDirectoryIndex');
  const { requestDevelopmentDirectory, directoryMembership } = await import('../src/services/directoryOrganization');
  const { agencyScopeCounts } = await import('../src/utils/providerRecordTrust');
  const agency = {
    id: 'VT-0001', stateCode: 'VT', agencyType: 'Fire department (registry listing)', providerCategory: 'FIRE',
    registryIdentity: { sourceName: 'USFA NFDR', identifier: '00900', stateCode: 'VT' },
  } as Agency;
  const index = { combined: { 'VT/FDID:VT:': ['00900'] }, fire: {}, ems: {}, fireWithEmsEvidence: {} };
  let resolve!: (result: typeof index) => void;
  const response = prepareDevelopmentDirectory(() => new Promise<typeof index>(done => { resolve = done; }));
  const original = globalThis.fetch;
  const expected = 'fixture';
  const signal = new AbortController().signal;
  try {
    const headers = { 'X-Provider-Catalog-Commit': expected };
    globalThis.fetch = async url => {
      assert.match(String(url), /data\/providers\/directory-organization\.json$/);
      const { status, body } = response();
      return new Response(body, { status, headers });
    };
    assert.equal(await requestDevelopmentDirectory(signal, expected), 'pending');
    assert.deepEqual(agencyScopeCounts([agency]), { all: 1, ems: 0, fire: 1 });
    resolve(index);
    await Promise.resolve();
    await assert.rejects(requestDevelopmentDirectory(signal, 'different'), /revision/);
    assert.equal(await requestDevelopmentDirectory(signal, expected), 'ready');
    assert.deepEqual(agencyScopeCounts([agency]), { all: 1, ems: 1, fire: 1 });
    globalThis.fetch = async () => new Response('unavailable', { status: 503, headers });
    await assert.rejects(requestDevelopmentDirectory(signal, expected), /unavailable/);
    globalThis.fetch = async () => Response.json({ ...index, ems: index.combined }, { headers });
    await assert.rejects(requestDevelopmentDirectory(signal, expected), /identifier/);
    assert.equal(directoryMembership('VT', 'FDID:VT:00900'), 'combined');
  } finally {
    globalThis.fetch = original;
  }
});
