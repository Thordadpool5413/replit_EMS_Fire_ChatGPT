import {validatePhysicianCandidateCoverage,type PhysicianCandidateCoverage} from './physicianCandidateCoverage';
import {providerStationDirectories} from './reconcileProviderEvidence';
import {providerEquipmentReferenceRows} from './equipmentSourceRecovery';
import {assetEvidenceFlags} from './equipmentAssetLifecycle';
import {summarizeUsfaGeographicOperations,validateUsfaGeographicSummary,type UsfaGeographicRow,type UsfaGeographicSummary} from './usfaGeographicOperations';
import type {ClinicalGeographyProfile} from './clinicalGeographyEvidence';
import type {HeldClinicalRosterRecord,ResolvedClinicalRosterRecord} from './clinicalRosterEvidence';
import type { ProviderEvidence } from '../data/providerProfileEvidence';
import type {PhysicianApiReceipt} from './physicianCmsEvidence';
import { clinicalCoverageFlags } from './physicianCmsEvidence';

export const coverageLabels = {
  profiles: 'Department profiles',
  device: 'Named device model',
  aed: 'AED record',
  supplier: 'Named equipment supplier',
  inventory: 'Dated equipment count',
  purchase: 'Documented purchase date',
  aedReference: 'AED documentary reference',
  monitorReference: 'Monitor documentary reference',
  cprReference: 'Mechanical CPR documentary reference',
  ventilatorReference: 'Ventilator documentary reference',
  acquisitionEvidence: 'Documented equipment acquisition or purchase date',
  warrantyEvidence: 'Documented equipment warranty end',
  serviceEvidence: 'Documented equipment service agreement end',
  replacementEvidence: 'Documented equipment replacement event',
  funding: 'Funding record',
  quality: 'Any published clinical measures',
  medicalDirection: 'Sourced medical direction relationship',
  directorNpi: 'Medical director with resolved physician NPI',
  physicianAnnual: 'Director with published physician Medicare annual utilization',
  physicianProcedures: 'Director with published physician procedure rows',
  physicianQuality: 'Director with published physician or group MIPS evidence',
  agencyOutcomes: 'Provider-specific structured clinical outcomes',
  agencyClinicalProcess: 'Provider-specific structured care processes',
  payerMix: 'Published payer mix',
  denials: 'Payer-specific denials',
  medicaid: 'Medicaid billing',
  medicare: 'Original Medicare ambulance billing',
  incidents: 'NFIRS incident reporting',
  departmentFacts: 'NERIS staffing and registered-unit facts',
  capabilities: 'Reported department capabilities',
  procurement: 'Documented procurement or contract observation',
  publishedBilling: 'Published agency billing observation',
  namedContacts: 'Named agency contact',
  stationDirectory: 'Published station directory',
  serviceArea: 'Published agency service-area association',
  organizationBillingIdentity: 'Established organizational billing NPI',
  officialEnrollment: 'Matched CMS ambulance enrollment',
  officialMoCredential: 'Matched Missouri credential record',
  waRates: 'Matched Washington locally set ambulance rates',
  waContractor: 'Source-reported Washington ambulance contractor relationships',
};
export type Coverage = Record<keyof typeof coverageLabels, number> & { unassigned: number };
export function emptyCoverage(): Coverage {
  return {
    profiles: 0,
    unassigned: 0,
    device: 0,
    aed: 0,
    supplier: 0,
    inventory: 0,
    purchase: 0,
    aedReference: 0,
    monitorReference: 0,
    cprReference: 0,
    ventilatorReference: 0,
    acquisitionEvidence: 0,
    warrantyEvidence: 0,
    serviceEvidence: 0,
    replacementEvidence: 0,
    funding: 0,
    quality: 0,
    medicalDirection: 0,
    directorNpi: 0,
    physicianAnnual: 0,
    physicianProcedures: 0,
    physicianQuality: 0,
    agencyOutcomes: 0,
    agencyClinicalProcess: 0,
    payerMix: 0,
    denials: 0,
    medicaid: 0,
    medicare: 0,
    incidents: 0,
    departmentFacts: 0,
    capabilities: 0,
    procurement: 0,
    publishedBilling: 0,
    namedContacts: 0,
    stationDirectory: 0,
    serviceArea: 0,
    organizationBillingIdentity: 0,
    officialEnrollment: 0,
    officialMoCredential: 0,
    waRates: 0,
    waContractor: 0,
  };
}

