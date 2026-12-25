import {providerReview,type ScopeInputs} from './providerCompletion';
import {serviceReview,reviewLabels,followUpLabels} from './serviceReviewEvidence';
import type {ProviderFundingEvidence} from '../data/providerProfileEvidence';
import {profileSourceKey} from './departmentIdentity';
import {billedTier,isCmsTransportService,type BillingRow} from './cmsAmbulanceEvidence';
import {matchesProviderService,type ProviderServiceClassification} from './providerServiceClassification';
import {matchesDirectoryServiceFilter,matchesOrganization,type DirectoryProvider} from './providerCatalog';
import {countyInState,stateFips} from './retainedGeographicScope';

export function tierReview(s:ProviderServiceClassification|undefined,rows:BillingRow[]|undefined,conflict=false){
 if(!s||!rows||(s.clinical.length&&s.transport.length))return;
 const groups=new Map<string,{npi:string;year:number;ALS:number;BLS:number;codes:string[]}>();
 for(const r of rows){
  const level=billedTier(r.code);
  if(!level||!Number.isFinite(r.units)||r.units<=0)continue;
  const key=r.npi+'/'+r.year;
  const g=groups.get(key)??{npi:r.npi,year:r.year,ALS:0,BLS:0,codes:[] as string[]};
  g[level]+=r.units;
  if(!g.codes.includes(r.code))g.codes.push(r.code);
  groups.set(key,g);
 }
 if(!groups.size)return;
 const evidence=[...groups.values()];
 const issue=conflict||s.noMedicalReported||s.conflictingMedicalScope?'conflict':
  s.transport.length?'level':s.clinical.length?'transport':'both';
 const prompt={
  conflict:['Resolve conflicting reports','Who operated the billed units, and which agency holds the current medical response agreement?','Operating agreement and dated service roster'],
  level:['Confirm care level','What care level does the current crew provide, and does it vary by unit or shift?','Current staffing roster or service license'],
  transport:['Confirm transport','Does this department transport patients itself or transfer care to another agency?','Transport license or response agreement'],
  both:['Identify the operating agency','Who staffed the billed units, what care level do they provide today, and who transports patients?','Billing agreement, current license and staffing roster']
 }[issue];
 const single=issue==='level'||issue==='transport';
 const latestYear=Math.max(...evidence.map(e=>e.year));
 const latestUnits=evidence.reduce((sum,e)=>sum+(e.year===latestYear?e.ALS+e.BLS:0),0);
 const questions=[prompt[1]];
 const noMedicalDates=s.observations.filter(o=>o.noMedical).map(o=>o.date);
 const earlierBilling=issue==='conflict'&&s.noMedicalReported&&!s.conflictingMedicalScope&&
  noMedicalDates.length>0&&noMedicalDates.every(date=>date&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number(date.slice(0,4))>latestYear);
 if(earlierBilling)questions[0]='The no-medical listing postdates the billing. Which organization staffed the earlier transports, and did the operating agreement change?';
 if(issue==='transport'&&evidence.some(e=>e.ALS>0)&&
    s.clinical.every(level=>level==='BLS'||level==='EMT'||level==='EMR')){
  questions.push('Who supplied ALS support on the billed calls, your crew or a partner agency?');
 }
 if(single&&s.observations.some(o=>o.date&&Number(o.date.slice(0,4))<latestYear)){
  questions.push('Has the operating agency changed since the earlier listing?');
 }
 return {issue,earlierBilling,single,latestYear,latestUnits,title:prompt[0],question:questions.join(' '),request:prompt[2],evidence,
  priority:issue==='conflict'?2:issue==='both'?1:0};
}

