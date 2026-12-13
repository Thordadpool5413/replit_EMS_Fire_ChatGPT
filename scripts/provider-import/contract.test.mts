import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  assertDevelopment, assertReview, digest, verifyHashes, executeBatches, classifyBatch,
  type Review, type Metadata, type ImportStore,
} from './contract.mjs';
import { createSourceNativeAgency } from '../../artifacts/ems-territory-intelligence/src/services/sourceNativeAgency';
import type { Agency } from '../../artifacts/ems-territory-intelligence/src/types';
import { publicAgencyProfilePayload } from '../../artifacts/api-server/src/lib/publicAgencyProfile';
import { requireAgencyWorkspace } from '../../artifacts/api-server/src/middlewares/agencyWorkspaceAccess';

function profile(n: number): Agency {
  return createSourceNativeAgency({
    sourceName: 'USFA NFDR', identifier: String(n + 10000), stateCode: 'FL',
    name: `Test Fire Department ${n}`, city: 'Fixture City', countyFips: '12009', countyName: 'Brevard',
    countyAssignmentBasis: 'source-county', sourceUrl: 'https://apps.usfa.fema.gov/registry/search',
    retrievedAt: '2026-11-30', sourceDate: '2026-11-17',
  }, []);
}
const metadata = (p: Agency): Metadata => structuredClone(p) as unknown as Metadata;
const fp = 'a'.repeat(32);
const env = { REPL_ID: 'fixture', REPLIT_DEV_DOMAIN: 'fixture.replit.dev' };
const review: Review = {
  schemaVersion: 1, environment: 'development', targetFingerprint: fp, createdAt: '2026-11-30T00:00:00Z',
  sourceHashes: {}, payloadHash: 'b'.repeat(64), sourceProfiles: 1, eligible: 1, holds: 0, duplicates: 0,
  reasons: {}, existingMetadataHash: 'c'.repeat(64),
};

test('requires explicit development, managed preview and no deployment runtime', () => {
  assert.doesNotThrow(() => assertDevelopment(env, 'development', 'https://fixture.replit.dev/'));
  // The platform environment is NOT an app production/development selector.
  assert.doesNotThrow(() => assertDevelopment({ ...env, REPLIT_ENVIRONMENT: 'platform-value' }, 'development', 'https://fixture.replit.dev/'));
  for (const e of [{ ...env, REPLIT_DEPLOYMENT: '1' }, { ...env, NODE_ENV: 'production' }, {}])
    assert.throws(() => assertDevelopment(e, 'development', 'https://fixture.replit.dev/'));
  for (const origin of ['https://other.replit.dev', 'http://fixture.replit.dev', 'https://fixture.replit.dev/path', 'https://fixture.replit.dev/?x=y'])
    assert.throws(() => assertDevelopment(env, 'development', origin));
  assert.throws(() => assertDevelopment(env, 'production', 'https://fixture.replit.dev/'));
});

test('review confirmation binds target, expiration and content', () => {
  const now = Date.parse(review.createdAt);
  assert.doesNotThrow(() => assertReview(review, digest(JSON.stringify(review)), fp, now));
  assert.throws(() => assertReview(review, digest(JSON.stringify(review)), 'b'.repeat(32), now));
  assert.throws(() => assertReview(review, 'b'.repeat(64), fp, now));
  assert.throws(() => assertReview(review, digest(JSON.stringify(review)), fp, now + 3_600_001));
  assert.throws(() => assertReview(review, digest(JSON.stringify(review)), fp, now - 1));
});

test('changed or escaping assets fail closed', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'atlas-import-fixtures-'));
  try {
    const hashes: Record<string, string> = {};
    for (let n = 0; n < 51; n++) {
      await writeFile(path.join(root, `${n}.json`), '{}');
      hashes[`${n}.json`] = digest('{}');
    }
    await verifyHashes(root, hashes);
    await writeFile(path.join(root, '0.json'), '{"changed":true}');
    await assert.rejects(verifyHashes(root, hashes), /Source changed/);
    await assert.rejects(verifyHashes(root, { ...hashes, '../escape.json': digest('{}') }));
  } finally { await rm(root, { recursive: true }); }
});

test('hidden claims and same-name/city collisions are held, same native ID retries skip', () => {
  const a = profile(1), b = profile(2);
  const hidden = { ...metadata(a), dataProvenanceTier: 'generated_prospect' };
  assert.equal(classifyBatch([a], [hidden]).skipped.length, 1);
  assert.equal(classifyBatch([{ ...a, id: 'other-id' }], [hidden]).held.length, 1);
  assert.equal(classifyBatch([{ ...b, name: a.name }], [metadata(a)]).held.length, 1);
  assert.equal(classifyBatch([{ ...b, id: a.id }], [metadata(a)]).held.length, 1);
  assert.equal(classifyBatch([a, { ...b, name: a.name }], []).held.length, 1);
  assert.equal(classifyBatch([a, { ...b, name: a.name }, b], []).insert.length, 2, 'A failed reservation must not consume the rejected identity.');
});