export function countDepartment(
  totals: Coverage | undefined,
  evidence: ProviderEvidence | undefined,
  medicaid: boolean,
  medicare = false,
  incidents = false,
): Coverage {
  const count = totals ?? emptyCoverage();
  count.profiles++;
  if (evidence?.equipment?.some((r) => r.model)) count.device++;
  if (evidence?.equipment?.some((r) => r.category === 'aed')) count.aed++;
  if (evidence?.equipment?.some((r) => r.supplier)) count.supplier++;
  if (
    evidence?.equipment?.some(
      (r) => r.quantity != null && ['In service reported', 'Documented historically'].includes(r.status),
    )
  )
    count.inventory++;
  if (evidence?.equipment?.some((r) => r.lastPurchasedOn)) count.purchase++;
  // Documentary mentions are evidence for research, never installed assets.
  const references=new Set(providerEquipmentReferenceRows(evidence).map(row=>row.family));
  if(references.has('aed')) count.aedReference++;
  if(references.has('monitor')) count.monitorReference++;
  if(references.has('cpr')) count.cprReference++;
  if(references.has('ventilator')) count.ventilatorReference++;
  const lifecycle=assetEvidenceFlags(evidence?.equipment??[]);
  if(lifecycle.datedAcquisition) count.acquisitionEvidence++;
  if(lifecycle.datedWarrantyEnd) count.warrantyEvidence++;
  if(lifecycle.datedServiceEnd) count.serviceEvidence++;
  if(lifecycle.documentedReplacementProposal||lifecycle.documentedReplacementAuthorization||lifecycle.historicalReplacement) count.replacementEvidence++;
  if (evidence?.funding?.length) count.funding++;
  if (evidence?.procurement?.length) count.procurement++;
  if (evidence?.billing?.length) count.publishedBilling++;
  if (evidence?.contacts?.some(row => row.name?.trim())) count.namedContacts++;
  if (providerStationDirectories(evidence).some(row=>row.stations.length)) count.stationDirectory++;
  if (evidence?.serviceAreas?.length) count.serviceArea++;
  if (evidence?.quality?.length) count.quality++;
  const clinical=clinicalCoverageFlags(evidence);
  for(const key of Object.keys(clinical) as (keyof typeof clinical)[]) if(clinical[key]) count[key]++;
  if (evidence?.payerMix?.length) count.payerMix++;
  if (evidence?.billingDenials?.some((r) => r.denialPayer)) count.denials++;
  if (medicaid) count.medicaid++;
  if (medicare) count.medicare++;
  if (incidents) count.incidents++;
  if (evidence?.operations?.some((row) => row.source.label.startsWith('NERIS department directory · ')))
    count.departmentFacts++;
  if (evidence?.serviceCapabilities?.some((row) => / capabilities$/.test(row.label)))
    count.capabilities++;
  return count;
}

export async function loadDepartmentCoverage(state: string) {
  const response = await fetch(import.meta.env.BASE_URL + 'data/providers/coverage-' + state + '.json');
  if (!response.ok) throw Error('Coverage unavailable');
  return await response.json() as Record<string, Coverage>;
}

export function addOfficialSourceCoverage(count: Coverage, facts: {billingNpis: readonly string[]; officialEnrollmentRows?: number; officialMoCredentialRows?: number; waAmbulanceRateRows?: number; waContractorRows?: number}) {
  if (facts.billingNpis.length) count.organizationBillingIdentity++;
  if ((facts.officialEnrollmentRows ?? 0) > 0) count.officialEnrollment++;
  if ((facts.officialMoCredentialRows ?? 0) > 0) count.officialMoCredential++;
  if ((facts.waAmbulanceRateRows ?? 0) > 0) count.waRates++;
  if ((facts.waContractorRows ?? 0) > 0) count.waContractor++;
}

