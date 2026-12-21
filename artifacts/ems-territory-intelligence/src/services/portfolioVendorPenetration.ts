import {PRIMARY_EQUIPMENT_CATEGORIES,portfolioProviderKey,equipmentDirectoryCounties,type PortfolioDirectoryProvider,type PortfolioEquipmentPrioritySnapshot,type PrimaryEquipmentCategory} from './portfolioEquipmentPriority';
import {canonicalReportedVendor,type ReportedVendor} from './reportedVendorIdentity';
import type {ProviderEquipmentEvidence} from '../data/providerProfileEvidence';

const validDay=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
function knownMaker(row:ProviderEquipmentEvidence){
 const manufacturer=canonicalReportedVendor(row.manufacturer),brand=canonicalReportedVendor(row.brand);
 // Do not relabel an explicit conflicting or unrecognized manufacturer as a brand.
 if(row.manufacturer?.trim())return manufacturer&&brand&&manufacturer!==brand?undefined:manufacturer;
 return brand;
}
type VendorStats={denominator:number;datedInServiceProfiles:number;recognizedMakerProfiles:number;unrecognizedMakerOnlyProfiles:number;withoutDatedInServiceProfiles:number;mixedMakerProfiles:number;vendors:{name:ReportedVendor;profiles:number;percent:number;percentOfRecognizedMakerProfiles:number}[]};
type VendorResult=Record<PrimaryEquipmentCategory,VendorStats>;
/** Index the canonical population once. All geographic and filtered views
 * use the same profile-grain calculation, including empty scopes. */
function createCalculator(snapshot:PortfolioEquipmentPrioritySnapshot,asOf:string){
 if(!snapshot.population||!validDay(asOf))return undefined;
 const population=new Set(snapshot.population.map(p=>portfolioProviderKey(p.ref)));
 if(population.size!==snapshot.population.length)throw Error('Vendor penetration requires unique canonical population routes');
 const byProvider=new Map<string,ProviderEquipmentEvidence[]>();
 for(const p of snapshot.providers){
  const key=portfolioProviderKey(p.ref);
  if(key!==p.evidenceKey||!population.has(key)||byProvider.has(key))throw Error('Vendor penetration evidence route is invalid or duplicated');
  byProvider.set(key,p.equipment);
 }
 const eligible=new Map<string,Map<PrimaryEquipmentCategory,Set<ReportedVendor>>>();
 for(const [key,rows] of byProvider){
  const categories=new Map<PrimaryEquipmentCategory,Set<ReportedVendor>>();
  for(const row of rows){
   const family=PRIMARY_EQUIPMENT_CATEGORIES.find(c=>c===row.category);
   if(!family||row.status!=='In service reported'||!validDay(row.source.date)||row.source.date>asOf)continue;
   const makers=categories.get(family)??new Set<ReportedVendor>();
   const maker=knownMaker(row);
   if(maker)makers.add(maker);
   categories.set(family,makers);
  }
  eligible.set(key,categories);
 }
 return (providers:readonly PortfolioDirectoryProvider[]):VendorResult=>{
  const selected=new Set(providers.map(p=>portfolioProviderKey(p.ref)));
  if(selected.size!==providers.length||[...selected].some(key=>!population.has(key)))throw Error('Vendor penetration requires unique canonical directory profiles');
  const result={} as VendorResult;
  for(const family of PRIMARY_EQUIPMENT_CATEGORIES){
   const counts=new Map<ReportedVendor,number>();let dated=0,recognized=0,mixed=0;
   for(const key of selected){
    const makers=eligible.get(key)?.get(family);
    if(!makers)continue;
    dated++;
    if(makers.size)recognized++;
    if(makers.size>1)mixed++;
    for(const maker of makers)counts.set(maker,(counts.get(maker)??0)+1);
   }
   const denominator=selected.size;
   result[family]={denominator,datedInServiceProfiles:dated,recognizedMakerProfiles:recognized,unrecognizedMakerOnlyProfiles:dated-recognized,withoutDatedInServiceProfiles:denominator-dated,mixedMakerProfiles:mixed,
    vendors:[...counts].map(([name,profiles])=>({name,profiles,percent:profiles/denominator*100,percentOfRecognizedMakerProfiles:profiles/recognized*100})).sort((a,b)=>b.profiles-a.profiles||a.name.localeCompare(b.name))};
  }
  return result;
 };
}
export function portfolioVendorPenetration(snapshot:PortfolioEquipmentPrioritySnapshot,providers:readonly PortfolioDirectoryProvider[],asOf:string){
 return createCalculator(snapshot,asOf)?.(providers);
}
/** Verify all current county references, including those with zero directory
 * profiles. County associations can overlap and never imply device location. */
export function portfolioVendorPenetrationByGeography(snapshot:PortfolioEquipmentPrioritySnapshot,asOf:string,countyState:ReadonlyMap<string,string>){
 const calculate=createCalculator(snapshot,asOf);
 if(!calculate||!snapshot.population)return undefined;
 const states=new Map<string,PortfolioDirectoryProvider[]>(),counties=new Map<string,PortfolioDirectoryProvider[]>();
 for(const [county,state] of countyState){
  if(!/^\d{5}$/.test(county)||!(/^[A-Z]{2}$/.test(state)))throw Error('Invalid canonical vendor geography reference');
  if(!states.has(state))states.set(state,[]);
  counties.set(state+'/'+county,[]);
 }
 for(const p of snapshot.population){
  const state=states.get(p.ref.state);
  if(!state)throw Error('Unknown canonical provider state');
  state.push(p);
  for(const county of equipmentDirectoryCounties({...p,equipment:[]})){
   const scope=counties.get(p.ref.state+'/'+county.fips);
   if(!scope)throw Error('Unknown or cross-state canonical provider county');
   scope.push(p);
  }
 }
 const rollup=(m:Map<string,PortfolioDirectoryProvider[]>)=>Object.fromEntries([...m].sort(([a],[b])=>a.localeCompare(b)).map(([key,rows])=>[key,calculate(rows)]));
 return {asOf,national:calculate(snapshot.population),states:rollup(states),counties:rollup(counties)};
}
