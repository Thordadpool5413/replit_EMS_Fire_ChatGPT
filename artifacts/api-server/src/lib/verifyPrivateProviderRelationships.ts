/** Explicitly invoked in an authorized database environment. Read-only, aggregate diagnostics. */
import {pool} from '@workspace/db';
import * as schema from '@workspace/db/schema';
import {getTableConfig,PgTable} from 'drizzle-orm/pg-core';
import {is} from 'drizzle-orm';
import {pipelineIdentity} from './workingPipeline';
import {isProviderSourceKind} from '@workspace/api-zod/provider-sources';

async function verify(){
 const client=await pool.connect();
 try{
  await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await client.query("SET LOCAL statement_timeout = '60s'");
  const tables=Object.values(schema).filter((value):value is PgTable=>is(value,PgTable)).map(getTableConfig);
  const columns=await client.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=ANY($1::text[])",[tables.map(t=>t.name)]);
  const actual=new Set(columns.rows.map(r=>r.table_name+'.'+r.column_name));
  const expected=new Set(tables.flatMap(t=>t.columns.map(c=>t.name+'.'+c.name)));
  const missingColumns=[...expected].filter(key=>!actual.has(key));
  if(missingColumns.length)throw Error('Required schema column missing');
  const fks=await client.query("SELECT c.convalidated, t.relname AS source_table, f.relname AS target_table, ARRAY(SELECT a.attname FROM unnest(c.conkey) WITH ORDINALITY AS k(attnum,ord) JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.attnum ORDER BY k.ord)::text[] AS source_columns, ARRAY(SELECT a.attname FROM unnest(c.confkey) WITH ORDINALITY AS k(attnum,ord) JOIN pg_attribute a ON a.attrelid=c.confrelid AND a.attnum=k.attnum ORDER BY k.ord)::text[] AS target_columns FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace JOIN pg_class f ON f.oid=c.confrelid JOIN pg_namespace fn ON fn.oid=f.relnamespace WHERE c.contype='f' AND n.nspname='public' AND fn.nspname='public' AND t.relname=ANY($1::text[])",[tables.map(t=>t.name)]);
  const expectedFks=tables.flatMap(t=>t.foreignKeys.map(fk=>{const r=fk.reference();return {source_table:t.name,target_table:getTableConfig(r.foreignTable).name,source_columns:r.columns.map(c=>c.name),target_columns:r.foreignColumns.map(c=>c.name)};}));
  if(expectedFks.some(f=>!fks.rows.some(r=>r.convalidated&&r.source_table===f.source_table&&r.target_table===f.target_table&&JSON.stringify(r.source_columns)===JSON.stringify(f.source_columns)&&JSON.stringify(r.target_columns)===JSON.stringify(f.target_columns))))throw Error('Required validated foreign key missing');
  const stats={schemaTables:tables.length,schemaColumns:expected.size,additionalSchemaColumns:[...actual].filter(key=>!expected.has(key)).length,validatedDeclaredForeignKeys:expectedFks.length,agencyRecords:0,canonicalBindings:0,unboundAgencyRecords:0,sourceSnapshots:0,currentSnapshots:0,historicalOrUnboundSnapshots:0,invalidSnapshotShapes:0,pipelineRecords:0,currentPipelineBindings:0,historicalOrUnboundPipeline:0,orphanProviderReferences:0,missingPipelineRevision:0};
  const identities=new Map<string,ReturnType<typeof pipelineIdentity>>();
  // Data stays inside the authorized process. No identities or JSON values are logged.
  const agencies=await client.query('SELECT id,payload FROM agency_records');
  for(const row of agencies.rows){
   stats.agencyRecords++;
   const identity=row.payload&&typeof row.payload==='object'&&!Array.isArray(row.payload)?pipelineIdentity(row.payload):undefined;
   identities.set(row.id,identity);
   if(identity)stats.canonicalBindings++;else stats.unboundAgencyRecords++;
  }
  const snapshots=await client.query("SELECT agency_id,binding,kind,revision,digest,jsonb_typeof(report) AS report_type,jsonb_typeof(report->'rows') AS rows_type FROM provider_source_snapshots");
  for(const row of snapshots.rows){
   stats.sourceSnapshots++;
   if(!identities.has(row.agency_id))stats.orphanProviderReferences++;
   if(identities.get(row.agency_id)?.binding===row.binding)stats.currentSnapshots++;else stats.historicalOrUnboundSnapshots++;
   if(!isProviderSourceKind(row.kind)||!Number.isSafeInteger(row.revision)||row.revision<1||typeof row.digest!=='string'||!/^[a-f0-9]{64}$/.test(row.digest)||row.report_type!=='object'||row.rows_type!=='array')stats.invalidSnapshotShapes++;
  }
  const pipelines=await client.query('SELECT agency_id,identity_key,binding,revision FROM working_pipeline');
  for(const row of pipelines.rows){
   stats.pipelineRecords++;
   const identity=identities.get(row.agency_id);
   if(!identities.has(row.agency_id))stats.orphanProviderReferences++;
   if(identity?.key===row.identity_key&&identity?.binding===row.binding)stats.currentPipelineBindings++;else stats.historicalOrUnboundPipeline++;
  }
  for(const table of ['facility_notes','facility_equipment_observations','agency_authority_observations']){
   const result=await client.query('SELECT count(*)::int AS count FROM '+table+' t LEFT JOIN agency_records a ON a.id=t.agency_id WHERE a.id IS NULL');
   stats.orphanProviderReferences+=result.rows[0].count;
  }
  const history=await client.query('SELECT count(*)::int AS count FROM working_pipeline p WHERE NOT EXISTS (SELECT 1 FROM working_pipeline_history h WHERE h.agency_id=p.agency_id AND h.revision=p.revision AND h.identity_key=p.identity_key AND h.binding=p.binding AND h.record=p.record)');
  stats.missingPipelineRevision=history.rows[0].count;
  await client.query('ROLLBACK');
  console.log(JSON.stringify({scope:'Authorized database connection only; no row values emitted. Historical bindings are preserved and withheld by existing API.',...stats}));
  if(stats.orphanProviderReferences||stats.invalidSnapshotShapes||stats.missingPipelineRevision)process.exitCode=1;
 }finally{client.release();}
}
verify().catch(()=>{console.error('Private provider relationship verification failed; no database payloads printed.');process.exitCode=1;}).finally(()=>pool.end());