export type PhysicianReconciliation = {
  retainedNpis:number;linkedNpis:number;unlinkedNpis:number;
  byNpi:Record<string,{status:'linked'|'retained_without_verified_provider_route';rows:{annual:number;procedures:number;measures:number;scores:number};routes:{state:string;route:string;counties:string[]}[]}>;
};
export type NationalDepartmentCoverage = {schemaVersion:1;national:Coverage;states:Record<string,Coverage>;physicianReconciliation?:PhysicianReconciliation;physicianCandidateCoverage?:PhysicianCandidateCoverage;clinicalProfiles?:ClinicalGeographyProfile[];physicianApiQueries?:PhysicianApiReceipt[];heldClinicalRoster?:HeldClinicalRosterRecord[];resolvedClinicalRoster?:ResolvedClinicalRosterRecord[];organizationReconciliation?:{retainedNpis:number;linkedNpis:number;unlinkedNpis:number}};
export async function loadNationalDepartmentCoverage():Promise<NationalDepartmentCoverage> {
  const response=await fetch(import.meta.env.BASE_URL+'data/providers/clinical-coverage-national.json');
  if(!response.ok)throw Error('National evidence coverage unavailable');
  const data=await response.json() as NationalDepartmentCoverage;
  if(data.physicianCandidateCoverage!==undefined)validatePhysicianCandidateCoverage(data.physicianCandidateCoverage);
  if(data.schemaVersion!==1||!data.national||!data.states||Object.keys(data.states).length!==51)throw Error('Incomplete national evidence coverage');
  for(const count of [data.national,...Object.values(data.states)]) {
    if(Object.keys(coverageLabels).some(k=>!Number.isSafeInteger(count[k as keyof Coverage])||count[k as keyof Coverage]<0||count[k as keyof Coverage]>count.profiles))throw Error('Invalid national evidence count');
  }
  for(const k of Object.keys(coverageLabels) as (keyof Coverage)[])if(data.national[k]!==Object.values(data.states).reduce((n,c)=>n+c[k],0))throw Error('National and state counts differ');
  return data;
}

export type EvidenceCategory=Exclude<keyof typeof coverageLabels,'profiles'>;
export const evidenceCategorySections:Record<EvidenceCategory,string>={
  device:'equipment',aed:'equipment',supplier:'equipment',inventory:'equipment',purchase:'equipment',
  aedReference:'equipment',monitorReference:'equipment',cprReference:'equipment',ventilatorReference:'equipment',
  acquisitionEvidence:'equipment',warrantyEvidence:'equipment',serviceEvidence:'equipment',replacementEvidence:'equipment',
  funding:'grants',quality:'quality',medicalDirection:'quality',directorNpi:'quality',
  physicianAnnual:'claims',physicianProcedures:'claims',physicianQuality:'quality',
  agencyOutcomes:'quality',agencyClinicalProcess:'quality',payerMix:'claims',denials:'claims',
  medicaid:'claims',medicare:'claims',incidents:'operations',departmentFacts:'operations',
  capabilities:'operations',procurement:'equipment',publishedBilling:'claims',namedContacts:'people',
  stationDirectory:'stations',serviceArea:'stations',organizationBillingIdentity:'claims',
  officialEnrollment:'claims',officialMoCredential:'sources',waRates:'claims',waContractor:'claims',
};
export const evidenceCategories=Object.keys(evidenceCategorySections) as EvidenceCategory[];
export function profileEvidenceCategories(count: Coverage):EvidenceCategory[] {
  if(count.profiles!==1)throw Error('Expected a single canonical provider');
  return evidenceCategories.filter(category=>count[category]>0);
}
export function accumulateProviderCoverage(area:Coverage,profile:Coverage){
  if(profile.profiles!==1)throw Error('Expected a single canonical provider');
  for(const key of Object.keys(area) as (keyof Coverage)[])area[key]+=profile[key];
}
export function parseDepartmentEvidenceIndex(raw:unknown):Record<string,EvidenceCategory[]>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid provider evidence index');
  const entries=Object.entries(raw as Record<string,{evidenceCategories?:unknown}>);
  const index:Record<string,EvidenceCategory[]>={};
  const allowed=new Set<string>(evidenceCategories);
  for(const [route,record] of entries){
    const categories=record?.evidenceCategories;
    if(!route.includes('/')||!Array.isArray(categories)||categories.some(k=>typeof k!=='string'||!allowed.has(k))||new Set(categories).size!==categories.length)throw Error('Invalid evidence index route '+route);
    index[route]=categories as EvidenceCategory[];
  }
  return index;
}
export async function loadDepartmentEvidenceIndex(state:string){
  if(!/^[A-Z]{2}$/.test(state))throw Error('Invalid state');
  const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/clinical-linkage-'+state+'.json',{cache:'no-store',signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('Provider evidence index unavailable');
  return parseDepartmentEvidenceIndex(await response.json());
}

/** Load independent state shards with bounded concurrency. A failed or incomplete
 * edition cannot turn its providers into negative evidence matches or block others. */
