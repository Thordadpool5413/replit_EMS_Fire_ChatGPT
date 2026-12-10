import {fetchFemaDiscovery,boundedJson} from './publicIntelligenceDiscovery';
import {fetchFederalDiscovery} from './federalSpendingDiscovery';
import {nationalStates,nationalDailyScopes,nationalRecordUrl,emptyNationalScope,reconcileNationalSample,validateNationalSample,type NationalSample,type NationalScope,type NationalScopeSample} from './nationalProcurementContract';
export async function collectNationalState(state:string,prior:NationalSample|undefined,now:number,fetcher:typeof fetch=fetch){
 if(!nationalStates.includes(state))throw Error('Unsupported national jurisdiction');
 const runAt=new Date(now).toISOString(),fromYear=new Date(now).getUTCFullYear()-2,attempts:NationalScopeSample[]=[];
 for(const id of nationalDailyScopes(now)){
  try{
   const result=id==='fema'?await fetchFemaDiscovery({state,fromYear,offset:0},fetcher,now):await fetchFederalDiscovery({state,fromYear,topic:id,page:1},fetcher,now);
   if('warnings' in result&&result.warnings>0)throw Error('Unreliable federal source page');
   const records=result.candidates.map(c=>({id:c.id,number:c.awardNumber,recipient:c.recipient,amount:c.awardAmount,fiscalYear:'fiscalYear' in c?c.fiscalYear:null,start:'startDate' in c?c.startDate:null,end:'endDate' in c?c.endDate:null,url:nationalRecordUrl(id,c.id)}));
   const withheld=result.withheld+result.duplicates,hasMore=result.scopeCapped||('nextOffset' in result?result.nextOffset!==null:result.nextPage!==null);
   attempts.push({id,status:withheld||hasMore?'partial':'ok',attemptedAt:runAt,lastSuccess:runAt,sourceRows:result.sourceRows,withheld,hasMore,records});
  }catch{attempts.push({...emptyNationalScope(id),status:'unavailable',attemptedAt:runAt});}
 }
 return reconcileNationalSample(state,prior,attempts,now);
}
export function createNationalProcurementService(fetcher:typeof fetch=fetch,clock=Date.now){
 const cache=new Map<string,{sample:NationalSample;expires:number}>(),pending=new Map<string,Promise<NationalSample>>();
 return async(state:string):Promise<NationalSample>=>{
  if(!nationalStates.includes(state))throw Error('Invalid national state');
  const cached=cache.get(state);if(cached&&cached.expires>clock())return cached.sample;
  const existing=pending.get(state);if(existing)return existing;
  const request=(async()=>{
   const response=await fetcher('https://raw.githubusercontent.com/Thordadpool5413/replit_EMS_Fire_ChatGPT/refs/heads/atlas/public-discovery-feed/national/'+state+'.json',{headers:{Accept:'application/json, text/plain'},redirect:'error',signal:AbortSignal.timeout(7000)});
   if(!response.ok)throw Error('National source sample unavailable');
   const sample=validateNationalSample(await boundedJson(new Response(response.body,{status:response.status,headers:{'content-type':'application/json','content-length':response.headers.get('content-length')??'0'}}),'National procurement sample'),state,clock());
   cache.set(state,{sample,expires:clock()+15*60000});return sample;
  })().finally(()=>pending.delete(state));
  pending.set(state,request);return request;
 };
}
