import {FEED_SCOPE_IDS,FEED_SOURCE_URL,validateDiscoveryFeed,type DiscoveryFeed,type FeedScope} from './recurringDiscoveryContract';
import {publishableDiscoveryFeed,type ScopeResult} from './recurringDiscovery';
import {collectDiscoveryScope} from './recurringDiscoveryCollector';
import {boundedJson} from './publicIntelligenceDiscovery';

/** Fixed public sources only. In-memory fallback never initializes or publishes the GitHub branch. */
export function createRecurringDiscoveryService(
 fetcher:typeof fetch=fetch,
 clock=Date.now,
 collect:(id:FeedScope,now:number)=>Promise<ScopeResult>=(id,now)=>collectDiscoveryScope(id,now,fetcher),
){
 let cached:DiscoveryFeed|undefined,expires=0,failedUntil=0,pending:Promise<DiscoveryFeed>|undefined;
 async function load():Promise<DiscoveryFeed>{
  const response=await fetcher(FEED_SOURCE_URL,{headers:{Accept:'application/json, text/plain'},redirect:'error',signal:AbortSignal.timeout(5_000)});
  if(response.status!==404){
   if(!response.ok)throw Error('Public snapshot unavailable.');
   // GitHub raw serves JSON as text/plain; retain streaming byte limits.
   return validateDiscoveryFeed(await boundedJson(new Response(response.body,{status:response.status,headers:{'content-type':'application/json','content-length':response.headers.get('content-length')??'0'}}),'ATLAS feed'),clock());
  }
  await response.body?.cancel();
  const now=clock();
  // Exactly fifteen fixed first pages, in parallel, no retries. Adapters enforce 15s/2MB limits.
  const results=await Promise.all(FEED_SCOPE_IDS.map(id=>collect(id,now)));
  return publishableDiscoveryFeed(cached,results,now);
 }
 return async():Promise<DiscoveryFeed>=>{
  if(pending)return pending;
  if(clock()<failedUntil)throw Error('Public discovery temporarily unavailable.');
  if(cached&&clock()<expires)return cached;
  pending=load().then(feed=>{cached=feed;expires=clock()+15*60_000;return feed;})
   .catch(()=>{failedUntil=clock()+60_000;throw Error('Public discovery unavailable or invalid.');})
   .finally(()=>{pending=undefined;});
  return pending;
 };
}
