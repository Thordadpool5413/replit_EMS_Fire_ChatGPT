import { registryIdentityKey } from "../../../../shared/registryIdentity.mjs";
import type { IRouter, RequestHandler } from "express";
import { createHash } from "node:crypto";
import { pool } from "@workspace/db";
import { agencyWorkspaceRole } from "../middlewares/agencyWorkspaceAccess";
import { reconcile } from "../../../../shared/retainedReconciliation.mjs";

// One statement takes a consistent snapshot. Read names for navigation and identifiers for comparison.
// Project evidence metadata for a unique match at that same saved revision.
const snapshot = `SELECT
 (SELECT coalesce(json_agg(json_build_object('slug',slug,'name',payload->>'name') ORDER BY slug),'[]')
  FROM atlas_private.profiles WHERE state=$1) AS routes,
 (SELECT coalesce(json_agg(json_build_object('id',id,'revision',revision,'payload',
   jsonb_build_object('stateCode',payload->'stateCode','id',payload->'id','fdid',payload->'fdid',
   'npiNumber',payload->'npiNumber','registryIdentity',payload->'registryIdentity',
   'sourceRecordAssociations',payload->'sourceRecordAssociations'))),'[]')
  FROM agency_records WHERE state_code=$1) AS saved`;

const queueDetails = `SELECT slug,payload->'sections' AS sections,payload->'points' AS points
 FROM atlas_private.profiles WHERE state=$1 AND slug=ANY($2::text[])
 AND (NOT (payload ? 'state') OR payload->>'state'=state)
 AND (NOT (payload ? 'slug') OR payload->>'slug'=slug)`;
const families=['NPI','STATE-EMS','FDID','NERIS','other'];
function directorySummary(row:{slug:string;sections:unknown;points:unknown}) {
  const sites=Array.isArray(row.points)?new Set(row.points.filter(p=>p?.slug===row.slug&&
    typeof p.key==='string'&&p.key.trim()&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&
    Number.isFinite(p.lon)&&Math.abs(p.lon)<=180).map(p=>p.key)).size:null;
  const sections=Array.isArray(row.sections)?row.sections.flatMap(s=>{
    if(typeof s?.title!=='string'||!s.title.trim()||!Array.isArray(s.items))return [];
    const count=s.items.filter((x:unknown)=>typeof x==='string'&&x.trim()).length;
    return count?[{title:s.title.trim().slice(0,100),count}]:[];
  }):null;
  // Co-occurrence is a reading aid, never a payment, owner or service claim.
  const npi=/^registry\/nppes:(\d{10})$/.exec(row.slug)?.[1];
  const years=new Set<string>();
  if(npi&&Array.isArray(row.sections)){
    for(const section of row.sections){
      if(typeof section?.title!=='string'||!Array.isArray(section.items))continue;
      for(const item of section.items){
        if(typeof item!=='string'||!/billing|medicare|medicaid|payer|claim/i.test(section.title+' '+item))continue;
        if(!item.match(/\d+/g)?.includes(npi))continue;
        for(const year of item.match(/\b(?:19|20)\d{2}\b/g)??[])years.add(year);
      }
    }
  }
  return {sites,sections,yearMentions:npi&&sections?[...years].sort():null};
}

// Compare all identifiers before filtering so a single page cannot hide collisions.
export async function identityQueue(state:string,filter:string,page:number,family='all') {
  const result=await pool.query(snapshot,[state]);
  const {routes,saved}:{routes:{slug:string;name?:string}[];saved:Saved[]}=result.rows[0];
  const {entries,unmatched}=reconcile(state,routes,saved);
  // An identity event can withdraw or invalidate a candidate even when the raw key still matches.
  const installed=await pool.query("SELECT to_regclass('atlas_field.identity_events') IS NOT NULL AS ready");
  const decisions=installed.rows[0]?.ready?await pool.query(
    'SELECT DISTINCT ON (slug) slug,agency_id,registry_key,saved_revision,decision FROM atlas_field.identity_events WHERE state=$1 ORDER BY slug,revision DESC',[state]):{rows:[]};
  const latestBySlug=new Map(decisions.rows.map(r=>[r.slug,r] as const));
  const revisions=new Map(saved.map(r=>[r.id,r.revision]));
  for(const candidate of entries){
    const event=latestBySlug.get(candidate.slug);
    if(event && (event.decision!=='linked'||event.agency_id!==candidate.agencyId||
       event.registry_key!==candidate.key||event.saved_revision!==revisions.get(event.agency_id))){
      candidate.status='held';
      delete candidate.agencyId;
    }
  }
  const counts:Record<string,number>={};
  const unresolved:Record<string,number>=Object.fromEntries(families.map(k=>[k,0]));
  const selected:{slug:string;name:string;status:string;family:string;key?:string}[]=[];
  for(const [index,row] of entries.entries()){
    counts[row.status]=(counts[row.status]||0)+1;
    const prefix=row.key?.split(':')[0];
    const source=prefix&&families.includes(prefix)?prefix:'other';
    if(row.status!=='exact')unresolved[source]++;
    if(filter==='exceptions'?row.status==='exact':row.status!==filter)continue;
    if(family==='priority'?source==='other':family!=='all'&&family!==source)continue;
    selected.push({slug:row.slug,name:routes[index].name||row.slug,status:row.status,family:source,key:row.key});
  }
  selected.sort((a,b)=>families.indexOf(a.family)-families.indexOf(b.family));
  const window=selected.slice(page*20,page*20+20);
  const details=new Map<string,ReturnType<typeof directorySummary>>();
  if(window.length){
    const rows=await pool.query(queueDetails,[state,window.map(item=>item.slug)]);
    for(const row of rows.rows)details.set(row.slug,directorySummary(row));
  }
  return {state,counts,unresolved,total:selected.length,profiles:routes.length,saved:saved.length,
    unmatched:saved.length-new Set(entries.flatMap(r=>r.agencyId?[r.agencyId]:[])).size,items:window.map(item=>({...item,summary:details.get(item.slug)??null}))};
}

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


