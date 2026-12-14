import {departmentProfile,profileSourceKey} from './departmentIdentity';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {parseOfficialEligibility} from './officialEligibilityEvidence';
import {parseWaRateShard} from './waAmbulanceRates';
import {loadStationHistory,stationHistorySource,loadStationSourceRecords,historicalIdentityOnlyProjection} from './stationHistory';
import {loadAllMonthlySecondaryRows,type MonthlySecondaryRow} from './nppesMonthlySecondary';

import type {ReviewedPracticeCountyEvidence} from './countyPracticeLocations';

type PracticeLink={sourceKey:string;npi:string;addressState:string;status:string;ref?:ProviderProfileRef;county?:string;sourceCountyEvidence?:ReviewedPracticeCountyEvidence};
const base=()=>(import.meta.env?.BASE_URL??'/')+'data/providers/';
const cache=new Map<string,Promise<unknown>>();
function asset<T>(name:string):Promise<T>{
 let pending=cache.get(name);
 if(!pending){pending=fetch(base()+name,{signal:AbortSignal.timeout(30000)}).then(r=>{
   if(!r.ok)throw Error('Retained public source unavailable: '+name);
   return r.json();
 }).catch(e=>{cache.delete(name);throw e;});cache.set(name,pending);}
 return pending as Promise<T>;
}
const route=(r:ProviderProfileRef)=>r.state+'/'+r.source+'/'+r.id;
const practiceSource='https://download.cms.gov/nppes/NPPES_Data_Dissemination_November_2026_V2.zip';
export function reconcilePracticeProjection(rows:MonthlySecondaryRow[],links:PracticeLink[]){
 const native=new Map(rows.map(r=>[r.sourceKey,r]));
 if(native.size!==rows.length||links.length!==rows.length||new Set(links.map(l=>l.sourceKey)).size!==links.length)throw Error('Secondary practice row conservation failed');
 const byRoute=new Map<string,(MonthlySecondaryRow&{relationship:string;county?:string;sourceUrl:string;countyEvidence?:ReviewedPracticeCountyEvidence})[]>();
 for(const l of links){
  const row=native.get(l.sourceKey);
  if(!row||row.parentNpi!==l.npi||row.address.state!==l.addressState)throw Error('Secondary practice source identity differs');
  if(!['linked_operating_identity','linked_billing_identity'].includes(l.status))continue;
  if(!l.ref||route(l.ref)!==route(departmentProfile(l.ref)))throw Error('Secondary practice lacks canonical provider');
  const key=route(l.ref),values=byRoute.get(key)??[];
  values.push({...row,relationship:l.status,county:l.county,...(l.sourceCountyEvidence?{countyEvidence:l.sourceCountyEvidence}:{}),sourceUrl:practiceSource});byRoute.set(key,values);
 }
 return byRoute;
}
let practices:ReturnType<typeof practiceIndex>|undefined;
async function practiceIndex(){
 const [rows,ledger]=await Promise.all([loadAllMonthlySecondaryRows(),asset<{schemaVersion:number;sourceRows:number;rows:PracticeLink[]}>('practice-reconciliation-national.json')]);
 if(ledger.schemaVersion!==1||ledger.sourceRows!==rows.length)throw Error('Invalid secondary practice ledger');
 return reconcilePracticeProjection(rows,ledger.rows);
}
const officialCache=new Map<string,Promise<ReturnType<typeof parseOfficialEligibility>>>();
export function officialIndex(state:string){let pending=officialCache.get(state);if(!pending){pending=asset<unknown>('official-eligibility-'+state+'.json').then(v=>parseOfficialEligibility(v,state)).catch(e=>{officialCache.delete(state);throw e;});officialCache.set(state,pending);}return pending;}
let rateCache:Promise<ReturnType<typeof parseWaRateShard>>|undefined;
const ratesIndex=()=>rateCache??=(asset<unknown>('wa-ambulance-rates.json').then(parseWaRateShard).catch(e=>{rateCache=undefined;throw e;}));
const stations=new Map<string,ReturnType<typeof loadStationHistory>>();
function stationIndex(state:string){
 let pending=stations.get(state);if(!pending){pending=loadStationHistory(state).catch(e=>{stations.delete(state);throw e;});stations.set(state,pending);}return pending;
}
const originalStationIdentities=new Map<string,Promise<ReturnType<typeof historicalIdentityOnlyProjection>>>();
function identityStationIndex(state:string){
 let pending=originalStationIdentities.get(state);
 if(!pending){pending=loadStationSourceRecords(state).then(rows=>historicalIdentityOnlyProjection(rows,state)).catch(e=>{originalStationIdentities.delete(state);throw e;});originalStationIdentities.set(state,pending);}
 return pending;
}
// Runtime failures are isolated by source family. The strict build loader below
// still fails verification if any required source is unavailable.
export const supplementalSourceLabels={
 official:'Official enrollment and credentials',
 wa:'Washington ambulance rates and contractor relationships',
 history:'Historical station records',
 identityHistory:'Original historical station identity-only observations',
 practices:'NPPES secondary practice addresses',
} as const;
type Sources={
 official:ReturnType<typeof officialIndex>;
 wa:ReturnType<typeof ratesIndex>|Promise<undefined>;
 history:ReturnType<typeof stationIndex>;
 identityHistory:ReturnType<typeof identityStationIndex>;
 practices:ReturnType<typeof practiceIndex>;
};
export async function settleSupplementalSources(sources:Sources){
 const unavailable:(keyof Sources)[]=[];
 async function read<K extends keyof Sources>(key:K):Promise<Awaited<Sources[K]>|undefined>{
  try{return await sources[key];}catch{unavailable.push(key);return undefined;}
 }
 const [official,wa,history,identityHistory,practice]=await Promise.all([read('official'),read('wa'),read('history'),read('identityHistory'),read('practices')]);
 return {official,wa,history,identityHistory,practice,unavailable:unavailable.sort()};
}
export async function loadSupplementalPublicEvidenceResult(input:ProviderProfileRef){
 const ref=departmentProfile(input);
 if(!/^[A-Z]{2}$/.test(ref.state))throw Error('Invalid provider state');
 const key=ref.source+'/'+ref.id;
 const {official,wa,history,identityHistory,practice,unavailable}=await settleSupplementalSources({
  official:officialIndex(ref.state),
  wa:ref.state==='WA'?ratesIndex():Promise.resolve(undefined),
  history:stationIndex(ref.state),
  identityHistory:identityStationIndex(ref.state),
  practices:practices??=(practiceIndex().catch(e=>{practices=undefined;throw e;})),
 });
 const e=official?.byProfile[key];
 return {unavailable,evidence:{
  enrollments:official?(e?.enrollments??[]).map(r=>({...r,extractDate:official.enrollmentExtractDate,sourceUrl:official.enrollmentSourceUrl})):[],
  credentials:official?(e?.credentials??[]).map(r=>({...r,observedOn:official.credentialObservedOn})):[],
  rates:wa?(wa.byProfile[key]??[]).map(r=>({...r,observedOn:wa.observedOn,sourceUrl:wa.sourceUrl})):[],
  contractors:wa?(wa.byContractorProfile[key]??[]).map(r=>({...r,observedOn:wa.observedOn,sourceUrl:wa.sourceUrl})):[],
  stations:(history?.[profileSourceKey(ref)]??[]).map(r=>({...r,sourceUrl:stationHistorySource})),
  stationIdentities:identityHistory?.get(key)??[],
  practices:practice?.get(route(ref))??[],
 }};
}
export async function loadSupplementalPublicEvidence(input:ProviderProfileRef){
 const result=await loadSupplementalPublicEvidenceResult(input);
 if(result.unavailable.length)throw Error('Required supplemental source unavailable: '+result.unavailable.join(', '));
 return result.evidence;
}
export type SupplementalEvidence=Awaited<ReturnType<typeof loadSupplementalPublicEvidence>>;
