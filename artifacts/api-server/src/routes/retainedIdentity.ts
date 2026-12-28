import type { IRouter, RequestHandler } from "express";
import { createHash } from "node:crypto";
import { pool } from "@workspace/db";
import { agencyWorkspaceRole } from "../middlewares/agencyWorkspaceAccess";
import { reconcile } from "../../../../shared/retainedReconciliation.mjs";

// One statement takes a consistent snapshot. Only read identifiers for the state.
// Project evidence metadata for a unique match at that same saved revision.
const snapshot = `SELECT
 (SELECT coalesce(json_agg(json_build_object('slug',slug) ORDER BY slug),'[]')
  FROM atlas_private.profiles WHERE state=$1) AS routes,
 (SELECT coalesce(json_agg(json_build_object('id',id,'revision',revision,'payload',
   jsonb_build_object('stateCode',payload->'stateCode','id',payload->'id','fdid',payload->'fdid',
   'npiNumber',payload->'npiNumber','registryIdentity',payload->'registryIdentity',
   'sourceRecordAssociations',payload->'sourceRecordAssociations'))),'[]')
  FROM agency_records WHERE state_code=$1) AS saved`;

type Saved={id:string;revision:number;payload:Record<string,unknown>};
const groups:Record<string,string>={
 providerAddress:'Location',departmentRegistry:'Organization',agencyLeadership:'Leadership',
 decisionMakers:'Purchasing',frontlineApparatusStations:'Fleet',annualEmergencyVolume:'Operations',
 apparatusBreakdown:'Fleet',receivingHospitalStemi:'Clinical',aedFleet:'Equipment',
 defibrillatorBiomedicalFleet:'Equipment',maintenanceContracts:'Equipment',communicationsSystems:'Systems',
 equipmentSuppliers:'Purchasing',verifiedHardware:'Equipment',operationalVolumeContracts:'Operations',
 clinicalOutcomes:'Clinical',cmsClaims:'Billing',federalGrant:'Funding',stationCount:'Organization',
 frontlineRescueUnits:'Fleet',annualCallsReceived:'Operations',epcrSystem:'Systems',billingSoftware:'Systems',
 monitorModelTransition:'Equipment',serviceArea:'Operations'
};
export function sources(value:unknown){
 if(!value||typeof value!=="object"||Array.isArray(value))return [];
 return Object.entries(value).map(([field,row])=>{
   const pick=(key:string)=>typeof row?.[key]==="string"?row[key].trim():"";
   const source=pick("sourceName"),reference=pick("sourceRecordId");
   const mapped=Object.hasOwn(groups,field);
   return {field,domain:mapped?groups[field]:"Unmapped",source,reference,
     period:pick("reportingPeriod"),scope:pick("geographicLevel"),date:pick("reviewedAt"),
     reviewed:Boolean(mapped&&row?.reviewed===true&&source&&reference)};
 });
}

const latest = `SELECT revision,agency_id,registry_key,decision,recorded,saved_revision
 FROM atlas_field.identity_events WHERE state=$1 AND slug=$2 ORDER BY revision DESC LIMIT 1`;
const append = `INSERT INTO atlas_field.identity_events
 (state,slug,revision,agency_id,registry_key,saved_revision,decision,editor)
 SELECT $1,$2,$3::integer+1,$4,$5,$6,$7,$8
 WHERE $3::integer=coalesce((SELECT max(revision) FROM atlas_field.identity_events WHERE state=$1 AND slug=$2),0)
 ON CONFLICT DO NOTHING RETURNING revision`;

export function mountIdentity(router:IRouter,states:Set<string>,slugPattern:RegExp){
 const read:RequestHandler=async(req,res)=>{
   if(!req.isAuthenticated()||req.headers["x-atlas-workspace"]!==req.user.id||!agencyWorkspaceRole(req.user.id)){
     res.sendStatus(403);return;
   }
   const {state,slug}=req.params;
   if(typeof state!=="string"||!states.has(state)||typeof slug!=="string"||!slugPattern.test(slug)){
     res.sendStatus(404);return;
   }
   const write=req.method==="POST";
   if(write&&agencyWorkspaceRole(req.user.id)!=="editor"){res.sendStatus(403);return;}
   const editor=req.user.id;
   const run=async()=>{
    const client=await pool.connect();
    let committed=false;
    try{
     await client.query(write?"BEGIN ISOLATION LEVEL SERIALIZABLE":"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
     const {routes,saved}:{routes:{slug:string}[];saved:Saved[]}=(await client.query(snapshot,[state])).rows[0];
     const {entries,unmatched}=reconcile(state,routes,saved);
     const match=entries.find(r=>r.slug===slug);
     if(!match)return {code:404};
     const counts:Record<string,number>={};
     for(const r of entries)counts[r.status]=(counts[r.status]||0)+1;
     const summary={state,routes:entries.length,saved:saved.length,unmatched:unmatched.length,counts};
     const owner=saved.find(r=>r.id===match.agencyId);
     const exact=owner&&match.status==="exact"?owner:undefined;
     const enabled=(await client.query("SELECT to_regclass('atlas_field.identity_events') IS NOT NULL AS ready")).rows[0].ready;
     const last=enabled?(await client.query(latest,[state,slug])).rows[0]:undefined;
     const revision=last?.revision??0;
     const active=last?.decision==="linked";
     const stale=active&&(last.agency_id!==exact?.id||last.registry_key!==match.key);
     const action=active?"withdrawn":"linked";
     const token=createHash("sha256").update(JSON.stringify([state,slug,revision,exact?.id,exact?.revision,match.key,action])).digest("hex");
     if(write){
       if(!enabled)return {code:503};
       if(!req.is("application/json")||!req.body||req.body.token!==token||req.body.action!==action||(!active&&!exact))
         return {code:409};
       const result=await client.query(append,[state,slug,revision,active?last.agency_id:exact?.id,
         active?last.registry_key:match.key,active?last.saved_revision:exact?.revision,action,editor]);
       if(!result.rowCount)return {code:409};
       await client.query("COMMIT");committed=true;
       return {code:201,data:{revision:revision+1}};
     }
     const decision=stale?"held":last?.decision??"pending";
     const reason=match.status!=="unsupported"?undefined:
       slug.startsWith("registry/usfa:"+state+":location-")?"Location identifier only. Verify the agency FDID before linking.":
       slug.startsWith("regional-ems/")?"Regional listing. Verify an explicit crosswalk to the agency before linking.":
       "This identifier is outside the supported formats.";
     const meta={summary,reason,status:match.status,key:match.key,decision,revision,
       token:enabled&&(active||exact)?token:undefined,action};
     if(!exact||stale||decision==="withdrawn")return {code:200,data:{...meta,sources:[]}};
     const record=await client.query("SELECT payload->'factEvidence' AS facts FROM agency_records WHERE id=$1 AND revision=$2 AND state_code=$3",
       [exact.id,exact.revision,state]);
     if(record.rows.length!==1)return {code:409};
     return {code:200,data:{...meta,sources:sources(record.rows[0].facts)}};
    }finally{
      try{if(!committed)await client.query("ROLLBACK");client.release()}catch{client.release(true)}
    }
   };
   try{
     const result=await run();
     if(result.data)res.status(result.code).json(result.data);
     else res.sendStatus(result.code);
   }catch{res.sendStatus(503);}
 };
 router.get("/identity/:state/:slug",read);
 router.post("/identity/:state/:slug",read);
}
