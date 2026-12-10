import {PRIMARY_EQUIPMENT_CATEGORIES,portfolioProviderKey,type PortfolioDirectoryProvider,type PortfolioEquipmentPrioritySnapshot,type PrimaryEquipmentCategory} from './portfolioEquipmentPriority';
import {canonicalReportedVendor,type ReportedVendor} from './reportedVendorIdentity';
import type {ProviderEquipmentEvidence} from '../data/providerProfileEvidence';

const validDay=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
function knownMaker(row:ProviderEquipmentEvidence){
 const manufacturer=canonicalReportedVendor(row.manufacturer),brand=canonicalReportedVendor(row.brand);
 // Do not relabel an explicit conflicting or unrecognized manufacturer as a brand.
 if(row.manufacturer?.trim())return manufacturer&&brand&&manufacturer!==brand?undefined:manufacturer;
 return brand;
}
type VendorStats={denominator:number;datedInServiceProfiles:number;recognizedMakerProfiles:number;unrecognizedMakerOnlyProfiles:number;withoutDatedInServiceProfiles:number;mixedMakerProfiles:number;vendors:{name:ReportedVendor;profiles:number;percent:number}[]};
export function portfolioVendorPenetration(snapshot:PortfolioEquipmentPrioritySnapshot,providers:readonly PortfolioDirectoryProvider[],asOf:string){
 if(!snapshot.population||!validDay(asOf))return undefined;
 const population=new Set(snapshot.population.map(p=>portfolioProviderKey(p.ref)));
 const selected=new Set(providers.map(p=>portfolioProviderKey(p.ref)));
 if(selected.size!==providers.length||[...selected].some(key=>!population.has(key)))throw Error('Vendor penetration requires unique canonical directory profiles');
 const byProvider=new Map(snapshot.providers.map(p=>[p.evidenceKey,p.equipment]));
 const result={} as Record<PrimaryEquipmentCategory,VendorStats>;
 for(const family of PRIMARY_EQUIPMENT_CATEGORIES){
  const counts=new Map<ReportedVendor,number>();let dated=0,recognized=0,mixed=0;
  for(const key of selected){
   const rows=(byProvider.get(key)??[]).filter(r=>r.category===family&&r.status==='In service reported'&&validDay(r.source.date)&&r.source.date<=asOf);
   if(!rows.length)continue;
   dated++;
   const makers=new Set(rows.map(knownMaker).filter((v):v is ReportedVendor=>v!==undefined));
   if(makers.size)recognized++;
   if(makers.size>1)mixed++;
   for(const maker of makers)counts.set(maker,(counts.get(maker)??0)+1);
  }
  const denominator=selected.size;
  result[family]={denominator,datedInServiceProfiles:dated,recognizedMakerProfiles:recognized,unrecognizedMakerOnlyProfiles:dated-recognized,withoutDatedInServiceProfiles:denominator-dated,mixedMakerProfiles:mixed,vendors:[...counts].map(([name,profiles])=>({name,profiles,percent:profiles/denominator*100})).sort((a,b)=>b.profiles-a.profiles||a.name.localeCompare(b.name))};
 }
 return result;
}
