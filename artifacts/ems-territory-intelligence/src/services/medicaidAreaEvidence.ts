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
export async function loadMedicaidArea(area:string,signal:AbortSignal,fetcher:typeof fetch=fetch):Promise<MedicaidAreaYears|undefined>{
 const response=await fetcher((import.meta.env?.BASE_URL??'/')+'data/medicaid/areas.json',{signal});
 if(!response.ok)throw Error('Retained Medicaid area snapshot unavailable');
 return selectMedicaidArea(await response.json(),area);
}
