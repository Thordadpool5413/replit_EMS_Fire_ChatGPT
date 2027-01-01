import { identityQueue } from "./retainedIdentity";
import type { IRouter, RequestHandler } from "express";
import { pool } from "@workspace/db";
import { agencyWorkspaceRole } from "../middlewares/agencyWorkspaceAccess";

const fields = {
 departmentregistry:["value"],provideraddress:["value"],
 organization:["parent","relationship","site","effective"],
 operations:["service","level","transport","staffing","area"],
 vehicles:["apparatus","units","assignment"], finance:["entity","category","amount","currency","start","end"],
 purchasing:["leader","role","scope","effective"],
 operator:["operator","site"], medical:["director","base"], leadership:["leader","role"],
 grant:["recipient","award"], fleet:["equipment","custodian","units","replacement"],
 outcome:["measure","start","end","numerator","denominator","cohort","unit"]
};
const supplements:Record<string,string[]>={
 "fleet": [
  "manufacturer",
  "owner",
  "purchased",
  "deployed",
  "warranty",
  "replaceDate",
  "model",
  "competitor",
  "price",
  "currency",
  "serviceEnd",
  "station",
  "apparatusId",
  "deployment"
 ],
 "outcome": [
  "population",
  "definition",
  "registry"
 ],
 "medical": [
  "contact",
  "effective",
  "through",
  "authority"
 ],
 "leadership": [
  "contact",
  "authority",
  "effective",
  "through"
 ],
 "purchasing": [
  "contact",
  "through",
  "limitAmount",
  "currency"
 ],
 "operations": [
  "crew",
  "calls",
  "transports",
  "year",
  "mutualAid",
  "station"
 ],
 "finance": [
  "payer",
  "billingId",
  "basis",
  "fiscalYear"
 ],
 "grant": [
  "amount",
  "currency",
  "awarded",
  "purpose"
 ],
 "organization": [
  "through",
  "legalId"
 ],
 "vehicles": [
  "station",
  "frontline",
  "reserve"
 ]
};
type Topic = keyof typeof fields;
function date(value:string){
 return /^20\d\d-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) &&
 new Date(value).toISOString().slice(0,10)===value;
}
export function validEntry(e:Record<string,string>, today:string){
 if(!e || typeof e!=="object" || typeof e.topic!=="string"||!Object.hasOwn(fields,e.topic) ||
   !["confirmed","follow-up","disputed","withdrawn"].includes(e.status))return false;
 const optional=e.status==="confirmed"?(supplements[e.topic]??[]):e.status==="follow-up"?["due"]:[];
 const keys=[...optional.filter(k=>Object.hasOwn(e,k)),"topic","status","source","observed","note",...(e.status==="confirmed"?fields[e.topic as Topic]:[])];
 if(keys.length!==Object.keys(e).length||!keys.every(k=>typeof e[k]==="string" && e[k].trim()===e[k] &&
   e[k].length>=1 && e[k].length<=200 && !/[\u0000-\u001f]/.test(e[k])))return false;
 if(!date(e.observed)||e.observed>today || e.source.length<3 || e.note.length<3)return false;
 if(e.status!=="confirmed")return !e.due||(date(e.due)&&e.due>=e.observed);
 // Keep a partial inventory, but never count an unknown replacement as completion.
 const placeholder=/^(?:unknown|unreported|none|n\/?a|not (?:available|reported|known|applicable)|tbd|-)$/i;
 if(Object.entries(e).some(([key,value])=>placeholder.test(value)&&
    !(e.topic==='fleet'&&key==='replacement'&&value==='unknown')))return false;
 if(["departmentregistry","provideraddress"].includes(e.topic))return !/^(unknown|n\/?a|none|unreported|not reported|tbd|-)$/i.test(e.value);
 if(e.effective&&(!date(e.effective)||e.effective>e.observed))return false;
 for(const k of ["serviceEnd","through","awarded"])if(e[k]&&!date(e[k]))return false;
 if(e.through && (!e.effective||e.through<e.effective||e.through<today))return false;
 if(e.awarded && e.awarded>e.observed)return false;
 if(e.currency&&(!/^[A-Z]{3}$/.test(e.currency)||!Intl.supportedValuesOf('currency').includes(e.currency)))return false;
 if(e.topic!=="finance"){
   const money=e.price||e.amount||e.limitAmount;
   if(!!money!==!!e.currency || (money&&!/^(0|[1-9]\d{0,13})(\.\d{1,2})?$/.test(money)))return false;
 }
 for(const k of ["crew","calls","transports","frontline","reserve"])
   if(e[k]&&!/^(0|[1-9]\d{0,7})$/.test(e[k]))return false;
 if(e.crew==="0"||((e.calls||e.transports)&&!e.year))return false;
 if(e.year&&(!/^20\d\d$/.test(e.year)||e.year>e.observed.slice(0,4)))return false;
 if(e.fiscalYear&&!/^20\d\d$/.test(e.fiscalYear))return false;
 if(e.topic==="vehicles"&&Number(e.frontline||0)+Number(e.reserve||0)>Number(e.units))return false;
 if(e.topic==="finance")return date(e.start)&&date(e.end)&&e.start<=e.end&&e.end<=e.observed&&
   /^(0|[1-9]\d{0,13})(\.\d{1,2})?$/.test(e.amount)&&/^[A-Z]{3}$/.test(e.currency);
 if(e.topic==="vehicles")return /^[1-9]\d{0,5}$/.test(e.units);
 if(e.topic==="fleet"){
   for(const key of ["deployed","purchased","warranty","replaceDate"])if(e[key]&&!date(e[key]))return false;
   if(e.purchased&&e.deployed&&e.deployed<e.purchased)return false;
   if(e.replacement!=='unknown'&&[e.purchased,e.deployed].some(d=>d&&e.replacement<d.slice(0,4)))return false;
   for(const end of [e.warranty,e.serviceEnd,e.replaceDate]){
     if(end&&((e.purchased&&end<e.purchased)||(e.deployed&&end<e.deployed)))return false;
   }
   if(e.deployed>e.observed||e.purchased>e.observed||(e.replaceDate&&e.replaceDate.slice(0,4)!==e.replacement))return false;
 }
 if(e.topic==="outcome")return date(e.start)&&date(e.end)&&e.start<=e.end&&e.end<=e.observed &&
    /^(0|[1-9]\d{0,7})$/.test(e.numerator)&&/^[1-9]\d{0,7}$/.test(e.denominator)&&Number(e.numerator)<=Number(e.denominator);
 if(e.topic==="fleet")return /^[1-9]\d{0,5}$/.test(e.units)&&(/^(20\d\d|unknown)$/.test(e.replacement));
 return true;
}

