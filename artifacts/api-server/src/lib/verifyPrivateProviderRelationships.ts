/** Explicitly invoked in an authorized database environment. Read-only, aggregate diagnostics. */
import {pool} from '@workspace/db';
import {pipelineIdentity} from './workingPipeline';
import {isProviderSourceKind} from '@workspace/api-zod/provider-sources';

async function verify(){
 const client=await pool.connect();
 try{
  await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await client.query("SET LOCAL statement_timeout = '60s'");
  const stats={agencyRecords:0,canonicalBindings:0,unboundAgencyRecords:0,sourceSnapshots:0,currentSnapshots:0,historicalOrUnboundSnapshots:0,invalidSnapshotShapes:0,pipelineRecords:0,currentPipelineBindings:0,historicalOrUnboundPipeline:0,orphanProviderReferences:0,missingPipelineRevision:0};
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
  const history=await client.query('SELECT count(*)::int AS count FROM working_pipeline p WHERE NOT EXISTS (SELECT 1 FROM working_pipeline_history h WHERE h.agency_id=p.agency_id AND h.revision=p.revision AND h.identity_key=p.identity_key AND h.binding=p.binding)');
  stats.missingPipelineRevision=history.rows[0].count;
  await client.query('ROLLBACK');
  console.log(JSON.stringify({scope:'Authorized database connection only; no row values emitted. Historical bindings are preserved and withheld by existing API.',...stats}));
  if(stats.orphanProviderReferences||stats.invalidSnapshotShapes||stats.missingPipelineRevision)process.exitCode=1;
 }finally{client.release();}
}
verify().catch(()=>{console.error('Private provider relationship verification failed; no database payloads printed.');process.exitCode=1;}).finally(()=>pool.end());
