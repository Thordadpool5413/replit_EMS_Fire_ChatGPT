import {feedKey,feedIsStale,feedSourceHealth,type DiscoveryFeed,type FeedItem} from './recurringDiscoveryContract';
import type {ProviderRef} from './providerSourceContextCore';

/** Existing reviewed provider/source identities. PIN/contract references are
 * exact native identifiers; a later record with the same reference is only a
 * monitoring lead, not a reviewed lifecycle stage or a new opportunity. */
export const monitoredProcurements=[
 {providerKey:'FDID:IL:CS931',state:'IL',routes:['IL/registry/usfa:IL:CS931','IL/neris/FD17031754'],source:'chicago-contracts',reference:'243444',organizationNames:['CHICAGO FIRE DEPARTMENT','FIRE DEPARTMENT'],label:'Chicago contract 243444',baselineUrl:'https://webapps1.chicago.gov/vcsearch/city/contracts/243444'},
 {providerKey:'FDID:NY:31000',state:'NY',routes:['NY/registry/usfa:NY:31000','NY/neris/FD36047901'],source:'nyc-city-record',reference:'05726W0030001',nativeId:'20251218027',organizationNames:['FIRE DEPARTMENT','FIRE DEPARTMENT CITY OF NEW YORK','FDNY'],label:'FDNY AED bundle award',baselineUrl:'https://a856-cityrecord.nyc.gov/RequestDetail/20251218027'},
 {providerKey:'FDID:NY:31000',state:'NY',routes:['NY/registry/usfa:NY:31000','NY/neris/FD36047901'],source:'nyc-city-record',reference:'05726S0005001',nativeId:'20260610056',organizationNames:['FIRE DEPARTMENT','FIRE DEPARTMENT CITY OF NEW YORK','FDNY'],label:'FDNY ventilator repair agreement',baselineUrl:'https://a856-cityrecord.nyc.gov/RequestDetail/20260610056'},
 {providerKey:'FDID:NY:31000',state:'NY',routes:['NY/registry/usfa:NY:31000','NY/neris/FD36047901'],source:'nyc-city-record',reference:'85726B0014001',nativeId:'20261008007',organizationNames:['DEPARTMENT OF CITYWIDE ADMINISTRATIVE SERVICES','CITYWIDE ADMINISTRATIVE SERVICES','DCAS'],label:'DCAS contract sponsored by FDNY',baselineUrl:'https://a856-cityrecord.nyc.gov/RequestDetail/20261008007'},
 {providerKey:'FDID:NY:31000',state:'NY',routes:['NY/registry/usfa:NY:31000','NY/neris/FD36047901'],source:'nyc-city-record',reference:'05727Y0677',nativeId:'20261112022',organizationNames:['FIRE DEPARTMENT','FIRE DEPARTMENT CITY OF NEW YORK','FDNY'],label:'FDNY supplies and replenishment intent',baselineUrl:'https://a856-cityrecord.nyc.gov/RequestDetail/20261112022'}
] as const;
type Binding=typeof monitoredProcurements[number];
const normalize=(v:string)=>v.toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
export function monitoredProviderKey(ref:ProviderRef){
 const route=ref.state+'/'+ref.source+'/'+ref.id;
 return monitoredProcurements.find(b=>(b.routes as readonly string[]).includes(route))?.providerKey;
}
export type MonitoringMatch={providerKey:string;reference:string;label:string;relation:'same-native-record'|'same-reference-review';item:FeedItem;sourceState:'recent-sample'|'partial-or-stale';baselineUrl:string};
function bindingMatches(binding:Binding,item:FeedItem){
 const c=item.candidate;
 return c.source===binding.source&&c.state===binding.state&&c.recordNumber===binding.reference&&(binding.organizationNames as readonly string[]).includes(normalize(c.organization));
}
export function procurementMonitoringReport(feed:DiscoveryFeed,now=Date.now()){
 const health=feedSourceHealth(feed,now),stale=feedIsStale(feed,now);
 const matches:MonitoringMatch[]=[],unbound:string[]=[],ambiguous:string[]=[];
 for(const item of feed.items){
  const bindings=monitoredProcurements.filter(b=>bindingMatches(b,item));
  if(bindings.length!==1){(bindings.length?ambiguous:unbound).push(feedKey(item.candidate));continue;}
  const b=bindings[0];
  const recent=!stale&&item.lastSeen===feed.runAt&&item.scopes.some(id=>health.scopes.some(s=>s.id===id&&s.status==='ok'&&s.freshness==='recent'));
  matches.push({providerKey:b.providerKey,reference:b.reference,label:b.label,relation:'nativeId' in b&&item.candidate.nativeId===b.nativeId?'same-native-record':'same-reference-review',item,sourceState:recent?'recent-sample':'partial-or-stale',baselineUrl:b.baselineUrl});
 }
 return {runAt:feed.runAt,stale,scopeHealth:health.scopes,conflictingIds:feed.conflictingIds,evicted:feed.evicted,matches,unbound,ambiguous,watch:monitoredProcurements.map(b=>({providerKey:b.providerKey,reference:b.reference,label:b.label,baselineUrl:b.baselineUrl,observations:matches.filter(m=>m.providerKey===b.providerKey&&m.reference===b.reference).length}))};
}

/** Reconcile recurring source metadata against the reviewed baseline. A new
 * record sharing a project number is not an exact purchasing-line match. */
const expected:Record<string,{day:string;kind:string}>={
 '05726W0030001':{day:'2025-12-26',kind:'municipal-award'},
 '05726S0005001':{day:'2026-06-16',kind:'municipal-award'},
 '85726B0014001':{day:'2026-10-15',kind:'municipal-award'},
 '05727Y0677':{day:'2026-11-19',kind:'municipal-intent'}
};
export function resolveMonitoredLifecycle(m:MonitoringMatch){
 const c=m.item.candidate,p=m.reference==='243444'?'chicago-243444':'nyc-pin-'+m.reference,baseline=expected[m.reference];
 const binding=monitoredProcurements.find(b=>b.providerKey===m.providerKey&&b.reference===m.reference&&bindingMatches(b,m.item));
 if(!binding)return {projectId:p,resolution:'identity-review' as const,nextAction:'Withhold this record until its canonical provider and native procurement identity are verified.'};
 if(m.sourceState!=='recent-sample')return {projectId:p,resolution:'stale-or-partial' as const,nextAction:'Retrieve the authoritative current record before updating a purchasing stage.'};
 if(m.relation!=='same-native-record'||!baseline||!('nativeId' in binding)||binding.nativeId!==c.nativeId)return {projectId:p,resolution:'reference-only' as const,nextAction:'Review the new record or contract revision against the exact project and purchasing line; never infer delivery or open competition.'};
 if(c.kind!==baseline.kind||c.publishedDay!==baseline.day||m.item.event==='changed')return {projectId:p,resolution:'revision-review' as const,nextAction:'Reconcile the changed native record and effective date with the retained original evidence before changing opportunity status.'};
 return {projectId:p,resolution:'historical-metadata-match' as const,nextAction:'The historical notice identity, reported date and type agree; review the original content. Verify orders, remaining scope, amendments and current purchasing status separately.'};
}