class FixtureStore implements ImportStore {
  rows: Metadata[] = [];
  failInsert = false;
  transactionCount = 0;
  private tail: Promise<unknown> = Promise.resolve();
  transaction<T>(callback: Parameters<ImportStore['transaction']>[0]): Promise<T> {
    const run = this.tail.then(async () => {
      this.transactionCount++;
      let staged = structuredClone(this.rows);
      const result = await callback({
        metadata: async () => structuredClone(staged),
        insert: async profiles => {
          staged.push(...profiles.map(metadata));
          if (this.failInsert) throw Error('Fixture insert failure');
          return profiles.map(p => p.id);
        },
      });
      this.rows = staged;
      return result as T;
    });
    this.tail = run.catch(() => {});
    return run;
  }
}

const execute = (store: FixtureStore, profiles: Agency[], extra = {}) => executeBatches({
  profiles, store, runId: 'fixture', beforeBatch: async () => {}, ledger: async () => {}, ...extra,
});

test('atomic failure leaves no partial batch and retry preserves existing history', async () => {
  const store = new FixtureStore(), a = profile(1);
  store.rows = [{ ...metadata(a), fieldNotes: ['private fixture history'], _revision: 7 }];
  const before = JSON.stringify(store.rows);
  store.failInsert = true;
  await assert.rejects(execute(store, [a, profile(2)]), /Fixture insert failure/);
  assert.equal(JSON.stringify(store.rows), before);
  store.failInsert = false;
  assert.deepEqual(await execute(store, [a, profile(2)]), { inserted: 1, skipped: 1, held: 0 });
  assert.deepEqual(store.rows[0].fieldNotes, ['private fixture history']);
  assert.equal(store.rows[0]._revision, 7);
  assert.deepEqual(await execute(store, [a, profile(2)]), { inserted: 0, skipped: 2, held: 0 });
});

test('competing imports serialize, recheck claims, and do not duplicate records', async () => {
  const store = new FixtureStore();
  const results = await Promise.all([execute(store, [profile(1)]), execute(store, [profile(1)])]);
  assert.equal(results.reduce((n, r) => n + r.inserted, 0), 1);
  assert.equal(results.reduce((n, r) => n + r.skipped, 0), 1);
  assert.equal(store.rows.length, 1);
});

test('a failed ledger append is recoverable without replaying committed writes', async () => {
  const store = new FixtureStore();
  await assert.rejects(execute(store, [profile(1)], { ledger: async () => { throw Error('disk full'); } }));
  assert.equal(store.rows.length, 1);
  assert.deepEqual(await execute(store, [profile(1)]), { inserted: 0, skipped: 1, held: 0 });
});

test('stale source fails before any transaction and bounded batches persist independently', async () => {
  const store = new FixtureStore();
  await assert.rejects(execute(store, [profile(1)], { beforeBatch: async () => { throw Error('stale source'); } }));
  assert.equal(store.transactionCount, 0);
  let calls = 0;
  await assert.rejects(execute(store, Array.from({ length: 251 }, (_, n) => profile(n)), {
    beforeBatch: async () => { if (++calls === 2) throw Error('stale source'); },
  }));
  assert.equal(store.rows.length, 250);
  assert.deepEqual(await execute(store, Array.from({ length: 251 }, (_, n) => profile(n))), { inserted: 1, skipped: 250, held: 0 });
});

test('unexpected insert receipts roll back; duplicate selected IDs fail before writes', async () => {
  const store = new FixtureStore();
  const bad: ImportStore = { transaction: callback => callback({ metadata: async () => [], insert: async () => [] }) };
  await assert.rejects(executeBatches({ profiles: [profile(1)], store: bad, runId: 'x', beforeBatch: async () => {}, ledger: async () => {} }), /Concurrent collision/);
  await assert.rejects(execute(store, [profile(1), profile(1)]));
  assert.equal(store.rows.length, 0);
});

test('public projection retains source identity without private history; anonymous writes remain rejected', () => {
  const p = profile(1);
  const publicView = publicAgencyProfilePayload({ ...p, fieldNotes: ['private'], followUpTasks: [{ title: 'private' }], _administrativeImport: { runId: 'private' } });
  assert.equal(publicView.name, p.name);
  assert.ok(publicView.registryIdentity);
  assert.ok(!JSON.stringify(publicView).includes('private'));
  let status = 0, called = false;
  const req = { method: 'POST', headers: {}, isAuthenticated: () => false } as unknown as Parameters<typeof requireAgencyWorkspace>[0];
  const res = { set: () => res, status: (s: number) => { status = s; return res; }, json: () => res, setHeader: () => res } as unknown as Parameters<typeof requireAgencyWorkspace>[1];
  requireAgencyWorkspace(req, res, () => { called = true; });
  assert.equal(status, 401);
  assert.equal(called, false);
});
