import {createHash} from 'node:crypto';
import {boundedJson} from './publicIntelligenceDiscovery';
import {localWatches,localStates,localScopeIds,laTopics,laEndpoint,laFields,laMatches,laRecordUrl,matterUrl,localDay,validateLocalSample,reconcileLocalSample,type LocalAward,type LocalDocument,type LocalSample,type LocalScope,type LaTopic} from './localProcurementContract';
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const text=(x:unknown,n:number)=>typeof x==='string'&&x.trim()&&x.length<=n&&!/[\u0000-\u001f\u007f]/.test(x)?x.trim():null;
const day=(x:unknown)=>typeof x==='string'&&localDay(x.slice(0,10))?x.slice(0,10):null;
const blank=(id:string,runAt:string):LocalScope=>({id,status:'unavailable',attemptedAt:runAt,lastSuccess:null,document:null,awards:[],sourceRows:0,withheld:0,hasMore:false});
async function bodyDigest(res:Response,format:'pdf'|'html'){
 const max=24*1024*1024,type=res.headers.get('content-type')??'';
 if(!res.ok||!res.body||Number(res.headers.get('content-length')??0)>max||!(format==='pdf'?/application\/pdf/i.test(type):/text\/html/i.test(type)))throw Error('Unexpected local document response');
 const reader=res.body.getReader(),hash=createHash('sha256');let bytes=0,head=Buffer.alloc(0);
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>max){await reader.cancel();throw Error('Local document byte cap');}if(head.length<512)head=Buffer.concat([head,Buffer.from(value.slice(0,512-head.length))]);hash.update(value);}}finally{reader.releaseLock();}
 if(!bytes||format==='pdf'&&!head.subarray(0,5).equals(Buffer.from('%PDF-'))||format==='html'&&!/<(?:!doctype\s+html|html|head|body)\b/i.test(head.toString()))throw Error('Local document signature mismatch');
 return {sha256:hash.digest('hex'),bytes};
}
async function fetchMatter(w:typeof localWatches[number],fetcher:typeof fetch):Promise<LocalDocument['matter']>{
 const url=matterUrl(w);if(!url||!w.matter)return null;
 const x=await boundedJson(await fetcher(url,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)}),'Legistar');
 if(!obj(x)||x.MatterId!==w.matter.id||typeof x.MatterGuid!=='string'||x.MatterGuid.toUpperCase()!==w.matter.guid||x.MatterRestrictViewViaWeb!==false)throw Error('Legislative native identity or public status unverified');
 const title=text(x.MatterTitle,2000),file=text(x.MatterFile,160),status=text(x.MatterStatusName,160),body=text(x.MatterBodyName,300);
 if(!title||!file||!status||!body)throw Error('Missing legislative source fields');
 return {title,file,status,body,passedDay:day(x.MatterPassedDate),enactedDay:day(x.MatterEnactmentDate),version:text(x.MatterVersion,80)};
}
async function checkWatch(w:typeof localWatches[number],runAt:string,fetcher:typeof fetch):Promise<LocalScope>{
 const result=blank(w.id,runAt);
 try{
  const url=new URL(w.url);url.hash='';
  const bytes=await bodyDigest(await fetcher(url,{redirect:'error',headers:{Accept:w.format==='pdf'?'application/pdf':'text/html'},signal:AbortSignal.timeout(35000)}),w.format);
  let matter:LocalDocument['matter']=null;let partial=false;
  if(w.matter)try{matter=await fetchMatter(w,fetcher);}catch{partial=true;}
  return {...result,status:partial?'partial':'retrieved',lastSuccess:runAt,document:{id:w.id,format:w.format,...bytes,change:'baseline',matter}};
 }catch{return result;}
}
export function laQuery(topic:LaTopic,now:number){
 const u=new URL(laEndpoint),start=new Date(now-1095*86400000).toISOString().slice(0,10),end=new Date(now).toISOString().slice(0,10);
 const filter=['name','opptitle'].flatMap(f=>laTopics[topic].map(term=>"lower("+f+") like '%"+term+"%'")).join(' OR ');
 u.searchParams.set('$select',laFields);u.searchParams.set('$where',"awarddate >= '"+start+"T00:00:00' AND awarddate <= '"+end+"T23:59:59.999' AND ("+filter+")");
 u.searchParams.set('$order','awarddate DESC, :id ASC');u.searchParams.set('$limit','26');return u;
}
async function checkLa(topic:LaTopic,now:number,fetcher:typeof fetch):Promise<LocalScope>{
 const runAt=new Date(now).toISOString(),result=blank('la-'+topic,runAt);
 try{
  const raw=await boundedJson(await fetcher(laQuery(topic,now),{redirect:'error',headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)}),'LA RAMP');
  if(!Array.isArray(raw)||raw.length>26)throw Error('Unexpected LA awards page');
  const unique=new Map<string,LocalAward>(),conflicts=new Set<string>(),start=new Date(now-1095*86400000).toISOString().slice(0,10);
  for(const z of raw.slice(0,25)){
   if(!obj(z))continue;
   const id=text(z.source_id,120),title=[text(z.name,500),text(z.opptitle,500)].filter(Boolean).join(' · '),department=text(z.awarddept,300),awardDay=day(z.awarddate);
   if(!id||!/^[A-Za-z0-9:_-]+$/.test(id)||!title||title.length>1000||!laMatches(title,topic)||!department||!awardDay||awardDay<start||awardDay>runAt.slice(0,10))continue;
   const amount=typeof z.awardamt==='number'||typeof z.awardamt==='string'&&z.awardamt.trim()?Number(z.awardamt):NaN;
   const row={id,title,department,contract:text(z.contractno,160),opportunity:text(z.oppid,160),awardDay,expires:day(z.expdate),amount:Number.isFinite(amount)&&Math.abs(amount)<=1e15?amount:null,vendor:text(z.vendorname,300),url:laRecordUrl(id)};
   const old=unique.get(id);if(old&&JSON.stringify(old)!==JSON.stringify(row))conflicts.add(id);else unique.set(id,row);
  }
  const awards=[...unique.values()].filter(r=>!conflicts.has(r.id)),sourceRows=Math.min(25,raw.length),withheld=sourceRows-awards.length,hasMore=raw.length===26;
  return {...result,status:withheld||hasMore?'partial':'retrieved',lastSuccess:runAt,awards,sourceRows,withheld,hasMore};
 }catch{return result;}
}
export async function collectLocalState(state:string,prior:LocalSample|undefined,now:number,fetcher:typeof fetch=fetch){
 if(!localStates.includes(state))throw Error('Invalid local state');
 const scopes:LocalScope[]=[],ids=localScopeIds(state),runAt=new Date(now).toISOString();
 for(const id of ids){const w=localWatches.find(w=>w.id===id);scopes.push(w?await checkWatch(w,runAt,fetcher):await checkLa(id.slice(3) as LaTopic,now,fetcher));}
 return reconcileLocalSample(state,prior,scopes,now);
}
export function createLocalProcurementService(fetcher:typeof fetch=fetch,clock=Date.now){
 const cache=new Map<string,{sample:LocalSample;expires:number}>(),pending=new Map<string,Promise<LocalSample>>();
 return async(state:string)=>{
  if(!localStates.includes(state)||!localScopeIds(state).length)throw Error('No direct local source adapter configured');
  const cached=cache.get(state);if(cached&&cached.expires>clock())return cached.sample;
  const existing=pending.get(state);if(existing)return existing;
  const task=(async()=>{const res=await fetcher('https://raw.githubusercontent.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/refs/heads/atlas/public-discovery-feed/local/'+state+'.json',{redirect:'error',signal:AbortSignal.timeout(7000)});
   if(!res.ok)throw Error('Local source snapshot unavailable');
   const sample=validateLocalSample(await boundedJson(new Response(res.body,{status:res.status,headers:{'content-type':'application/json','content-length':res.headers.get('content-length')??'0'}}),'Local procurement sample'),state,clock());
   cache.set(state,{sample,expires:clock()+900000});return sample;
  })().finally(()=>pending.delete(state));pending.set(state,task);return task;
 };
}