const listing = `WITH tasks AS (
 SELECT t.*,r.entry->>'due' AS due,CASE WHEN r.entry->>'status'='confirmed' AND (
    (t.topic='fleet' AND coalesce(r.entry->>'replacement','unknown')='unknown')
    OR (t.topic='outcome' AND (nullif(r.entry->>'cohort','') IS NULL OR nullif(r.entry->>'unit','') IS NULL))
    OR (r.entry->>'through')<to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD')
   ) THEN 'follow-up' ELSE coalesce(r.entry->>'status','open') END AS status
 FROM (
   SELECT * FROM atlas_field.tasks
   UNION ALL
   SELECT x.state,x.slug,x.task,x.entry->>'topic',2::smallint,'Workspace report',p.payload->>'name'
   FROM atlas_field.current_reviews x JOIN atlas_private.profiles p USING(state,slug)
   WHERE x.task LIKE 'extra-%' AND NOT EXISTS (
     SELECT FROM atlas_field.tasks a WHERE a.state=x.state AND a.slug=x.slug AND a.task=x.task)
 ) t LEFT JOIN atlas_field.current_reviews r USING(state,slug,task)
 WHERE ($1='ALL' OR t.state=$1) AND ($2='all' OR t.topic=$2)
), pending AS (SELECT * FROM tasks WHERE status<>'confirmed')
SELECT count(*)::int AS total,count(*) FILTER(WHERE status='confirmed')::int AS done,
 count(*) FILTER(WHERE status='follow-up')::int AS flagged,
 (SELECT coalesce(json_agg(p),'[]') FROM (
 SELECT * FROM pending ORDER BY coalesce(due<=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD'),false) DESC,
 (status='disputed') DESC,priority,name,state,slug,task LIMIT 20 OFFSET $3) p) AS items FROM tasks`;
const history = `SELECT
 (SELECT coalesce(json_agg(t ORDER BY priority,task),'[]') FROM atlas_field.tasks t WHERE state=$1 AND slug=$2) AS items,
 (SELECT coalesce(json_agg(r ORDER BY task,revision DESC),'[]') FROM
 (SELECT task,revision,entry,recorded FROM atlas_field.reviews WHERE state=$1 AND slug=$2) r) AS reviews`;