export type ReviewSignals=ScopeInputs & {
 transportBilling?:BillingRow[];billingNpis:string[];medicareTransportNpis:string[];namedLeadership:boolean;
 sourcedCurrentDeviceRows:number;datedInventoryObservationRows:number;
};
type Signals={eligibility:ReviewSignals;presence:string[]};
type Dataset=keyof Signals;
const files={eligibility:'eligibility-facts',presence:'evidence-presence'};
const strings=(x:unknown):x is string[]=>Array.isArray(x)&&x.every(v=>typeof v==='string');
function validEligibility(value:unknown){
 const row=value as ReviewSignals;
 return row&&strings(row.billingNpis)&&strings(row.medicareTransportNpis)&&
  row.medicareTransportNpis.every(npi=>/^\d{10}$/.test(npi)&&row.billingNpis.includes(npi))&&
  (row.transportBilling===undefined||Array.isArray(row.transportBilling)&&row.transportBilling.every(r=>r&&
   row.medicareTransportNpis.includes(r.npi)&&r.year===2024&&typeof r.code==='string'&&isCmsTransportService(r.code)&&
   ['F','O'].includes(r.place)&&Number.isFinite(r.units)&&r.units>0)&&
   new Set(row.transportBilling.map(r=>[r.npi,r.code,r.place].join('/'))).size===row.transportBilling.length&&
   row.medicareTransportNpis.every(npi=>row.transportBilling!.some(r=>r.npi===npi)))&&
  typeof row.namedLeadership==='boolean'&&[row.sourcedCurrentDeviceRows,row.datedInventoryObservationRows].every(n=>Number.isSafeInteger(n)&&n>=0)&&
  row.datedInventoryObservationRows<=row.sourcedCurrentDeviceRows;
}
export const reviewKey=(p:DirectoryProvider)=>p.ref.source+'/'+p.ref.id;
export function checkedReviewRows<K extends Dataset>(state:string,providers:DirectoryProvider[],kind:K,raw:unknown){
 const index=raw as Record<string,Signals[K]>;
 if(!Object.hasOwn(stateFips,state)||!index||typeof index!=='object'||Array.isArray(index)||
  Object.keys(index).length!==providers.length||new Set(providers.map(reviewKey)).size!==providers.length)throw Error('Directory size or identity mismatch');
 for(const provider of providers){
  const key=reviewKey(provider),row=index[key];
  if(provider.ref.state!==state||!Object.hasOwn(index,key)||
    !(kind==='presence'?strings(row)&&row.includes('brief.identity'):validEligibility(row)))throw Error('Provider evidence does not match the state directory');
 }
 return index;
}
export async function loadReviewRows<K extends Dataset>(state:string,providers:DirectoryProvider[],kind:K){
 if(!Object.hasOwn(stateFips,state))throw Error('Invalid jurisdiction');
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/'+files[kind]+'-'+state+'.json',{cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Missing evidence snapshot');
 return checkedReviewRows(state,providers,kind,await response.json());
}
type Activity={fdid:string;primary:number;rescueEms:number};
export function checkedActivityRows(state:string,providers:DirectoryProvider[],presence:Record<string,string[]>,raw:unknown){
 checkedReviewRows(state,providers,'presence',presence);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid incident snapshot');
 const index:Record<string,Activity>={};
 for(const provider of providers){
  const key=reviewKey(provider);
  if(!presence[key].includes('nfirs'))continue;
  const fdid=provider.ref.id.slice(8);
  if(!/^[A-Z0-9]{5}$/.test(fdid)||key!=='registry/usfa:'+state+':'+fdid||!Object.hasOwn(raw,fdid))
   throw Error('Incident identity mismatch');
  const pair=(raw as Record<string,unknown>)[fdid];
  if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isSafeInteger)||pair[0]<=0||pair[1]<0||pair[1]>pair[0])
   throw Error('Invalid incident counts');
  index[key]={fdid,primary:pair[0],rescueEms:pair[1]};
 }
 return index;
}
export async function loadActivityRows(state:string,providers:DirectoryProvider[],presence:Record<string,string[]>){
 if(!Object.hasOwn(stateFips,state))throw Error('Invalid jurisdiction');
 if(!Object.values(presence).some(categories=>categories.includes('nfirs')))return checkedActivityRows(state,providers,presence,{});
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/nfirs-'+state+'.json',{cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Missing incident snapshot');
 return checkedActivityRows(state,providers,presence,await response.json());
}
type AwardIndex=Record<string,ProviderFundingEvidence[]>;
export function checkedAwardRows(state:string,providers:DirectoryProvider[],presence:Record<string,string[]>,raw:unknown){
 checkedReviewRows(state,providers,'presence',presence);
 const source=(raw as {byProvider?:AwardIndex})?.byProvider;
 if(!source||typeof source!=='object'||Array.isArray(source))throw Error('Invalid award snapshot');
 const keys=new Map(providers.map(p=>[profileSourceKey(p.ref),reviewKey(p)]));
 if(keys.size!==providers.length)throw Error('Ambiguous award identity');
 const result:AwardIndex={};
 for(const [id,rows] of Object.entries(source)){
  const key=keys.get(id);
  if(!key||!presence[key].includes('brief.funding')||!Array.isArray(rows)||!rows.length)
   throw Error('Award identity mismatch');
  for(const row of rows){
   if(!row||![row.title,row.status,row.basis,row.source?.label,row.source?.date].every(v=>typeof v==='string'&&v.trim())||
      !Number.isFinite(row.amount)||!/^https:\/\//i.test(row.source.url)||
      [row.recipient,row.awardCode,row.transactionId,row.rowId,row.amountBasis,row.fundingStatus,row.awardedOn].some(v=>v!=null&&typeof v!=='string')||
      (row.equipmentSource&&(typeof row.equipmentSource.text!=='string'||typeof row.equipmentSource.role!=='string')))throw Error('Invalid award evidence');
   const url=new URL(row.source.url);
   if(url.username||url.password)throw Error('Invalid award link');
  }
  result[key]=rows;
 }
 return result;
}
export async function loadAwardRows(state:string,providers:DirectoryProvider[],presence:Record<string,string[]>){
 if(!Object.hasOwn(stateFips,state))throw Error('Invalid jurisdiction');
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/awards-'+state+'.json',{cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Missing award snapshot');
 return checkedAwardRows(state,providers,presence,await response.json());
}
export function awardMatches(row:ProviderFundingEvidence,query:string){
 return [row.title,row.recipient,row.awardCode,row.transactionId,row.rowId,row.equipmentSource?.text,row.source.label]
  .some(v=>v?.toLowerCase().includes(query));
}
export const checks={
 medicalUnknown:'Medical role unknown',medicalOutside:'Source reports no medical service',medicalProvisional:'Possible medical role',
 medicalConflict:'Medical evidence disagrees',needsClinical:'Medical evidence without structured measures',
 needsDenominator:'Outcomes missing valid counts or reporting context',pediatricReview:'Review pediatric scope and age range',processOnly:'Care process without reported outcome',
 pending:reviewLabels.pending,...followUpLabels,
 pendingCounty:'EMS follow-up · county needed',pendingPoint:'EMS follow-up · no map point',
 pendingFunding:'EMS follow-up · funding records',pendingEquipment:'EMS follow-up · equipment records',
 designation:'No reported service designation',
 fireResponse:reviewLabels.fireResponse,emsStaff:reviewLabels.emsStaff,
 matched:reviewLabels.matched,single:reviewLabels.single,identity:reviewLabels.identity,
 alsReview:reviewLabels.als,blsReview:reviewLabels.bls,scopeReview:reviewLabels.scope,
 rescue:'2024 rescue and EMS activity',
 rescueWithoutDesignation:'Rescue and EMS activity, service designation missing',
 billing:'Medicare transport billing, transport designation missing',
 tierSingle:'Billing review · One designation missing',
 tierLevel:'Billing review · Confirm care level only',
 tierTransport:'Billing review · Confirm transport only',
 tierBoth:'Billing review · Identify operator and both services',
 tierConflict:'Billing review · Conflicting medical evidence',
 tierFollowUp:'ALS or BLS billing with a missing clinical level or transport designation',
 billedALS:'Historical Medicare ALS billing',
 billedBLS:'Historical Medicare BLS billing',
 conflict:'Conflicting medical scope',
 clinical:'Clinical level missing',
 transport:'Transport designation missing',
 unassigned:'County unresolved',
 disputedCounty:'Unresolved county · competing records',
 locatedCounty:'Unresolved county · address to check',
 missingSite:'Unresolved county · address needed',
 noPoint:'All departments without a map point',
 noAddress:'No map point or directory address',
 location:'Address without a map point',
 stations:'Station information',
 equipment:'Equipment evidence',
 lifecycle:'Equipment without a lifecycle date',
 purchasing:'Procurement records',
 funding:'Funding records',
 awards:'Linked awards and transactions',
 descriptions:'Award records with project descriptions',
 adjustments:'Funding de-obligations',
 inventory:'Sourced equipment inventory records',
 leaders:'Named leadership contacts',
 all:'All departments',
};
export type Check=keyof typeof checks;
export function fieldReviewRows(state:string,county:string|undefined,providers:DirectoryProvider[],
 eligibility?:Record<string,ReviewSignals>,presence?:Record<string,string[]>,activities?:Record<string,Activity>,awardIndex?:AwardIndex){
 if(!Object.hasOwn(stateFips,state)||(county!==undefined&&!countyInState(county,state)))return [];
 return providers.flatMap(provider=>{
  const p=provider;
  if(p.ref.state!==state)return [];
  const counties=[p.county,...(p.otherPlaces??[]).map(place=>place.county)].filter(v=>countyInState(v,state));
  if(county&&!counties.includes(county))return [];
  const key=reviewKey(p),facts=eligibility?.[key],categories=presence?.[key],s=p.serviceClassification;
  const awards=awardIndex?.[key]??[];
  const activity=activities?.[key];
  const rescue=activities?(activity?.rescueEms??0)>0:undefined;
  const transport=s?s.transport.length===0:undefined;
  const equipment=categories?.includes('brief.equipment');
  const review=s&&p.serviceTrace?serviceReview(s,p.serviceTrace):undefined;
  const assessment=facts&&categories?providerReview(p.kind,facts,categories):undefined;
  const tier=tierReview(s,facts?.transportBilling,assessment?.status==='conflict');
  const available=!!s&&!!facts?.transportBilling&&!!assessment;
  const flags:Record<Check,boolean|undefined>={
   medicalUnknown:assessment&&assessment.status==='unknown',medicalOutside:assessment&&assessment.status==='sourceReportedOutside',
   medicalProvisional:assessment&&assessment.status==='provisional',medicalConflict:assessment&&assessment.status==='conflict',
   needsClinical:assessment&&assessment.status==='documented'&&!assessment.clinical,
   needsDenominator:assessment&&assessment.incompleteOutcomes>0,
   pediatricReview:assessment&&assessment.status==='documented'&&!assessment.pediatric,
   processOnly:assessment&&assessment.processes>0&&!assessment.outcomes,
   pendingCounty:review&&review.pending&&!counties.length,pendingPoint:review&&review.pending&&!p.point,
   pendingFunding:review&&review.pending&&categories?.includes('brief.funding'),
   pendingEquipment:review&&review.pending&&equipment,
   pending:review?.pending,mixedTier:review?.mixedTier,alsTier:review?.alsTier,blsTier:review?.blsTier,otherTier:review?.otherTier,
   staffLead:review?.staffLead,rosterLead:review?.rosterLead,responseLead:review?.responseLead,registrationLead:review?.registrationLead,
   fireResponse:review?.fireResponse,emsStaff:review?.emsStaff,
   matched:review?.matched,single:review?.single,identity:review?.identity,alsReview:review?.als,blsReview:review?.bls,scopeReview:review?.scope,
   rescue,rescueWithoutDesignation:rescue&&s?s.observations.length===0:rescue===false?false:undefined,
   designation:s?s.observations.length===0:undefined,
   billing:facts&&transport!==undefined?transport&&facts.medicareTransportNpis.length>0:undefined,
   tierSingle:available?!!tier?.single:undefined,
   tierLevel:available?tier?.issue==='level':undefined,tierTransport:available?tier?.issue==='transport':undefined,
   tierBoth:available?tier?.issue==='both':undefined,tierConflict:available?tier?.issue==='conflict':undefined,
   tierFollowUp:s&&facts?.transportBilling?(!s.clinical.length||!s.transport.length)&&facts.transportBilling.some(r=>!!billedTier(r.code)):undefined,
   billedALS:facts?.transportBilling?.some(r=>billedTier(r.code)==='ALS'),
   billedBLS:facts?.transportBilling?.some(r=>billedTier(r.code)==='BLS'),
   conflict:s?.conflictingMedicalScope,clinical:s?s.clinical.length===0:undefined,transport,
   noPoint:!p.point,noAddress:!p.address?.trim()&&!p.point,
   disputedCounty:!counties.length&&!!p.countyConflict,
   locatedCounty:!counties.length&&!p.countyConflict&&!!p.address?.trim(),
   missingSite:!counties.length&&!p.countyConflict&&!p.address?.trim(),
   unassigned:!counties.length,location:!!p.address?.trim()&&!p.point,
   stations:categories?.includes('brief.stations'),equipment,
   lifecycle:categories?!!equipment&&!categories.includes('lifecycleDate'):undefined,
   purchasing:categories?.includes('brief.procurement'),funding:categories?.includes('brief.funding'),
   awards:awardIndex?awards.length>0:undefined,
   descriptions:awardIndex?awards.some(r=>!!r.equipmentSource):undefined,
   adjustments:awardIndex?awards.some(r=>r.status==='De-obligation'):undefined,
   inventory:facts?facts.sourcedCurrentDeviceRows>0:undefined,
   leaders:facts?.namedLeadership,all:true,
  };
  return [{provider,key,flags,tier,facts,categories,activity,awards,assessment}];
 }).sort((a,b)=>a.provider.name.localeCompare(b.provider.name));
}

/** Match a pair only on a single report, even for departments with multiple stations. */
export function matchesReviewScope(p:DirectoryProvider,kind:string,clinical:string,transport:string){
 if(kind==='fire-medical')return matchesDirectoryServiceFilter(p,{context:kind,clinical,transport});
 if(kind==='ems-scope')return matchesOrganization(p,'ems')&&matchesProviderService(p.serviceClassification,clinical,transport);
 return (kind==='all'||p.kind===kind)&&matchesProviderService(p.serviceClassification,clinical,transport);
}