export type DepartmentEvidenceIndex=Record<string,EvidenceCategory[]>;
export async function loadDepartmentEvidenceIndexes(states:readonly string[],load:(state:string)=>Promise<DepartmentEvidenceIndex>=loadDepartmentEvidenceIndex){
  const unique=[...new Set(states)];
  const byState:Record<string,DepartmentEvidenceIndex>={};
  const failed:string[]=[];
  let next=0;
  async function work(){
    while(next<unique.length){
      const state=unique[next++];
      try{byState[state]=await load(state);}catch{failed.push(state);}
    }
  }
  await Promise.all(Array.from({length:Math.min(unique.length,4)},work));
  return {byState,failed:failed.sort()};
}
export function incompleteEvidenceStates(rows:readonly {ref:{state:string;source:string;id:string}}[],byState:Record<string,DepartmentEvidenceIndex>){
  const routes=new Map<string,Set<string>>();
  for(const {ref} of rows){
    const state=routes.get(ref.state)??new Set<string>();
    state.add(ref.source+'/'+ref.id);routes.set(ref.state,state);
  }
  return [...routes].filter(([state,expected])=>{
    const index=byState[state];
    return !index||Object.keys(index).length!==expected.size||[...expected].some(route=>!Object.hasOwn(index,route));
  }).map(([state])=>state).sort();
}

export const fundingSources={afg:'FEMA Assistance to Firefighters Grants',publicAssistance:'FEMA Public Assistance',other:'Federal contracts and Texas fire grants',stateEms:'State EMS awards'} as const;
export type FundingSource=keyof typeof fundingSources;
type FundingStatus='linked'|'ambiguous'|'unmatched'|'outside_eligible_scope'|'duplicate_observation'|'review_required';
export type FundingCounts=Record<FundingStatus|'sourceRows',number>;
export type FundingSummary=Record<FundingSource,FundingCounts>;
const fundingStatuses:FundingStatus[]=['linked','ambiguous','unmatched','outside_eligible_scope','duplicate_observation','review_required'];
function assertFundingSummary(summary:FundingSummary){
  for(const source of Object.keys(fundingSources) as FundingSource[]){
    const counts=summary?.[source];
    if(!counts||['sourceRows',...fundingStatuses].some(k=>!Number.isSafeInteger(counts[k as keyof FundingCounts])||counts[k as keyof FundingCounts]<0)||fundingStatuses.reduce((sum,k)=>sum+counts[k],0)!==counts.sourceRows)throw Error('Incomplete funding reconciliation: '+source);
  }
}
// County funding must consume the same verified source-county and provider
// relationship rollups as the national reconciliation inspector. Candidate
// routes alone are not geographic evidence; overlapping routes count once.
const fundingDatasets={afg:'funding-afg',publicAssistance:'funding-pa',other:'funding-other',stateEms:'funding-state-ems'} as const;
export function countyFundingSummary(data:unknown,state:string,county:string):FundingSummary{
  const shard=data as {schemaVersion:number;state:string;counties:Record<string,Record<string,Record<string,number>>>};
  if(shard?.schemaVersion!==1||shard.state!==state||!shard.counties||!Object.hasOwn(shard.counties,county))throw Error('Funding county reconciliation unavailable');
  const scoped=shard.counties[county];
  const result={} as FundingSummary;
  for(const source of Object.keys(fundingSources) as FundingSource[]){
    const row=scoped[fundingDatasets[source]];
    if(row&&(!Number.isSafeInteger(row.records)||row.identity_conflict!==0||row.geography_unresolved!==0))throw Error('Unexpected funding reconciliation grain');
    result[source]=row?{sourceRows:row.records,linked:row.linked,ambiguous:row.ambiguous,unmatched:row.identity_unresolved,outside_eligible_scope:row.excluded,duplicate_observation:row.duplicate,review_required:row.review_required}:{sourceRows:0,linked:0,ambiguous:0,unmatched:0,outside_eligible_scope:0,duplicate_observation:0,review_required:0};
  }
  assertFundingSummary(result);
  return result;
}
export async function loadFundingReconciliation(state='all',county?:string):Promise<FundingSummary>{
  if(state!=='all'&&!/^[A-Z]{2}$/.test(state))throw Error('Invalid funding geography');
  if(county&&(state==='all'||!/^\d{5}$/.test(county)))throw Error('Invalid funding county');
  const file=county?'reconciliation-'+state:'funding-reconciliation-national';
  const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/'+file+'.json',{cache:'no-store'});
  if(!response.ok)throw Error('Retained funding reconciliation unavailable');
  const data=await response.json();
  if(county)return countyFundingSummary(data,state,county);
  if(data.schemaVersion!==1)throw Error('Invalid funding reconciliation');
  const summary=state==='all'?data.national:data.states?.[state];
  assertFundingSummary(summary);
  return summary;
}