// Join on the full retained identity. Never search superseded reports or expose editor IDs.
const directory = `WITH candidates AS (
 SELECT p.state,p.slug,p.payload->>'name' AS name,
   (SELECT count(*)::int FROM jsonb_array_elements(coalesce(p.payload->'points','[]'::jsonb)) AS site
      WHERE site->>'slug'=p.slug AND ($7='' OR site->'registry'->>'countyFips'=$7)) AS sites,
   coalesce(m.reports,'[]'::jsonb) AS reports
 FROM atlas_private.profiles p
 LEFT JOIN (
   SELECT r.state,r.slug, jsonb_agg(jsonb_build_object('task',r.task,'entry',r.entry) ORDER BY r.task) AS reports
   FROM atlas_field.current_reviews r JOIN atlas_private.profiles subject USING(state,slug)
   WHERE ($1='ALL' OR r.state=$1) AND r.entry->>'status'='confirmed'
     AND (r.entry->>'through' IS NULL OR r.entry->>'through'>=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD'))
     AND (r.entry->>'topic'<>'outcome' OR (nullif(r.entry->>'cohort','') IS NOT NULL AND nullif(r.entry->>'unit','') IS NOT NULL))
     AND ($8<>'missing' OR $2<>'fleet' OR coalesce(r.entry->>'replacement','unknown')<>'unknown')
     AND ($2='all' OR r.entry->>'topic'=$2)
     AND ($4='' OR r.entry->>'replacement' BETWEEN $4 AND $5)
     AND ($9::text='' OR strpos(lower(coalesce(r.entry->>$9,CASE WHEN $9='model' THEN r.entry->>'equipment' END,'')),lower($3))>0)
     AND ($9<>'' OR $3='' OR strpos(lower(subject.payload->>'name'),lower($3))>0 OR EXISTS (
       SELECT FROM jsonb_each_text(r.entry) AS v WHERE v.key NOT IN ('source','note','status','topic')
       AND strpos(lower(v.value),lower($3))>0))
   GROUP BY r.state,r.slug
 ) m USING(state,slug)
 WHERE ($1='ALL' OR p.state=$1)
 AND ($7='' OR EXISTS (
   SELECT FROM jsonb_array_elements(p.payload->'points') AS site
   WHERE site->>'slug'=p.slug AND site->'registry'->>'countyFips'=$7
 ))
 AND ($9='' OR m.reports IS NOT NULL)
 AND ($3='' OR strpos(lower(p.payload->>'name'),lower($3))>0 OR m.reports IS NOT NULL)
), selected AS (
 SELECT * FROM candidates WHERE CASE WHEN $8='missing' THEN jsonb_array_length(reports)=0
 WHEN $8='confirmed' OR $4<>'' THEN jsonb_array_length(reports)>0 ELSE true END
), field_totals AS (
 SELECT c.state,report->'entry'->>'topic' AS topic,pair.key AS field,
 count(DISTINCT c.slug)::int AS providers
 FROM candidates c
 CROSS JOIN LATERAL jsonb_array_elements(c.reports) AS records(report)
 CROSS JOIN LATERAL jsonb_each_text(report->'entry') AS pair
 WHERE pair.key NOT IN ('status','topic','source','observed','note','due')
 AND lower(btrim(pair.value)) NOT IN ('','unknown','not reported','unreported','n/a','none','tbd','-')
 GROUP BY c.state,report->'entry'->>'topic',pair.key
), by_state AS (
 SELECT state,count(*) AS providers,count(*) FILTER(WHERE jsonb_array_length(reports)>0) AS confirmed
 FROM candidates GROUP BY state
)
SELECT count(*)::int AS total, count(*) FILTER (WHERE sites>0)::int AS mapped,
 coalesce(sum(sites),0)::int AS locations,
 count(*) FILTER(WHERE jsonb_array_length(reports)>0)::int AS reviewed,
 (SELECT coalesce(json_agg(b ORDER BY state),'[]') FROM by_state b) AS coverage,
 (SELECT coalesce(json_agg(f ORDER BY state,topic,field),'[]') FROM field_totals f) AS "fieldCounts",
 (SELECT coalesce(json_agg(s),'[]') FROM
 (SELECT * FROM selected ORDER BY name,state,slug LIMIT 20 OFFSET $6) s) AS items FROM selected`;

