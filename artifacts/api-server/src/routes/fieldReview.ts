import type { IRouter, RequestHandler } from "express";
import { pool } from "@workspace/db";
import { agencyWorkspaceRole } from "../middlewares/agencyWorkspaceAccess";

const fields = {
 operator:["operator","site"], medical:["director","base"], leadership:["leader","role"],
 grant:["recipient","award"], fleet:["equipment","custodian","units","replacement"],
 outcome:["measure","start","end","numerator","denominator"]
};
type Topic = keyof typeof fields;
function date(value:string){
 return /^20\d\d-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) &&
 new Date(value).toISOString().slice(0,10)===value;
}
export function validEntry(e:Record<string,string>, today:string){
 if(!e || typeof e!=="object" || typeof e.topic!=="string"||!Object.hasOwn(fields,e.topic) ||
   !["confirmed","follow-up"].includes(e.status))return false;
 const keys=["topic","status","source","observed","note",...(e.status==="confirmed"?fields[e.topic as Topic]:[])];
 if(keys.length!==Object.keys(e).length||!keys.every(k=>typeof e[k]==="string" && e[k].trim()===e[k] &&
   e[k].length>=1 && e[k].length<=200 && !/[\u0000-\u001f]/.test(e[k])))return false;
 if(!date(e.observed)||e.observed>today || e.source.length<3 || e.note.length<3)return false;
 if(e.status==="follow-up")return true;
 if(e.topic==="outcome")return date(e.start)&&date(e.end)&&e.start<=e.end&&e.end<=e.observed &&
    /^(0|[1-9]\d{0,7})$/.test(e.numerator)&&/^[1-9]\d{0,7}$/.test(e.denominator)&&Number(e.numerator)<=Number(e.denominator);
 if(e.topic==="fleet")return /^[1-9]\d{0,5}$/.test(e.units)&&(/^(20\d\d|unknown)$/.test(e.replacement));
 return true;
}

const listing = `WITH tasks AS (
 SELECT t.*,coalesce(r.entry->>'status','open') AS status
 FROM atlas_field.tasks t LEFT JOIN atlas_field.current_reviews r USING(state,slug,task)
 WHERE ($1='ALL' OR t.state=$1) AND ($2='all' OR t.topic=$2)
), pending AS (SELECT * FROM tasks WHERE status<>'confirmed')
SELECT count(*)::int AS total,count(*) FILTER(WHERE status='confirmed')::int AS done,
 count(*) FILTER(WHERE status='follow-up')::int AS flagged,
 (SELECT coalesce(json_agg(p),'[]') FROM (
 SELECT * FROM pending ORDER BY priority,name,state,slug,task LIMIT 20 OFFSET $3) p) AS items FROM tasks`;
const history = `SELECT
 (SELECT coalesce(json_agg(t ORDER BY priority,task),'[]') FROM atlas_field.tasks t WHERE state=$1 AND slug=$2) AS items,
 (SELECT coalesce(json_agg(r ORDER BY task,revision DESC),'[]') FROM
 (SELECT task,revision,entry,recorded FROM atlas_field.current_reviews WHERE state=$1 AND slug=$2) r) AS reviews`;
const insert = `INSERT INTO atlas_field.reviews(state,slug,task,revision,editor,entry)
 SELECT p.state,p.slug,$3,$4::integer+1,$5,$6::jsonb FROM atlas_private.profiles p
 WHERE p.state=$1 AND p.slug=$2 AND
 (EXISTS(SELECT FROM atlas_field.tasks WHERE state=$1 AND slug=$2 AND task=$3 AND topic=$6::jsonb->>'topic')
 OR ($3='extra-'||($6::jsonb->>'topic') AND NOT EXISTS(
 SELECT FROM atlas_field.tasks WHERE state=$1 AND slug=$2 AND topic=$6::jsonb->>'topic')))
 AND $4::integer=coalesce((SELECT max(revision) FROM atlas_field.reviews WHERE state=$1 AND slug=$2 AND task=$3),0)
 ON CONFLICT DO NOTHING RETURNING revision`;

// Mounted only after the same-origin workspace middleware and private cache headers.
export function mountFieldReview(router:IRouter,states:Set<string>,slugPattern:RegExp){
 const handle:RequestHandler=async(req,res)=>{
   if(!req.isAuthenticated()||req.headers["x-atlas-workspace"]!==req.user.id ||
      !agencyWorkspaceRole(req.user.id) || (req.method==="POST" && agencyWorkspaceRole(req.user.id)!=="editor")){
     res.sendStatus(403);return;
   }
   const {state,slug}=req.params;
   if(typeof state!=="string"||!(states.has(state)||(!slug&&state==="ALL"))){res.sendStatus(404);return;}
   try{
     if(!slug){
       const {topic,page}=req.query;
       if(typeof topic!=="string"||!(topic==="all"||Object.hasOwn(fields,topic))||
          typeof page!=="string"||!/^\d{1,5}$/.test(page)){res.sendStatus(400);return;}
       res.json((await pool.query(listing,[state,topic,Number(page)*20])).rows[0]);return;
     }
     if(typeof slug!=="string"||!slugPattern.test(slug)){res.sendStatus(404);return;}
     if(req.method!=="POST"){
       res.json((await pool.query(history,[state,slug])).rows[0]);return;
     }
     const {task,revision,entry}=req.body??{};
     if(!req.is("application/json")||typeof task!=="string"||!/^[a-z0-9-]{1,50}$/.test(task)||
       !Number.isSafeInteger(revision)||revision<0||revision>1000000||
       !validEntry(entry,new Date().toISOString().slice(0,10))){res.sendStatus(400);return;}
     const result=await pool.query(insert,[state,slug,task,revision,req.user.id,JSON.stringify(entry)]);
     if(result.rowCount!==1){res.sendStatus(409);return;}
     res.status(201).json(result.rows[0]);
   }catch{res.sendStatus(503);}
 };
 router.get("/field/queue/:state",handle);
 router.get("/field/profile/:state/:slug",handle);
 router.post("/field/profile/:state/:slug",handle);
}
