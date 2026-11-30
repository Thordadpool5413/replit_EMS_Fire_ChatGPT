import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { realpath, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Agency } from '../../artifacts/ems-territory-intelligence/src/types';
import { agencyImportIdentityGuard, AgencyImportIdentityError } from '../../artifacts/api-server/src/lib/agencyImportIdentity';
import { registryIdentityKey } from '../../artifacts/ems-territory-intelligence/src/services/registryAccountLink';

export type Metadata = Record<string, unknown> & { id: string };
export const digest = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
export const BATCH_SIZE = 250;
export const MAX_RECORDS = 100_000;
export type Review = {
  schemaVersion: 1; environment: 'development'; targetFingerprint: string; createdAt: string;
  sourceHashes: Record<string, string>; payloadHash: string;
  sourceProfiles: number; eligible: number; holds: number; duplicates: number;
  reasons: Record<string, number>; existingMetadataHash: string;
};

export function assertDevelopment(
  env: NodeJS.ProcessEnv, environment: string, preview: string,
) {
  assert.equal(environment, 'development', 'Only the explicit development target is supported.');
  assert.ok(!env.REPLIT_DEPLOYMENT || env.REPLIT_DEPLOYMENT === '0', 'Deployment execution is forbidden.');
  assert.notEqual(env.NODE_ENV, 'production', 'Production execution is forbidden.');
  // REPLIT_ENVIRONMENT describes Replit's platform, not this app's deployment.
  // Target identity is independently pinned against the development SQL tool.
  assert.ok(env.REPL_ID && env.REPLIT_DEV_DOMAIN, 'A managed development workspace is required.');
  const origin = new URL(preview);
  assert.equal(origin.protocol, 'https:');
  assert.equal(origin.hostname, env.REPLIT_DEV_DOMAIN, 'Preview must be this development workspace.');
  assert.ok(origin.hostname.endsWith('.replit.dev') && origin.pathname === '/' &&
    !origin.username && !origin.password && !origin.port && !origin.search && !origin.hash);
}

export function assertReview(review: Review, confirmation: string, fingerprint: string, now = Date.now()) {
  assert.equal(review.schemaVersion, 1);
  assert.equal(review.environment, 'development');
  assert.match(fingerprint, /^[a-f0-9]{32}$/);
  assert.equal(review.targetFingerprint, fingerprint, 'Database differs from reviewed development target.');
  assert.match(confirmation, /^[a-f0-9]{64}$/);
  assert.equal(digest(JSON.stringify(review)), confirmation, 'Review confirmation does not match.');
  const age = now - Date.parse(review.createdAt);
  assert.ok(age >= 0 && age <= 60 * 60 * 1000, 'Review must be generated within the last hour.');
  assert.ok(Number.isInteger(review.eligible) && review.eligible >= 0 && review.eligible <= MAX_RECORDS);
}

export async function verifyHashes(root: string, hashes: Record<string, string>) {
  assert.ok(Object.keys(hashes).length >= 51, 'All state catalogs must be pinned.');
  const realRoot = await realpath(root);
  for (const [name, hash] of Object.entries(hashes)) {
    assert.match(hash, /^[a-f0-9]{64}$/);
    assert.ok(!path.isAbsolute(name) && !name.split(/[\\/]/).includes('..'), 'Invalid source asset path.');
    const full = await realpath(path.resolve(root, name));
    assert.ok(full.startsWith(realRoot + path.sep), 'Asset escaped the workspace.');
    assert.equal(digest(await readFile(full)), hash, 'Source changed since review: ' + name);
  }
}

/** Mutable review index: a rejected row reserves no new identity or name. */
export function classifyBatch(profiles: Agency[], existing: Metadata[]) {
  const guard = agencyImportIdentityGuard(existing);
  const byId = new Map(existing.map(p => [p.id, p]));
  const insert: Agency[] = [], skipped: string[] = [], held: string[] = [];
  for (const profile of profiles) {
    try {
      guard.reserve(profile as unknown as Metadata);
      const old = byId.get(profile.id);
      if (old) {
        assert.equal(registryIdentityKey(old.registryIdentity), registryIdentityKey(profile.registryIdentity));
        skipped.push(profile.id);
      } else {
        insert.push(profile);
        byId.set(profile.id, profile as unknown as Metadata);
      }
    } catch (error) {
      if (!(error instanceof AgencyImportIdentityError)) throw error;
      held.push(profile.id);
    }
  }
  return { insert, skipped, held };
}

export type BatchResult = { inserted: string[]; skipped: string[]; held: string[] };
export type ImportStore = {
  transaction<T>(callback: (tx: {
    metadata(): Promise<Metadata[]>;
    insert(profiles: Agency[], runId: string): Promise<string[]>;
  }) => Promise<T>): Promise<T>;
};

/** Each bounded transaction rechecks ALL saved rows while holding the table write lock. */
export async function executeBatches(input: {
  profiles: Agency[]; store: ImportStore; runId: string;
  beforeBatch: () => Promise<void>; ledger: (result: BatchResult, offset: number) => Promise<void>;
}) {
  assert.ok(input.profiles.length <= MAX_RECORDS);
  assert.equal(new Set(input.profiles.map(p => p.id)).size, input.profiles.length);
  const total = { inserted: 0, skipped: 0, held: 0 };
  for (let offset = 0; offset < input.profiles.length; offset += BATCH_SIZE) {
    await input.beforeBatch();
    const result = await input.store.transaction(async tx => {
      const existing = await tx.metadata();
      assert.ok(existing.length <= MAX_RECORDS, 'Existing directory exceeds the bounded review.');
      const batch = classifyBatch(input.profiles.slice(offset, offset + BATCH_SIZE), existing);
      const inserted = batch.insert.length ? await tx.insert(batch.insert, input.runId) : [];
      assert.equal(inserted.length, batch.insert.length, 'Concurrent collision; roll back this batch.');
      assert.deepEqual([...inserted].sort(), batch.insert.map(p => p.id).sort());
      return { inserted, skipped: batch.skipped, held: batch.held };
    });
    // The database is authoritative after a crash between COMMIT and this append.
    // A retry rechecks identities and never overwrites a row.
    await input.ledger(result, offset);
    total.inserted += result.inserted.length; total.skipped += result.skipped.length; total.held += result.held.length;
  }
  return total;
}
