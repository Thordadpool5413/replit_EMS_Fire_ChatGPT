import candidates from '../data/reviewedProviderGeographyCandidates.json';
import {departmentProfile} from './departmentIdentity';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';

const route=(ref:ProviderProfileRef)=>ref.state+'/'+ref.source+'/'+ref.id;
const byRoute=new Map(candidates.map(row=>[row.sourceId,row]));
if(byRoute.size!==candidates.length)throw Error('Duplicate geography candidate identity');
for(const row of candidates){
 if(row.exceptionClosed!==false||row.productionVerified!==false||row.status!=='candidate_pending_reconciliation'||!row.limitations||!row.source.url.startsWith('https://')||row.candidateCountyFips.some(f=>!/^\d{5}$/.test(f)))throw Error('Invalid geography candidate '+row.sourceId);
}
export function reviewedProviderGeography(ref:ProviderProfileRef){
 // Exact canonical routes only. Never change directory placement or merge identities.
 const key=route(ref);
 if(route(departmentProfile(ref))!==key)return [];
 const row=byRoute.get(key);
 return row?[row]:[];
}
