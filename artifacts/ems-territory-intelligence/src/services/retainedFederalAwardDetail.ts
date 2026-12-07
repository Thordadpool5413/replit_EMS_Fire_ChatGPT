import {validateFederalTransactionHistory,type FederalTransactionHistory} from './federalTransactionLifecycle';
// Exact retained public award details. Source recipient is a contractor, not an inferred end user.
export const federalRetainedFields=["recipientName","recipientUei","recipientDuns","recipientId","parentRecipientName","parentRecipientUei","recipientState","recipientCity","recipientCounty","recipientCountyFips","performanceState","performanceCity","performanceCounty","performanceCountyFips","description","contractType","dateSigned","performanceStart","performanceEnd","lastModified","totalObligation","totalOutlay","accountObligation","accountOutlay","baseExercisedOptions","baseAllOptions","subawardCount","totalSubawardAmount","awardingAgency","awardingSubAgency","awardingOffice","fundingAgency","fundingSubAgency","fundingOffice","naics","naicsDescription","psc","pscDescription","solicitationId","competition","setAside","numberOfOffers","pricingType"] as const;
export const federalMoneyFields=["totalObligation","totalOutlay","accountObligation","accountOutlay","baseExercisedOptions","baseAllOptions","totalSubawardAmount"] as const;
type NativeField=typeof federalRetainedFields[number];
export type RetainedFederalAwardDetail={id:string;sourceUrl:string;observedOn:string;payloadSha256:string;retainedSourceId:string;relationship:'contract-recipient';fields:Record<NativeField,string|number|null>;transactionHistory?:FederalTransactionHistory};
export type FederalCountyConflict={id:string;sourceUrl:string;observedOn:string;originalSnapshotThrough:string;originalState:string;originalCountyFips:string;reportedState:string;reportedCountyFips:string;performanceState:string|null;performanceCountyFips:string|null;recipientName:string;recipientUei:string|null;description:string|null;obligation:number|null;currentEndDate:string|null;potentialEndDate:string|null;payloadSha256:string;status:'recipient-county-conflict'};
export type FederalAwardDetailEdition={schemaVersion:1;source:'USAspending';retainedContractRows:number;records:RetainedFederalAwardDetail[];heldCountyConflicts?:FederalCountyConflict[]};
export const nativeContractId=(x:unknown):x is string=>typeof x==='string'&&/^CONT_AWD_[A-Za-z0-9_-]{1,230}$/.test(x);
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const day=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function parseFederalAwardDetailEdition(input:unknown):FederalAwardDetailEdition{
 if(!object(input)||input.schemaVersion!==1||input.source!=='USAspending'||typeof input.retainedContractRows!=='number'||!Number.isSafeInteger(input.retainedContractRows)||!Array.isArray(input.records)||input.retainedContractRows<input.records.length)throw Error('Invalid retained federal edition');
 const seen=new Set<string>();
 for(const d of input.records){
  if(!object(d)||!nativeContractId(d.id)||seen.has(d.id)||d.sourceUrl!=='https://api.usaspending.gov/api/v2/awards/'+d.id+'/'||!day(d.observedOn)||typeof d.payloadSha256!=='string'||!/^[0-9a-f]{64}$/.test(d.payloadSha256)||d.retainedSourceId!=='usaspending:'+d.id||d.relationship!=='contract-recipient'||!object(d.fields))throw Error('Invalid retained federal record');
  const f=d.fields;
  if(Object.keys(f).length!==federalRetainedFields.length)throw Error('Unexpected retained detail fields');
  for(const k of federalRetainedFields){
   const v=f[k];
   if(v===null)continue;
   if((["totalObligation","totalOutlay","accountObligation","accountOutlay","baseExercisedOptions","baseAllOptions","subawardCount","totalSubawardAmount"] as string[]).includes(k)){
    if(typeof v!=='number'||!Number.isFinite(v)||k==='subawardCount'&&(!Number.isSafeInteger(v)||v<0))throw Error('Invalid retained federal numeric value');
   }else if(typeof v!=='string'||!v.trim()||v.length>100000)throw Error('Invalid retained federal text');
  }
  for(const k of ['recipientCountyFips','performanceCountyFips'])if(f[k]!==null&&(typeof f[k]!=='string'||!/^\d{5}$/.test(f[k] as string)))throw Error('Invalid federal county FIPS');
  if(typeof f.recipientName!=='string'||typeof f.recipientState!=='string'||!(/^[A-Z]{2}$/.test(f.recipientState)))throw Error('Missing legal recipient');
  if(d.transactionHistory!==undefined)validateFederalTransactionHistory(d.transactionHistory,d.id,f.totalObligation as string|number|null);
  seen.add(d.id);
 }
 if(input.heldCountyConflicts!==undefined){
  if(!Array.isArray(input.heldCountyConflicts)||input.records.length+input.heldCountyConflicts.length>input.retainedContractRows)throw Error('Invalid federal conflict population');
  for(const r of input.heldCountyConflicts){
   if(!object(r)||!nativeContractId(r.id)||seen.has(r.id)||r.status!=='recipient-county-conflict'||r.sourceUrl!=='https://api.usaspending.gov/api/v2/awards/'+r.id+'/'||!day(r.observedOn)||!day(r.originalSnapshotThrough)||r.originalState!==r.reportedState||typeof r.reportedState!=='string'||!(/^[A-Z]{2}$/.test(r.reportedState))||typeof r.originalCountyFips!=='string'||!(/^\d{5}$/.test(r.originalCountyFips))||typeof r.reportedCountyFips!=='string'||!(/^\d{5}$/.test(r.reportedCountyFips))||r.originalCountyFips===r.reportedCountyFips||r.originalCountyFips.slice(0,2)!==r.reportedCountyFips.slice(0,2)||typeof r.recipientName!=='string'||!r.recipientName||typeof r.payloadSha256!=='string'||!(/^[a-f0-9]{64}$/.test(r.payloadSha256)))throw Error('Invalid held recipient county evidence');
   for(const k of ['recipientUei','description','currentEndDate','potentialEndDate','performanceState','performanceCountyFips'])if(r[k]!==null&&(typeof r[k]!=='string'||!r[k]))throw Error('Invalid held source value');
   if(r.performanceCountyFips!==null&&(!r.performanceState||!/^\d{5}$/.test(r.performanceCountyFips as string)))throw Error('Invalid held performance county');
   if(r.obligation!==null&&(typeof r.obligation!=='number'||!Number.isFinite(r.obligation)))throw Error('Invalid held obligation');
   seen.add(r.id);
  }
 }
 return input as unknown as FederalAwardDetailEdition;
}
export function federalGeographicDetails(edition:FederalAwardDetailEdition,state:string,county?:string){
 return edition.records.flatMap(record=>{
  const f=record.fields;
  const recipient=(state==='all'||f.recipientState===state)&&(!county||f.recipientCountyFips===county);
  const performance=(state==='all'||f.performanceState===state)&&(!county||f.performanceCountyFips===county)&&f.performanceState!==null;
  return recipient||performance?[{record,recipient,performance}]:[];
 });
}
export function federalCountyConflicts(edition:FederalAwardDetailEdition,state:string,county?:string){
 return (edition.heldCountyConflicts??[]).flatMap(record=>{
  const original=(state==='all'||record.originalState===state)&&(!county||record.originalCountyFips===county);
  const reported=(state==='all'||record.reportedState===state)&&(!county||record.reportedCountyFips===county);
  const performance=record.performanceState!==null&&(state==='all'||record.performanceState===state)&&(!county||record.performanceCountyFips===county);
  return original||reported||performance?[{record,original,reported,performance}]:[];
 });
}
export async function loadRetainedFederalAwardDetails(signal?:AbortSignal){
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/federal-award-details.json',{signal});
 if(!response.ok)throw Error('Retained federal award details unavailable');
 return parseFederalAwardDetailEdition(await response.json());
}
