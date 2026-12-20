import {billedTier,isCmsTransportService,type BillingRow} from './cmsAmbulanceEvidence';
import {matchesProviderService} from './providerServiceClassification';
import {matchesDirectoryServiceFilter,matchesOrganization,type DirectoryProvider} from './providerCatalog';
import {countyInState,stateFips} from './retainedGeographicScope';

export type ReviewSignals={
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
export const checks={
 designation:'No reported service designation',
 rescue:'2024 rescue and EMS activity',
 rescueWithoutDesignation:'Rescue and EMS activity, service designation missing',
 billing:'Medicare transport billing, transport designation missing',
 billedALS:'Historical Medicare ALS billing',
 billedBLS:'Historical Medicare BLS billing',
 conflict:'Conflicting medical scope',
 clinical:'Clinical level missing',
 transport:'Transport designation missing',
 unassigned:'County unresolved',
 noPoint:'All departments without a map point',
 noAddress:'No map point or directory address',
 location:'Address without a map point',
 stations:'Station information',
 equipment:'Equipment evidence',
 lifecycle:'Equipment without a lifecycle date',
 purchasing:'Procurement records',
 funding:'Funding records',
 leaders:'Named leadership contacts',
 all:'All departments',
};
export type Check=keyof typeof checks;
export function fieldReviewRows(state:string,county:string|undefined,providers:DirectoryProvider[],
 eligibility?:Record<string,ReviewSignals>,presence?:Record<string,string[]>,activities?:Record<string,Activity>){
 if(!Object.hasOwn(stateFips,state)||(county!==undefined&&!countyInState(county,state)))return [];
 return providers.flatMap(provider=>{
  const p=provider;
  if(p.ref.state!==state)return [];
  const counties=[p.county,...(p.otherPlaces??[]).map(place=>place.county)].filter(v=>countyInState(v,state));
  if(county&&!counties.includes(county))return [];
  const key=reviewKey(p),facts=eligibility?.[key],categories=presence?.[key],s=p.serviceClassification;
  const activity=activities?.[key];
  const rescue=activities?(activity?.rescueEms??0)>0:undefined;
  const transport=s?s.transport.length===0:undefined;
  const equipment=categories?.includes('brief.equipment');
  const flags:Record<Check,boolean|undefined>={
   rescue,rescueWithoutDesignation:rescue&&s?s.observations.length===0:rescue===false?false:undefined,
   designation:s?s.observations.length===0:undefined,
   billing:facts&&transport!==undefined?transport&&facts.medicareTransportNpis.length>0:undefined,
   billedALS:facts?.transportBilling?.some(r=>billedTier(r.code)==='ALS'),
   billedBLS:facts?.transportBilling?.some(r=>billedTier(r.code)==='BLS'),
   conflict:s?.conflictingMedicalScope,clinical:s?s.clinical.length===0:undefined,transport,
   noPoint:!p.point,noAddress:!p.address?.trim()&&!p.point,
   unassigned:!counties.length,location:!!p.address?.trim()&&!p.point,
   stations:categories?.includes('brief.stations'),equipment,
   lifecycle:categories?!!equipment&&!categories.includes('lifecycleDate'):undefined,
   purchasing:categories?.includes('brief.procurement'),funding:categories?.includes('brief.funding'),
   leaders:facts?.namedLeadership,all:true,
  };
  return [{provider,key,flags,facts,categories,activity}];
 }).sort((a,b)=>a.provider.name.localeCompare(b.provider.name));
}

/** Match a pair only on a single report, even for departments with multiple stations. */
export function matchesReviewScope(p:DirectoryProvider,kind:string,clinical:string,transport:string){
 if(kind==='fire-medical')return matchesDirectoryServiceFilter(p,{context:kind,clinical,transport});
 if(kind==='ems-scope')return matchesOrganization(p,'ems')&&matchesProviderService(p.serviceClassification,clinical,transport);
 return (kind==='all'||p.kind===kind)&&matchesProviderService(p.serviceClassification,clinical,transport);
}
