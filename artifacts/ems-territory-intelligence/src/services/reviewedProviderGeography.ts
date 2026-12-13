import initialCandidates from '../data/reviewedProviderGeographyCandidates.json';
import followup from '../../../../research/authoritative-geography-followup-2026-12-05.json';
import followup2 from '../../../../research/authoritative-geography-followup-2-2026-12-05.json';
import {departmentProfile} from './departmentIdentity';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {sameProvider,routeKey,publicSourceUrl} from './providerSourceContextCore';

const refFor=(key:string):ProviderProfileRef=>{
 const [state,source,id]=key.split('/');
 if(!/^[A-Z]{2}$/.test(state)||!['registry','state-ems','regional-ems','neris'].includes(source)||!id||key!==[state,source,id].join('/'))throw Error('Invalid candidate route '+key);
 return {state,source:source as ProviderProfileRef['source'],id};
};
type ResearchSource={url:string;scope:string;address?:string;npi?:string};
// JSON inference creates an incompatible union of historical row shapes.
// Declare the actual shared contract, with optional evidence only where reported.
type Candidate={
 sourceId:string;classification:string;scope:string;candidateCountyFips:string[];
 corroboratedAddress:string|null;source:{label:string;date:string;url:string};
 limitations:string;baselineArtifactId:number;baseRevision:string;status:string;
 exceptionClosed:boolean;productionVerified:boolean;sourceState:string;verifiedProviderRoute:string;
 sourceFiles:string[];reviewDate:string;existingDisposition:string;action:string;countyAssignmentChanged:boolean;
 locationStatus?:string;locatedCounty?:string|null;registryCounty?:string|null;
 licensingState?:string;mailingState?:string;mailingCounty?:string|null;
 researchName?:string;researchStatus?:string;researchFile?:string;researchDataset?:string;researchRecoveryStatus?:string;
 researchAddress?:string|null;researchNextAction?:string;researchSources?:ResearchSource[];
};
type OriginalReview={
 sourceId:string;sourceState:string;verifiedProviderRoute:string;classification:string;sourceFiles:string[];action:string;
 baseRevision:string;baselineArtifactId:number;existingDisposition:string;dataset:string;locationStatus?:string;
 exceptionClosed:boolean;countyAssignmentChanged:boolean;
 authoritativeRecovery:{exceptionClosed:boolean;productionVerified:boolean;recoveryStatus:string};
};
type HeldResearch={sourceId:string;name:string;limitation:string;original:OriginalReview;status:string;exceptionClosed:boolean;countyAssignmentChanged:boolean;productionVerified:boolean;nextAction?:string};
function heldCandidate(r:HeldResearch,reviewDate:string,source:Candidate['source'],researchFile:string,extra:Pick<Candidate,'researchAddress'|'researchSources'>):Candidate{
 const o=r.original;
 if(r.sourceId!==o.sourceId||r.sourceId!==o.verifiedProviderRoute||r.status!=='held_pending_additional_evidence'||o.authoritativeRecovery.recoveryStatus!==r.status||[r.exceptionClosed,r.countyAssignmentChanged,r.productionVerified,o.exceptionClosed,o.countyAssignmentChanged,o.authoritativeRecovery.exceptionClosed,o.authoritativeRecovery.productionVerified].some(v=>v!==false)||o.dataset!=='provider-geography'||o.existingDisposition!=='geography_unresolved')throw Error('Invalid held geography research '+r.sourceId);
 if(!r.name.trim()||!r.limitation.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(reviewDate)||extra.researchSources?.some(s=>!s.scope.trim()||!publicSourceUrl(s.url)||!s.url.startsWith('https://')))throw Error('Invalid held geography research source '+r.sourceId);
 return {
  sourceId:r.sourceId,classification:o.classification,scope:'unresolved_address_identity_research',candidateCountyFips:[],corroboratedAddress:null,source,limitations:r.limitation,
  baselineArtifactId:o.baselineArtifactId,baseRevision:o.baseRevision,status:'candidate_pending_reconciliation',exceptionClosed:false,productionVerified:false,
  sourceState:o.sourceState,verifiedProviderRoute:o.verifiedProviderRoute,sourceFiles:o.sourceFiles,reviewDate,existingDisposition:o.existingDisposition,action:o.action,countyAssignmentChanged:false,
  ...(o.locationStatus!==undefined?{locationStatus:o.locationStatus}:{}),
  researchName:r.name,researchStatus:r.status,researchFile,researchDataset:o.dataset,researchRecoveryStatus:o.authoritativeRecovery.recoveryStatus,
  ...(r.nextAction!==undefined?{researchNextAction:r.nextAction}:{}),...extra
 };
}
const candidates:readonly Candidate[]=[
 ...initialCandidates,
 ...followup.observations.map(r=>heldCandidate(r,r.source.reviewedOn,{label:r.source.label,date:'Observed '+r.source.reviewedOn,url:r.source.url},'research/authoritative-geography-followup-2026-12-05.json',{researchAddress:r.address})),
 ...followup2.sourceNativeRecords.map(r=>heldCandidate(r,r.reviewedOn,{label:r.sources[0].scope,date:'Observed '+r.reviewedOn,url:r.sources[0].url},'research/authoritative-geography-followup-2-2026-12-05.json',{researchSources:r.sources}))
];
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