export type OperationsReconciliation = {
  profiles:number;profilesWithContacts:number;profilesWithBillingContacts?:number;profilesWithEquipment:number;profilesWithProcurement:number;profilesWithNamedLeadership:number;profilesWithOperations:number;linkedHistoricStationRows:number;
  retainedHistoricStationRows?:number;identityConflictStationRows?:number;unmatchedStationRows?:number;noHistoricalMeasureRows?:number;
  usfa?:UsfaGeographicSummary;
  usfaUnavailable?:true;
};
export async function loadOperationsReconciliation(state='all',county?:string):Promise<OperationsReconciliation>{
  if(state!=='all'&&!/^[A-Z]{2}$/.test(state)||county&&(state==='all'||!/^\d{5}$/.test(county)))throw Error('Invalid operations geography');
  const file=county&&state!=='all'?state:'national';
  const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/operations-reconciliation-'+file+'.json',{cache:'no-store'});
  if(!response.ok)throw Error('Operations reconciliation unavailable');
  const data=await response.json();
  if(data.schemaVersion!==1)throw Error('Invalid operations reconciliation');
  if(!county||state==='all'){
    const summary=state==='all'?data.national:data.states?.[state];
    if(!summary||!Number.isSafeInteger(summary.profiles)||summary.retainedHistoricStationRows!==summary.linkedHistoricStationRows+summary.identityConflictStationRows+summary.unmatchedStationRows+summary.noHistoricalMeasureRows)throw Error('Incomplete operations reconciliation');
    const usfa=state==='all'?data.usfa?.national:data.usfa?.states?.[state];
    try{return {...summary,...(usfa===undefined?{}:{usfa:validateUsfaGeographicSummary(usfa,summary.profiles)})};}
    catch{return {...summary,usfaUnavailable:true};}
  }
  if(data.state!==state||!data.profiles||Object.keys(data.profiles).length!==data.summary?.profiles)throw Error('Incomplete county operations reconciliation');
  const result:OperationsReconciliation={profiles:0,profilesWithContacts:0,profilesWithBillingContacts:0,profilesWithEquipment:0,profilesWithProcurement:0,profilesWithNamedLeadership:0,profilesWithOperations:0,linkedHistoricStationRows:0};
  const usfaRows:UsfaGeographicRow[]=[];
  let invalidUsfa=false;
  for(const [route,row] of Object.entries(data.profiles) as [string,{counties:string[];contactSourceKeys:string[];billingContactSourceKeys?:string[];historicStationIds:number[];equipmentRows:number;procurementRows:number;namedLeadershipRows:number;operationsRows:number;usfa?:UsfaGeographicRow|null}][]){
    if(!row.counties.includes(county))continue;
    result.profiles++;
    if(row.contactSourceKeys.length)result.profilesWithContacts++;
    if(row.billingContactSourceKeys?.length)result.profilesWithBillingContacts=(result.profilesWithBillingContacts??0)+1;
    if(row.equipmentRows)result.profilesWithEquipment++;
    if(row.procurementRows)result.profilesWithProcurement++;
    if(row.namedLeadershipRows)result.profilesWithNamedLeadership++;
    if(row.operationsRows)result.profilesWithOperations++;
    result.linkedHistoricStationRows+=row.historicStationIds.length;
    if(data.usfa!==undefined){
      if(row.usfa===undefined)invalidUsfa=true;
      if(row.usfa){
        if(typeof row.usfa.registryKey!=='string'||route!=='registry/usfa:'+row.usfa.registryKey.slice(5))invalidUsfa=true;
        else usfaRows.push(row.usfa);
      }
    }
  }
  if(data.usfa!==undefined){
    try{
      if(invalidUsfa)throw Error('Invalid USFA geographic association');
      const stateUsfa=validateUsfaGeographicSummary(data.usfa,data.summary.profiles);
      const local=summarizeUsfaGeographicOperations(usfaRows,state);
      if(local.retrievedAt&&local.retrievedAt!==stateUsfa.retrievedAt)throw Error('Mixed USFA operational source editions');
      result.usfa=validateUsfaGeographicSummary(local,result.profiles);
    }catch{result.usfaUnavailable=true;}
  }
  return result;
}
