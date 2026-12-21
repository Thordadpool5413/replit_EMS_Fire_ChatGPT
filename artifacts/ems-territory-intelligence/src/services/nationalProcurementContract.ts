/** Bounded state source samples, not verified buying intent or an opportunity store. */
import {FEDERAL_STATES,federalAwardUrl} from './federalDiscoveryContract';
export const nationalStates=FEDERAL_STATES;
export const nationalScopes=['fema','grants','defibrillator','resuscitation','ventilator','ambulance','epcr'] as const;
export type NationalScope=typeof nationalScopes[number];
export const nationalScopeLimit=(id:NationalScope)=>id==='fema'?50:25;
export type NationalRecord={id:string;number:string;recipient:string;amount:number|null;fiscalYear:number|null;start:string|null;end:string|null;url:string};
export type NationalScopeSample={id:NationalScope;status:'ok'|'partial'|'unavailable'|'not-checked';attemptedAt:string|null;lastSuccess:string|null;sourceRows:number;withheld:number;hasMore:boolean;records:NationalRecord[]};
export type NationalSample={schemaVersion:1;state:string;runAt:string;scopes:NationalScopeSample[]};
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const keys=(x:Record<string,unknown>,fields:string[])=>Object.keys(x).length===fields.length&&fields.every(f=>Object.hasOwn(x,f));
const str=(x:unknown,n:number):x is string=>typeof x==='string'&&x.length<=n&&!!x.trim()&&!/[\u0000-\u001f\u007f]/.test(x);
const iso=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const day=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const integer=(x:unknown,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max;
export function nationalRecordUrl(scope:NationalScope,id:string){
 if(scope!=='fema')return federalAwardUrl(id);
 const u=new URL('https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants');
 u.searchParams.set('$filter',"id eq '"+id+"'");return u.toString();
}
export function nationalDailyScopes(now:number):NationalScope[]{
 const topics=nationalScopes.slice(2);
 return ['fema','grants',topics[Math.floor(now/86400000)%topics.length]];
}
export function emptyNationalScope(id:NationalScope):NationalScopeSample{return {id,status:'not-checked',attemptedAt:null,lastSuccess:null,sourceRows:0,withheld:0,hasMore:false,records:[]};}
export function validateNationalSample(raw:unknown,state:string,now=Date.now()):NationalSample{
 if(!nationalStates.includes(state)||!object(raw)||!keys(raw,['schemaVersion','state','runAt','scopes'])||raw.schemaVersion!==1||raw.state!==state||!iso(raw.runAt)||Date.parse(raw.runAt)>now+60_000||!Array.isArray(raw.scopes)||raw.scopes.length!==nationalScopes.length)throw Error('Invalid national state sample');
 const runAt=raw.runAt,ids=new Set<NationalScope>(),scopes:NationalScopeSample[]=[];
 for(const value of raw.scopes){
  if(!object(value)||!keys(value,['id','status','attemptedAt','lastSuccess','sourceRows','withheld','hasMore','records'])||!nationalScopes.includes(value.id as NationalScope)||ids.has(value.id as NationalScope)||!['ok','partial','unavailable','not-checked'].includes(String(value.status)))throw Error('Invalid national scope');
  const id=value.id as NationalScope,limit=nationalScopeLimit(id),status=value.status as NationalScopeSample['status'];
  if(!(value.attemptedAt===null||iso(value.attemptedAt)&&value.attemptedAt<=runAt)||!(value.lastSuccess===null||iso(value.lastSuccess)&&typeof value.attemptedAt==='string'&&value.lastSuccess<=value.attemptedAt)||!integer(value.sourceRows,limit)||!integer(value.withheld,limit)||typeof value.hasMore!=='boolean'||!Array.isArray(value.records)||value.records.length+value.withheld!==value.sourceRows)throw Error('Invalid national scope counters');
  if(status==='unavailable'&&value.lastSuccess===value.attemptedAt||status==='not-checked'&&(value.attemptedAt!==null||value.lastSuccess!==null)||status!=='not-checked'&&value.attemptedAt===null||['ok','partial'].includes(status)&&value.lastSuccess!==value.attemptedAt||status==='ok'&&(value.hasMore||value.withheld>0)||status==='partial'&&!value.hasMore&&!value.withheld||value.lastSuccess===null&&(value.records.length||value.sourceRows||value.withheld||value.hasMore))throw Error('Inconsistent national scope status');
  const rows:NationalRecord[]=[],seen=new Set<string>();
  for(const x of value.records){
   if(!object(x)||!keys(x,['id','number','recipient','amount','fiscalYear','start','end','url'])||!str(x.id,id==='fema'?100:240)||!/^[A-Za-z0-9_-]+$/.test(x.id)||seen.has(x.id)||id!=='fema'&&!x.id.startsWith(id==='grants'?'ASST_NON_':'CONT_AWD_')||!str(x.number,240)||!str(x.recipient,300)||!(x.amount===null||typeof x.amount==='number'&&Number.isFinite(x.amount)&&Math.abs(x.amount)<=1e15)||!(id==='fema'?integer(x.fiscalYear,2100)&&x.fiscalYear>=2010&&x.start===null&&x.end===null:x.fiscalYear===null&&(x.start===null||day(x.start))&&(x.end===null||day(x.end)))||typeof x.start==='string'&&typeof x.end==='string'&&x.end<x.start||x.url!==nationalRecordUrl(id,x.id))throw Error('Invalid or duplicate national source record');
   seen.add(x.id);rows.push({id:x.id,number:x.number,recipient:x.recipient,amount:x.amount as number|null,fiscalYear:x.fiscalYear as number|null,start:x.start as string|null,end:x.end as string|null,url:x.url as string});
  }
  ids.add(id);scopes.push({id,status,attemptedAt:value.attemptedAt as string|null,lastSuccess:value.lastSuccess as string|null,sourceRows:value.sourceRows,withheld:value.withheld,hasMore:value.hasMore,records:rows});
 }
 return {schemaVersion:1,state,runAt,scopes:nationalScopes.map(id=>scopes.find(s=>s.id===id)!)};
}
export function reconcileNationalSample(state:string,prior:NationalSample|undefined,attempts:NationalScopeSample[],now:number):NationalSample{
 const runAt=new Date(now).toISOString(),expected=nationalDailyScopes(now);
 if(attempts.length!==expected.length||new Set(attempts.map(a=>a.id)).size!==expected.length||expected.some(id=>!attempts.some(a=>a.id===id)))throw Error('All scheduled scope outcomes required');
 if(prior){prior=validateNationalSample(prior,state,now);if(prior.runAt>=runAt)throw Error('National state sample clock did not advance');}
 const scopes=nationalScopes.map(id=>{
  const old=prior?.scopes.find(s=>s.id===id)??emptyNationalScope(id),next=attempts.find(s=>s.id===id);
  if(!next)return old;
  if(next.attemptedAt!==runAt||next.status==='not-checked')throw Error('Invalid scheduled scope attempt');
  // Preserve prior successful source rows after outages; absence is never closure.
  return next.status==='unavailable'?{...old,status:'unavailable' as const,attemptedAt:runAt}:next;
 });
 return validateNationalSample({schemaVersion:1,state,runAt,scopes},state,now);
}
