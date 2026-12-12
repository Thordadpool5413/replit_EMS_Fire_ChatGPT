import {stateFips,fipsState} from './retainedGeographicScope';
// Geographic totals are published billing-organization observations, not
// transport geography, current provider revenue or individual account evidence.
export type MedicaidAreaYears=Record<string,[number,number,number]>;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function parseMedicaidAreaYears(value:unknown):MedicaidAreaYears{
 if(!object(value))throw Error('Invalid retained Medicaid area history');
 const entries=Object.entries(value);
 if(entries.some(([year,row])=>!/^20\d{2}$/.test(year)||!Array.isArray(row)||row.length!==3||
   !row.every(v=>Number.isSafeInteger(v)&&v>=0)))throw Error('Invalid retained Medicaid area observation');
 return Object.fromEntries(entries) as MedicaidAreaYears;
}
export function selectMedicaidArea(value:unknown,area:string):MedicaidAreaYears|undefined{
 if(!/^(?:[A-Z]{2}|\d{5})$/.test(area)||!object(value))throw Error('Invalid retained Medicaid area selection');
 return Object.hasOwn(value,area)?parseMedicaidAreaYears(value[area]):undefined;
}
/** Validate the entire retained financial snapshot before selecting one area.
 * County totals may omit unmatched billing organizations; never manufacture
 * missing county values from statewide or national balances. */
export function parseMedicaidAreaSnapshot(raw:unknown):Record<string,MedicaidAreaYears>{
 if(!object(raw)||!Object.hasOwn(raw,'US')||Object.keys(stateFips).some(s=>!Object.hasOwn(raw,s)))throw Error('Invalid Medicaid geographic snapshot');
 const result=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,parseMedicaidAreaYears(value)]));
 const national=result.US,years=Object.keys(national);
 if(!years.length)throw Error('Missing national Medicaid reporting periods');
 const countyTotals=new Map<string,number[]>();
 for(const [key,history] of Object.entries(result)){
  if(key!=='US'&&!Object.hasOwn(stateFips,key)&&(!/^\d{5}$/.test(key)||!fipsState.has(key.slice(0,2))))throw Error('Invalid Medicaid geography');
  for(const [year,tuple] of Object.entries(history)){
   if(!Object.hasOwn(national,year))throw Error('Unmatched Medicaid reporting period');
   if(/^\d{5}$/.test(key)){
    const aggregateKey=fipsState.get(key.slice(0,2))+'/'+year,values=countyTotals.get(aggregateKey)??[0,0,0];
    tuple.forEach((v,i)=>values[i]+=v);
    countyTotals.set(aggregateKey,values);
   }
  }
 }
 for(const [key,values] of countyTotals){
  const [state,year]=key.split('/');
  if(values.some((v,i)=>!Number.isSafeInteger(v)||v>(result[state][year]?.[i]??0)))throw Error('Medicaid county observations exceed state totals');
 }
 for(const year of years){
  const sums=[0,0,0];
  for(const state of Object.keys(stateFips))result[state][year]?.forEach((v,i)=>sums[i]+=v);
  if(sums.some((v,i)=>!Number.isSafeInteger(v)||v!==national[year][i]))throw Error('Medicaid state totals do not reconcile nationally');
 }
 return result;
}
export async function loadMedicaidArea(area:string,signal:AbortSignal,fetcher:typeof fetch=fetch):Promise<MedicaidAreaYears|undefined>{
 const response=await fetcher((import.meta.env?.BASE_URL??'/')+'data/medicaid/areas.json',{signal});
 if(!response.ok)throw Error('Retained Medicaid area snapshot unavailable');
 return selectMedicaidArea(parseMedicaidAreaSnapshot(await response.json()),area);
}