const insert = `INSERT INTO atlas_field.reviews(state,slug,task,revision,editor,entry)
 SELECT p.state,p.slug,$3,$4::integer+1,$5,$6::jsonb FROM atlas_private.profiles p
 WHERE p.state=$1 AND p.slug=$2 AND
 (EXISTS(SELECT FROM atlas_field.tasks WHERE state=$1 AND slug=$2 AND task=$3 AND topic=$6::jsonb->>'topic')
 OR (($3='extra-'||($6::jsonb->>'topic') OR
      $3 ~ ('^extra-'||($6::jsonb->>'topic')||'-[0-9a-f]{16}$')) AND NOT EXISTS(
 SELECT FROM atlas_field.tasks WHERE state=$1 AND slug=$2 AND task=$3)))
 AND $4::integer=coalesce((SELECT max(revision) FROM atlas_field.reviews WHERE state=$1 AND slug=$2 AND task=$3),0)
 ON CONFLICT DO NOTHING RETURNING revision`;

// Mounted only after the same-origin workspace middleware and private cache headers.
export function mountFieldReview(router:IRouter,states:Set<string>,slugPattern:RegExp){
 const handle=(directoryView=false):RequestHandler=>async(req,res)=>{
   if(!req.isAuthenticated()||req.headers["x-atlas-workspace"]!==req.user.id ||
      !agencyWorkspaceRole(req.user.id) || (req.method==="POST" && agencyWorkspaceRole(req.user.id)!=="editor")){
     res.sendStatus(403);return;
   }
   const {state,slug}=req.params;
   if(typeof state!=="string"||!(states.has(state)||(!slug&&state==="ALL"))){res.sendStatus(404);return;}
   try{
     if(!slug){
       const {topic,page,identity,family="all"}=req.query;
       if(directoryView && identity!==undefined){
         if(typeof family!=='string'||!['all','priority','NPI','STATE-EMS','FDID','NERIS','other'].includes(family)||
            state==='ALL'||typeof identity!=='string'||!['exceptions','unlinked','held','ambiguous','duplicate','exact','unsupported'].includes(identity)||
            typeof page!=='string'||!/^\d{1,5}$/.test(page)){res.sendStatus(400);return;}
         res.json(await identityQueue(state,identity,Number(page),family));return;
       }
       if(typeof topic!=="string"||!(topic==="all"||Object.hasOwn(fields,topic))||
          typeof page!=="string"||!/^\d{1,5}$/.test(page)){res.sendStatus(400);return;}
       if(directoryView){
         const {q,from,to,county='',scope='',attribute=''}=req.query;
         if(typeof attribute!=="string"||!['','model','manufacturer','role','level','service','measure','start','end','population','station','payer','authority','deployment'].includes(attribute)||
            (attribute && (typeof q!=='string'||!q.trim()))){res.sendStatus(400);return;}
         if(typeof county!=="string"||(county!==''&&!/^[0-9]{5}$/.test(county))||
            typeof scope!=="string"||!['','all','missing','confirmed'].includes(scope)||
            (scope==='missing'&&(from||to||q))){
            res.sendStatus(400);return;
         }
         if(typeof q!=="string"||q.length>100||typeof from!=="string"||typeof to!=="string"||
            !((!from&&!to)||(/^20\d{2}$/.test(from)&&/^20\d{2}$/.test(to)&&from<=to))){
            res.sendStatus(400);return;
         }
         res.json((await pool.query(directory,[state,topic,q.trim(),from,to,Number(page)*20,county,scope||(topic==='all'?'all':'confirmed'),attribute])).rows[0]);return;
       }
       res.json((await pool.query(listing,[state,topic,Number(page)*20])).rows[0]);return;
     }
     if(typeof slug!=="string"||!slugPattern.test(slug)||
        (slug.startsWith("registry/usfa:")&&!slug.startsWith("registry/usfa:"+state+":"))){res.sendStatus(404);return;}
     if(req.method!=="POST"){
       res.json((await pool.query(history,[state,slug])).rows[0]);return;
     }
     const {task,revision,entry}=req.body??{};
     if(!req.is("application/json")||typeof task!=="string"||!/^[a-z0-9-]{1,50}$/.test(task)||
       !Number.isSafeInteger(revision)||revision<0||revision>1000000||
       !validEntry(entry,new Date().toISOString().slice(0,10))){res.sendStatus(400);return;}
     if(['departmentregistry','provideraddress'].includes(entry.topic)&&task!=='extra-'+entry.topic){
       res.sendStatus(400);return;
     }
     const result=await pool.query(insert,[state,slug,task,revision,req.user.id,JSON.stringify(entry)]);
     if(result.rowCount!==1){res.sendStatus(409);return;}
     res.status(201).json(result.rows[0]);
   }catch{res.sendStatus(503);}
 };
 router.get("/field/directory/:state",handle(true));
 router.get("/field/queue/:state",handle());
 router.get("/field/profile/:state/:slug",handle());
 router.post("/field/profile/:state/:slug",handle());
}
