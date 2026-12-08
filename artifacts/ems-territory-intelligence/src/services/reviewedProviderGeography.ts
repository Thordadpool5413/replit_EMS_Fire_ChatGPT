import candidates from '../data/reviewedProviderGeographyCandidates.json';
import {departmentProfile} from './departmentIdentity';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {sameProvider,routeKey,publicSourceUrl} from './providerSourceContextCore';

const refFor=(key:string):ProviderProfileRef=>{
 const [state,source,id]=key.split('/');
 if(!/^[A-Z]{2}$/.test(state)||!['registry','state-ems','regional-ems','neris'].includes(source)||!id||key!==[state,source,id].join('/'))throw Error('Invalid candidate route '+key);
 return {state,source:source as ProviderProfileRef['source'],id};
};
const identities=new Set<string>();
for(const row of candidates){
 const ref=refFor(row.sourceId),key=ref.source==='registry'&&ref.id.startsWith('usfa:')?routeKey({...ref,id:ref.id.toUpperCase().replace(/^USFA:/,'usfa:')}):row.sourceId;
 if(identities.has(key)||row.exceptionClosed!==false||row.productionVerified!==false||row.countyAssignmentChanged!==false||row.status!=='candidate_pending_reconciliation'||row.sourceState!==ref.state||row.verifiedProviderRoute!==row.sourceId||!row.limitations||!publicSourceUrl(row.source.url)||!row.source.url.startsWith('https://')||row.candidateCountyFips.some(f=>!/^\d{5}$/.test(f))||new Set(row.candidateCountyFips).size!==row.candidateCountyFips.length)throw Error('Invalid geography candidate '+row.sourceId);
 identities.add(key);
}
export function reviewedProviderGeography(ref:ProviderProfileRef){
 if(!sameProvider(departmentProfile(ref),ref))return [];
 return candidates.filter(row=>sameProvider(refFor(row.sourceId),ref));
}
export function geographyReviewForArea<T extends {ref:ProviderProfileRef}>(rows:readonly T[],state:string,county:string){
 return rows.filter(row=>row.ref.state===state).flatMap(row=>reviewedProviderGeography(row.ref).filter(e=>!county||(e.candidateCountyFips as readonly string[]).includes(county)).map(e=>({row,evidence:e})));
}
export const reviewedGeographySourceIds=candidates.map(row=>row.sourceId);