type CoreField='departmentRegistry'|'providerAddress';
type Decision={topic:string;status:string;value?:string;source?:string;observed?:string};
const core:CoreField[]=['departmentRegistry','providerAddress'];
function usable(v:unknown):v is string{
 return typeof v==='string' && v.trim().length>0 && v.length<=200 &&
   !/[\u0000-\u001f]/.test(v) && !/^(unknown|n\/?a|none|unreported|not reported|tbd|-)$/i.test(v.trim());
}

// Only a primary key on the same revision can supply facts. Registry and address
// never establish an operator, a service location, clinical level or ownership.
export function coreCoverage(key:string|undefined,record:{facts?:unknown;address?:unknown;primary?:string},
 decisions:Decision[]|null) {
 const refs=sources(record.facts);
 const rows=core.map(field=>{
   const ref=refs.find(r=>r.field===field);
   const raw=field==='departmentRegistry'?key:record.address;
   const candidate=key && record.primary===key && ref?.scope==='agency' &&
     usable(ref.source) && usable(ref.reference) && usable(raw)?raw.trim():undefined;
   const report=decisions?.find(r=>r.topic===field);
   const confirmed=report?.status==='confirmed'&&usable(report.value)&&usable(report.source)&&
     usable(report.observed)?report.value.trim():undefined;
   const conflict=report?.status==='disputed'||!!(confirmed&&candidate&&confirmed!==candidate);
   const supported=!conflict&&!!(candidate||confirmed);
   return {field,candidate,reported:confirmed,observed:report?.observed,source:report?.source,
      conflict,supported,confirmed:!!confirmed&&!conflict};
 });
 return {rows,denominator:rows.length,supported:rows.filter(r=>r.supported).length,
    confirmed:decisions===null?null:rows.filter(r=>r.confirmed).length};
}

const coreReports=`SELECT CASE entry->>'topic' WHEN 'departmentregistry' THEN 'departmentRegistry' WHEN 'provideraddress' THEN 'providerAddress' END AS topic,entry->>'status' AS status,
 entry->>'value' AS value,entry->>'source' AS source,entry->>'observed' AS observed
 FROM atlas_field.current_reviews WHERE state=$1 AND slug=$2
 AND task IN ('extra-departmentregistry','extra-provideraddress')
 AND task='extra-'||(entry->>'topic')`;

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
     const capabilities=(await client.query("SELECT to_regclass('atlas_field.identity_events') IS NOT NULL AS ready, to_regclass('atlas_field.current_reviews') IS NOT NULL AS reports")).rows[0];
     const enabled=capabilities.ready;
     const last=enabled?(await client.query(latest,[state,slug])).rows[0]:undefined;
     const revision=last?.revision??0;
     const active=last?.decision==="linked";
     const stale=active&&(last.agency_id!==exact?.id||last.registry_key!==match.key||last.saved_revision!==exact?.revision);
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
     const decisions=capabilities.reports?(await client.query(coreReports,[state,slug])).rows:null;
     if(!exact||stale||decision==="withdrawn")return {code:200,data:{...meta,sources:[],coverage:coreCoverage(undefined,{},decisions)}};
     const record=await client.query("SELECT payload->'factEvidence' AS facts, payload->>'address' AS address FROM agency_records WHERE id=$1 AND revision=$2 AND state_code=$3",
       [exact.id,exact.revision,state]);
     if(record.rows.length!==1)return {code:409};
     const primary=registryIdentityKey(exact.payload.registryIdentity);
     const coverage=coreCoverage(match.key,{...record.rows[0],primary},decisions);
     return {code:200,data:{...meta,sources:sources(record.rows[0].facts),coverage}};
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
