import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {assertEvidenceCiDatabase} from './evidence-ci-target.mjs';

// Never connect to a real workspace or production database.
// The only permitted target is the already provisioned GitHub CI service.
assertEvidenceCiDatabase();
const tables=['facility_notes','facility_equipment_observations','agency_authority_observations','working_pipeline','working_pipeline_history','provider_source_snapshots'];
const fixture='atlas_schema_migration_ci';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
let client;
async function signature(schema){
 const columns=await client.query(`SELECT table_name,column_name,ordinal_position,data_type,is_nullable,column_default
 FROM information_schema.columns WHERE table_schema=$1 AND table_name=ANY($2::text[])
 ORDER BY table_name,ordinal_position`,[schema,tables]);
 const constraints=await client.query(`SELECT t.relname AS table_name,c.contype,pg_get_constraintdef(c.oid) AS definition,
 c.condeferrable,c.condeferred FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid
 JOIN pg_namespace n ON n.oid=t.relnamespace
 WHERE n.nspname=$1 AND t.relname=ANY($2::text[])`,[schema,tables]);
 const indexes=await client.query(`SELECT t.relname AS table_name,i.indisunique,i.indisprimary,a.amname,
 ARRAY(SELECT pg_get_indexdef(i.indexrelid,k,true) FROM generate_series(1,i.indnatts::int) AS k) AS keys,
 pg_get_expr(i.indpred,i.indrelid) AS predicate
 FROM pg_index i JOIN pg_class t ON t.oid=i.indrelid JOIN pg_class idx ON idx.oid=i.indexrelid
 JOIN pg_am a ON a.oid=idx.relam JOIN pg_namespace n ON n.oid=t.relnamespace
 WHERE n.nspname=$1 AND t.relname=ANY($2::text[])`,[schema,tables]);
 // PostgreSQL may qualify referenced tables when they are outside search_path.
 const normalize=rows=>rows.map(r=>JSON.stringify(r).replaceAll(fixture+'.','').replaceAll('public.','')).sort();
 assert.equal(new Set(columns.rows.map(r=>r.table_name)).size,tables.length);
 return {columns:normalize(columns.rows),constraints:normalize(constraints.rows),indexes:normalize(indexes.rows)};
}
try{
 client=await pool.connect();
 const identity=await client.query('SELECT current_database() AS db,current_user AS role');
 assert.deepEqual(identity.rows,[{db:'atlas_ci',role:'atlas_ci'}]);
 await client.query('BEGIN READ ONLY');
 await client.query("SET LOCAL statement_timeout='30s'");
 const audit=await client.query(await readFile(new URL('./provider-population.sql',import.meta.url),'utf8'));
 assert.equal(audit.rowCount,1);
 assert.equal(audit.fields.length,10);
 for(const count of Object.values(audit.rows[0]))assert.match(String(count),/^\d+$/);
 assert.equal(Number(audit.rows[0].unmatched_pipeline),0);
 assert.equal(Number(audit.rows[0].unmatched_snapshots),0);
 await client.query('ROLLBACK');
 await client.query('BEGIN');
 await client.query("SET LOCAL statement_timeout='30s'");
 const expected=await signature('public');
 // A temporary schema in the same existing CI service models the missing-table
 // state. Nothing in the canonical schema is dropped, renamed or modified.
 await client.query('CREATE SCHEMA '+fixture);
 await client.query('CREATE TABLE '+fixture+'.agency_records (id text PRIMARY KEY)');
 const sql=await readFile(new URL('../migrations/reviewed/restore-six-workspace-tables.sql',import.meta.url),'utf8');
 const statements=sql.split('\n').filter(line=>!line.trimStart().startsWith('--')).join('\n').trim();
 assert.equal((statements.match(/CREATE TABLE public\./g)??[]).length,tables.length);
 assert(!/\b(DROP|DELETE|TRUNCATE|ALTER|UPDATE|INSERT)\b/i.test(statements),'Review-only migration must be additive.');
 await client.query(statements.replaceAll('public.',fixture+'.'));
 const actual=await signature(fixture);
 assert.deepEqual(actual,expected,'Reviewed migration differs from the canonical Drizzle schema.');
 console.log(JSON.stringify({scope:'Disposable CI schema only; not a production restore rehearsal',tables:tables.length,columns:actual.columns.length,constraints:actual.constraints.length,indexes:actual.indexes.length,verified:true}));
}finally{
 if(client){await client.query('ROLLBACK').catch(()=>{});client.release();}
 await pool.end();
}
