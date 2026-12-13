import assert from 'node:assert/strict';
import { assertDevelopment, executeBatches } from './contract.mjs';
import { createSourceNativeAgency } from '../../artifacts/ems-territory-intelligence/src/services/sourceNativeAgency';

// Explicit local verification only. Disposable rows live in one session-local
// TEMP table, shadowing the real agency_records table. They cannot enter the app.
const fingerprint = process.argv[2], preview = process.argv[3];
assertDevelopment(process.env, 'development', preview);
assert.match(fingerprint ?? '', /^[a-f0-9]{32}$/);
const { pool, fingerprintSql, postgresStore } = await import('./postgres.mjs');
const client = await pool.connect();
const release = client.release.bind(client);
try {
  assert.equal((await client.query(fingerprintSql)).rows[0]?.fingerprint, fingerprint);
  await client.query(`create temporary table agency_records (
    id text primary key, state_code text, payload jsonb not null, revision integer not null,
    updated_at timestamptz not null default now(),
    check (payload->>'name' <> 'Rollback Fixture')
  ) on commit preserve rows`);
  const p = createSourceNativeAgency({
    sourceName: 'USFA NFDR', identifier: '99991', stateCode: 'FL', name: 'Temporary Test Fire',
    city: 'Fixture City', countyFips: '12009', countyName: 'Brevard', countyAssignmentBasis: 'source-county',
    sourceUrl: 'https://apps.usfa.fema.gov/registry/search', retrievedAt: '2026-11-30',
  }, []);
  // Keep this single connection until its TEMP table is dropped. The production
  // adapter still executes its actual BEGIN/LOCK/INSERT/COMMIT/ROLLBACK statements.
  client.release = () => {};
  const store = postgresStore(fingerprint, async () => client);
  const run = (profiles: typeof p[]) => executeBatches({
    profiles, store, runId: 'temporary-fixture', beforeBatch: async () => {}, ledger: async () => {},
  });
  assert.deepEqual(await run([p]), { inserted: 1, skipped: 0, held: 0 });
  await client.query(`update agency_records set payload=payload || $1::jsonb, revision=9`, [JSON.stringify({ fieldNotes: ['private fixture'], _revision: 9 })]);
  assert.deepEqual(await run([p]), { inserted: 0, skipped: 1, held: 0 });
  assert.equal((await client.query('select revision from agency_records')).rows[0].revision, 9);
  const bad = { ...p, id: 'bad', name: 'Rollback Fixture', registryIdentity: { ...p.registryIdentity!, identifier: '99992', name: 'Rollback Fixture' } };
  await assert.rejects(run([bad]));
  assert.equal(Number((await client.query('select count(*) as n from agency_records')).rows[0].n), 1);
  console.log(JSON.stringify({ disposablePostgresAdapterChecks: 'passed', inserted: 1, retryInserted: 0, rollback: 'passed', realAgencyWrites: 0 }));
} finally {
  await client.query('drop table if exists pg_temp.agency_records');
  release();
  await pool.end();
}
