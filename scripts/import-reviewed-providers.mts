import assert from 'node:assert/strict';
import { readFile, writeFile, appendFile, mkdir, realpath, lstat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { assertDevelopment, assertReview, digest, verifyHashes, executeBatches, BATCH_SIZE, type Review } from './provider-import/contract.mjs';
import { sourceSnapshot } from './provider-import/snapshot.mjs';
import { canBulkHydrateAgency } from '../artifacts/ems-territory-intelligence/src/utils/providerRecordTrust';
import { isAgencyOperator } from '../shared/providerServiceName.mjs';
import type { Agency } from '../artifacts/ems-territory-intelligence/src/types';

// Explicit operator command only: never imported by the application or an HTTP route.
const opts: Record<string, string> = {};
for (let n = 2; n < process.argv.length; n += 2) {
  const flag = process.argv[n], value = process.argv[n + 1];
  assert.ok(['--mode', '--environment', '--preview-origin', '--database-fingerprint', '--review', '--confirm'].includes(flag) &&
    value && !value.startsWith('--') && !opts[flag], 'Invalid or repeated argument.');
  opts[flag] = value;
}
assert.ok(['prepare', 'apply'].includes(opts['--mode']), 'Choose --mode prepare or apply.');
assertDevelopment(process.env, opts['--environment'], opts['--preview-origin']);
const fingerprint = opts['--database-fingerprint'];
assert.match(fingerprint ?? '', /^[a-f0-9]{32}$/, 'Provide the independently verified development database fingerprint.');
const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const output = path.resolve(root, opts['--review'] ?? '');
assert.ok(output.startsWith(path.join(root, 'generated-artifacts') + path.sep), 'Review must be under generated-artifacts/.');
await mkdir(output, { recursive: true });
assert.equal(await realpath(output), output, 'Review directory must not use symlinks.');
// Import the database client ONLY after runtime/target/argument guards have passed.
const { pool, metadata, postgresStore, fingerprintSql } = await import('./provider-import/postgres.mjs');
let failureLog: string | undefined;
let attemptedOffset = -BATCH_SIZE;
try {
  assert.equal((await pool.query(fingerprintSql)).rows[0]?.fingerprint, fingerprint, 'Not the approved development database.');
  const reviewFile = path.join(output, 'review.json'), payloadFile = path.join(output, 'profiles.json');
  if (opts['--mode'] === 'prepare') {
    assert.ok(!opts['--confirm'], 'Preparation never accepts an apply confirmation.');
    const existing = await metadata();
    const snapshot = await sourceSnapshot(root, existing);
    const current = await metadata();
    assert.equal(digest(JSON.stringify(existing)), digest(JSON.stringify(current)), 'Saved directory changed while planning.');
    await verifyHashes(root, snapshot.hashes);
    const payload = JSON.stringify(snapshot.profiles);
    const review: Review = {
      schemaVersion: 1, environment: 'development', targetFingerprint: fingerprint, createdAt: new Date().toISOString(),
      sourceHashes: snapshot.hashes, payloadHash: digest(payload), sourceProfiles: snapshot.sourceProfiles,
      eligible: snapshot.profiles.length, holds: snapshot.holds, duplicates: snapshot.duplicates,
      reasons: snapshot.reasons, existingMetadataHash: digest(JSON.stringify(existing)),
    };
    // An existing review is immutable; use a new directory for each preparation.
    await writeFile(payloadFile, payload, { flag: 'wx', mode: 0o600 });
    await writeFile(reviewFile, JSON.stringify(review), { flag: 'wx', mode: 0o600 });
    await writeFile(path.join(output, 'held-source-identities.jsonl'),
      snapshot.heldRows.map(row => JSON.stringify(row)).join('\n') + '\n', { flag: 'wx', mode: 0o600 });
    console.log(JSON.stringify({ mode: 'prepare', environment: 'development', databaseWrites: 0,
      sourceProfiles: review.sourceProfiles, eligible: review.eligible, holds: review.holds, duplicates: review.duplicates,
      confirmation: digest(JSON.stringify(review)), review: path.relative(root, output) }));
  } else {
    assert.ok((await lstat(reviewFile)).isFile() && !(await lstat(reviewFile)).isSymbolicLink());
    assert.ok((await lstat(payloadFile)).isFile() && !(await lstat(payloadFile)).isSymbolicLink());
    assert.ok((await lstat(payloadFile)).size <= 300_000_000, 'Payload exceeds bounded size.');
    const review = JSON.parse(await readFile(reviewFile, 'utf8')) as Review;
    assertReview(review, opts['--confirm'], fingerprint);
    await verifyHashes(root, review.sourceHashes);
    const raw = await readFile(payloadFile, 'utf8');
    assert.equal(digest(raw), review.payloadHash, 'Import payload differs from reviewed content.');
    const profiles = JSON.parse(raw) as Agency[];
    assert.ok(Array.isArray(profiles) && profiles.length === review.eligible);
    assert.ok(profiles.every(p => canBulkHydrateAgency(p) && isAgencyOperator(p)), 'Unsupported profile in payload.');
    const runId = opts['--confirm'], startedAt = new Date().toISOString();
    const before = Number((await pool.query('select count(*) as n from agency_records')).rows[0].n);
    const ledger = path.join(output, 'execution.jsonl');
    await appendFile(ledger, JSON.stringify({ event: 'start', environment: 'development', runId, startedAt, before }) + '\n', { mode: 0o600 });
    failureLog = ledger;
    const result = await executeBatches({
      profiles, store: postgresStore(fingerprint), runId,
      beforeBatch: async () => {
        attemptedOffset += BATCH_SIZE;
        assertReview(review, opts['--confirm'], fingerprint);
        // Fail before another batch if any source changes. Payload bytes remain
        // immutable in memory for this invocation.
        await verifyHashes(root, review.sourceHashes);
      },
      ledger: async (r, offset) => {
        await appendFile(ledger, JSON.stringify({ event: 'committed', offset, ...r }) + '\n');
        console.log(JSON.stringify({ offset, inserted: r.inserted.length, skipped: r.skipped.length, held: r.held.length }));
      },
    });
    await verifyHashes(root, review.sourceHashes);
    const after = Number((await pool.query('select count(*) as n from agency_records')).rows[0].n);
    const summary = { event: 'finished', environment: 'development', runId, ...result, failed: 0,
      proposalHolds: review.holds, sourceProfiles: review.sourceProfiles, before, after, finishedAt: new Date().toISOString() };
    await appendFile(ledger, JSON.stringify(summary) + '\n');
    await writeFile(path.join(output, 'execution-summary.json'), JSON.stringify(summary, null, 2) + '\n', { mode: 0o600 });
    console.log(JSON.stringify(summary));
  }
} catch (error) {
  if (failureLog) {
    await appendFile(failureLog, JSON.stringify({
      event: 'stopped', attemptedOffset, failedBatches: 1, at: new Date().toISOString(),
      recovery: 'Check committed batches against the database and retry. Existing records are never replaced.',
    }) + '\n').catch(() => {});
  }
  // Never log a driver error/connection URL or record payload.
  console.error(error instanceof assert.AssertionError ? error.message :
    'Import stopped. A batch may have committed before reporting failed; retry the same review to reconcile safely. Existing records were not overwritten.');
  process.exitCode = 1;
} finally { await pool.end(); }
