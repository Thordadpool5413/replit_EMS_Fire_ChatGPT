import {traceSearchTerms} from './serviceReviewEvidence';
import type {DirectoryProvider} from './providerCatalog';
import {stateFips} from './retainedGeographicScope';

export type ComparisonInput={stationObservation?:import('./stationHistory').StationSourceObservation;id:string;label?:string;sourceState?:string;sourceScopeStates?:string[];
 candidates?:{state:string;route:string}[];routes?:{state:string;route:string}[]};

export function comparisonStates(row:ComparisonInput){
 return [...new Set([...(row.candidates??[]).map(c=>c.state),...(row.routes??[]).map(c=>c.state),
  row.sourceState,...(row.sourceScopeStates??[])].filter((s):s is string=>!!s&&Object.hasOwn(stateFips,s)))];
}

const clean=(s:string)=>s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
// A directory search is deliberately distinct from the retained candidate set.
// Never rank a provider by similarity, geography or proximity to a supplier.
export function compareAccounts(row:ComparisonInput,state:string,providers:DirectoryProvider[],search:string){
 if(!Object.hasOwn(stateFips,state))return [];
 const targets=(items:ComparisonInput['routes'])=>new Set(items?.filter(c=>c.state===state).map(c=>c.route));
 const candidates=targets(row.candidates),linked=targets(row.routes),q=clean(search);
 const words=q.split(' ');
 const result=[];
 for(const p of providers){
  if(p.ref.state!==state)continue;
  const key=p.ref.source+'/'+p.ref.id;
  const status=linked.has(key)?'Existing link':candidates.has(key)?'Retained candidate':'Directory search only';
  if(search.trim()){
   if(q.length<3||!words.every(w=>[p.name,p.city,p.address,p.county,p.zip,key,...(p.aliases??[]),...traceSearchTerms(p.serviceTrace)]
    .some(v=>v&&clean(v).includes(w))))continue;
  }else if(!linked.has(key)&&!candidates.has(key))continue;
  result.push({key,status,p});
 }
 return result;
}
