import assert from 'node:assert/strict';
import { pool } from '@workspace/db';
import type { Agency } from '../../artifacts/ems-territory-intelligence/src/types';
import { MAX_RECORDS, type ImportStore, type Metadata } from './contract.mjs';

export { pool };
export const fingerprintSql = "select md5(current_database() || ':' || coalesce(inet_server_addr()::text,'local') || ':' || coalesce(inet_server_port()::text,'local')) as fingerprint";
// No notes, contacts, tasks, customer data or session records are read.
const metadataSql = `select id, state_code as "stateCode", payload->'name' as name,
 payload->'city' as city, payload->'registryIdentity' as "registryIdentity",
 payload->'sourceRecordAssociations' as "sourceRecordAssociations",
 payload->'fdid' as fdid, payload->'npiNumber' as "npiNumber"
 from agency_records order by id limit 100001`;

export async function metadata() {
  const rows = (await pool.query<Metadata>(metadataSql)).rows;
  assert.ok(rows.length <= MAX_RECORDS, 'Directory exceeds bounded review.');
  return rows;
}

export function postgresStore(fingerprint: string, connect = () => pool.connect()): ImportStore {
  return {
    async transaction(callback) {
      const client = await connect();
      try {
        await client.query('BEGIN');
        await client.query("set local lock_timeout = '10s'");
        await client.query("set local statement_timeout = '60s'");
        assert.equal((await client.query(fingerprintSql)).rows[0]?.fingerprint, fingerprint, 'Database target changed.');
        await client.query("select pg_advisory_xact_lock(hashtextextended('atlas:agency-import', 0))");
        // Covers ordinary edits as well as competing imports. Reads remain available.
        await client.query('LOCK TABLE agency_records IN SHARE ROW EXCLUSIVE MODE');
        const result = await callback({
          metadata: async () => (await client.query<Metadata>(metadataSql)).rows,
          insert: async (profiles: Agency[], runId: string) => {
            const now = new Date().toISOString();
            const rows = profiles.map(a => ({
              id: a.id, state_code: a.stateCode, revision: 1,
              payload: { ...a, _revision: 1, _updatedAt: now, _administrativeImport: { runId, environment: 'development' } },
            }));
            const inserted = await client.query<{ id: string }>(
              `insert into agency_records(id,state_code,payload,revision)
               select id,state_code,payload,revision from jsonb_to_recordset($1::jsonb)
               as r(id text,state_code text,payload jsonb,revision integer)
               on conflict (id) do nothing returning id`, [JSON.stringify(rows)],
            );
            return inserted.rows.map(r => r.id);
          },
        });
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally { client.release(); }
    },
  };
}
