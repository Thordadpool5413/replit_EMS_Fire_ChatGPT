import {loadRetainedMedicareSnapshot,medicareSnapshotDataset,type MedicareEdition} from './cmsAmbulanceEvidence';
import {validateNpiCheckDigit} from './npiVerificationService';
import {loadReconciliationSourceLedger} from './providerCatalogAssets';

export type MedicaidYears=Record<string,[number,number]>;
export const retainedMedicaidSource='https://opendata.hhs.gov/datasets/medicaid-provider-spending';
export function isMedicaidYearTuple(year:string,tuple:unknown):tuple is [number,number]{
 return /^\d{4}$/.test(year)&&Array.isArray(tuple)&&tuple.length===2&&tuple.every(Number.isSafeInteger);
}
/** Validate the selected original billing organization's entire retained history.
 * An invalid row fails the source, never silently becoming zero or absent.
 */
export function parseRetainedMedicaidYears(raw:unknown):MedicaidYears{
 if(raw===null||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid retained Medicaid history');
 const entries=Object.entries(raw);
 if(entries.some(([year,row])=>!isMedicaidYearTuple(year,row)))throw Error('Invalid retained Medicaid annual fields');
 return Object.fromEntries(entries) as MedicaidYears;
}
export function retainedMedicaidRows(years:MedicaidYears){
 const checked=parseRetainedMedicaidYears(years);
 return Object.entries(checked).sort(([a],[b])=>b.localeCompare(a)).map(([year,[claimLines,paidCents]])=>{
  const previous=checked[String(Number(year)-1)];
  const change=(value:number,prior:number|undefined)=>prior!==undefined&&prior>0?(value-prior)/prior:undefined;
  return {year,claimLines,paidCents,lineChange:change(claimLines,previous?.[0]),paymentChange:change(paidCents,previous?.[1])};
 });
}
// Converting the entire amount to fractional dollars can merge adjacent safe cent values.
export function formatUsdCents(cents:number,minimumFractionDigits:0|2=2):string{
 if(!Number.isSafeInteger(cents))return 'Unavailable';
 const amount=Math.abs(cents);
 const remainder=amount%100;
 const dollars=(amount-remainder)/100;
 const fraction=String(remainder).padStart(2,'0');
 const visible=minimumFractionDigits===0?fraction.replace(/0+$/,''):fraction;
 return (cents<0?'-$':'$')+dollars.toLocaleString('en-US')+(visible?'.'+visible:'');
}
export function medicaidDiscoveryFacts(npi:string,years:MedicaidYears){
 if(!validateNpiCheckDigit(npi).isValid)return [];
 return retainedMedicaidRows(years).map(({year,claimLines,paidCents})=>({
  topic:'Medicaid',detail:'Billing NPI '+npi+' · '+claimLines.toLocaleString('en-US')+' published transport and mileage claim lines · '+formatUsdCents(paidCents)+' paid. Small cells suppressed; not operating-provider revenue or unique transports.',
  source:{date:year,label:'HHS Medicaid provider spending',url:retainedMedicaidSource},
  fields:[
   {field:'npi',path:'Billing NPI',value:npi},
   {field:'year',path:'Reporting year',value:year},
   {field:'claimLines',path:'Published transport and mileage claim lines',value:claimLines},
   {field:'paidCents',path:'Published paid amount (integer cents)',value:paidCents}
  ]
 }));
}
export type OrganizationBillingReference={
 npi:string;
 medicare?:{shard:string;dataset:string;checked:string;rowCount:number};
 medicaid?:{shard:string;years:string[]};
};
export type RetainedMedicareEvidence={checked:string;dataset:string;codes:MedicareEdition['codes'];provider:MedicareEdition['providers'][string]};
export type OrganizationBillingValues={npi:string;medicare?:RetainedMedicareEvidence;medicaid?:MedicaidYears};
export const medicareBillingShard=(npi:string)=>'data/providers/medicare-2024-'+npi[1]+'.json';
export const medicaidBillingShard=(npi:string)=>'data/medicaid/'+npi.slice(0,2)+'.json';
const medicaidCache=new Map<string,Promise<Record<string,MedicaidYears>>>();
export async function loadRetainedMedicaidYears(npi:string):Promise<MedicaidYears>{
 if(!validateNpiCheckDigit(npi).isValid)return {};
 const path=medicaidBillingShard(npi);
 let pending=medicaidCache.get(path);
 if(!pending){
  pending=fetch((import.meta.env?.BASE_URL??'/')+path,{signal:AbortSignal.timeout(20000)}).then(async response=>{
   if(!response.ok)throw Error('Retained Medicaid snapshot unavailable');
   const raw=await response.json();
   if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid Medicaid shard');
   return raw as Record<string,MedicaidYears>;
  }).catch(error=>{medicaidCache.delete(path);throw error;});
  medicaidCache.set(path,pending);
 }
 const shard=await pending;
 return Object.hasOwn(shard,npi)?parseRetainedMedicaidYears(shard[npi]):{};
}
export function validateBillingReference(ref:OrganizationBillingReference,medicare?:RetainedMedicareEvidence,medicaid?:MedicaidYears):OrganizationBillingValues{
 if(!validateNpiCheckDigit(ref.npi).isValid||(!ref.medicare&&!ref.medicaid))throw Error('Invalid retained billing identity');
 if(ref.medicare){
  const m=ref.medicare;
  if(m.shard!==medicareBillingShard(ref.npi)||m.dataset!==medicareSnapshotDataset||!medicare||medicare.dataset!==m.dataset||medicare.checked!==m.checked||medicare.provider[4].length!==m.rowCount)throw Error('Medicare retained edition or record mismatch');
  for(const row of medicare.provider[4]){
   if(row.length!==8||!['F','O'].includes(row[1])||row.slice(2).some(v=>v!==null&&(typeof v!=='number'||!Number.isFinite(v))))throw Error('Invalid retained Medicare service fields');
  }
 }else if(medicare)throw Error('Unexpected Medicare observation');
 if(ref.medicaid){
  if(ref.medicaid.shard!==medicaidBillingShard(ref.npi)||!medicaid||JSON.stringify(Object.keys(medicaid).sort())!==JSON.stringify(ref.medicaid.years))throw Error('Medicaid retained years mismatch');
  for(const [year,row] of Object.entries(medicaid)){
   if(!isMedicaidYearTuple(year,row))throw Error('Invalid retained Medicaid annual fields');
  }
 }else if(medicaid)throw Error('Unexpected Medicaid observation');
 return {npi:ref.npi,...(medicare?{medicare}:{}),...(medicaid?{medicaid}:{})};
}
export type RetainedBillingPayer='medicare'|'medicaid';
type RetainedBillingLoaders={
 medicare:(npi:string)=>Promise<RetainedMedicareEvidence|undefined>;
 medicaid:(npi:string)=>Promise<MedicaidYears>;
};
const retainedBillingLoaders:RetainedBillingLoaders={medicare:loadRetainedMedicareSnapshot,medicaid:loadRetainedMedicaidYears};

/** Read and validate one already-linked source without depending on the other payer.
 * A failed edition or malformed observation is withheld, never converted to zero.
 * No live query, new identity or operating-provider attribution is created. */
export async function loadOrganizationBillingSource(
 ref:OrganizationBillingReference,payer:RetainedBillingPayer,
 loaders:RetainedBillingLoaders=retainedBillingLoaders
):Promise<OrganizationBillingValues>{
 if(!validateNpiCheckDigit(ref.npi).isValid)throw Error('Invalid retained billing identity');
 if(payer==='medicare'){
  const m=ref.medicare;
  if(!m||m.shard!==medicareBillingShard(ref.npi)||m.dataset!==medicareSnapshotDataset)throw Error('Invalid retained Medicare reference');
  return validateBillingReference({npi:ref.npi,medicare:m},await loaders.medicare(ref.npi));
 }
 const m=ref.medicaid;
 if(!m||m.shard!==medicaidBillingShard(ref.npi))throw Error('Invalid retained Medicaid reference');
 return validateBillingReference({npi:ref.npi,medicaid:m},undefined,await loaders.medicaid(ref.npi));
}

/** Preserve the strict full-reference contract for callers requiring both sources.
 * Interactive consumers use independent source queries so that each can settle,
 * render and retry without suppressing or reloading the other. */
export async function loadOrganizationBillingValues(ref:OrganizationBillingReference):Promise<OrganizationBillingValues>{
 if(!validateNpiCheckDigit(ref.npi).isValid||(!ref.medicare&&!ref.medicaid))throw Error('Invalid retained billing identity');
 const [medicare,medicaid]=await Promise.all([
  ref.medicare?loadOrganizationBillingSource(ref,'medicare'):undefined,
  ref.medicaid?loadOrganizationBillingSource(ref,'medicaid'):undefined
 ]);
 return validateBillingReference(ref,medicare?.medicare,medicaid?.medicaid);
}

/** The verified route, not source-address state, is the billing association.
 * Shared identities stay at their original NPI grain. */
export type ProviderBillingSourceRecord={id:string;status:string;reason:string;sourceState?:string;routes?:{state:string;route:string}[];billingReference?:OrganizationBillingReference};
export function providerBillingSourceRecords(rows:readonly ProviderBillingSourceRecord[],state:string,route:string){
 return rows.filter(row=>row.status==='linked'&&row.id===row.billingReference?.npi&&validateNpiCheckDigit(row.id).isValid&&
  row.routes?.some(r=>r.state===state&&r.route===route));
}
export async function loadProviderBillingSourceRecords(state:string,route:string,signal?:AbortSignal){
 const rows=await loadReconciliationSourceLedger<ProviderBillingSourceRecord>('organization-billing',{signal},state);
 if(rows.some(r=>!r?.billingReference||r.id!==r.billingReference.npi))throw Error('Invalid retained billing source ledger');
 return providerBillingSourceRecords(rows,state,route);
}

/** Use only rows from one NPI. Never average yearly averages or fill missing years. */
export function retainedPaymentSummary(rows:ReturnType<typeof retainedMedicaidRows>){
 if(rows.length<2||new Set(rows.map(r=>r.year)).size!==rows.length)return;
 let cents=0,lines=0;
 for(const row of rows){
  if(row.claimLines<0||!Number.isSafeInteger(row.claimLines)||!Number.isSafeInteger(row.paidCents))return;
  cents+=row.paidCents;
  lines+=row.claimLines;
  if(!Number.isSafeInteger(cents)||!Number.isSafeInteger(lines))return;
 }
 return {cents,lines,perLine:lines>0?cents/lines/100:undefined};
}
