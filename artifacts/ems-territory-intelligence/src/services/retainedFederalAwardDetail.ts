import {retainedGeographicScope} from './retainedGeographicScope';
import {validateFederalTransactionHistory,type FederalTransactionHistory} from './federalTransactionLifecycle';
// Exact retained public award details. Source recipient is a contractor, not an inferred end user.
export const federalRetainedFields=["recipientName","recipientUei","recipientDuns","recipientId","parentRecipientName","parentRecipientUei","recipientState","recipientCity","recipientCounty","recipientCountyFips","performanceState","performanceCity","performanceCounty","performanceCountyFips","description","contractType","dateSigned","performanceStart","performanceEnd","lastModified","totalObligation","totalOutlay","accountObligation","accountOutlay","baseExercisedOptions","baseAllOptions","subawardCount","totalSubawardAmount","awardingAgency","awardingSubAgency","awardingOffice","fundingAgency","fundingSubAgency","fundingOffice","naics","naicsDescription","psc","pscDescription","solicitationId","competition","setAside","numberOfOffers","pricingType"] as const;
export const federalMoneyFields=["totalObligation","totalOutlay","accountObligation","accountOutlay","baseExercisedOptions","baseAllOptions","totalSubawardAmount"] as const;
type NativeField=typeof federalRetainedFields[number];
export const annualContractFields=["action_date","action_type","action_type_code","award_id_piid","award_type","award_type_code","awarding_agency_name","awarding_sub_agency_name","base_and_all_options_value","base_and_exercised_options_value","contract_award_unique_key","contract_transaction_unique_key","federal_action_obligation","funding_agency_name","funding_sub_agency_name","modification_number","naics_code","naics_description","period_of_performance_current_end_date","period_of_performance_start_date","primary_place_of_performance_city_name","primary_place_of_performance_county_name","primary_place_of_performance_state_code","product_or_service_code","product_or_service_code_description","recipient_city_name","recipient_county_name","recipient_duns","recipient_name","recipient_parent_duns","recipient_parent_name","recipient_parent_uei","recipient_state_code","recipient_uei","total_dollars_obligated","total_outlayed_amount_for_overall_award","transaction_description"] as const;
export type AnnualContractObservation={agencyCode:string;awardId:string;fiscalYear:number;nativeTransactionKey:string;recipientContext:'same_reported_name'|'historical_or_conflicting_name';source:{archiveSha256:string;csvLine:number;fileUrl:string;member:string};values:Record<typeof annualContractFields[number],string>};
export type RetainedFederalAwardDetail={id:string;sourceUrl:string;observedOn:string;payloadSha256:string;retainedSourceId:string;relationship:'contract-recipient';fields:Record<NativeField,string|number|null>;transactionHistory?:FederalTransactionHistory;annualObservations?:AnnualContractObservation[]};
export type FederalCountyConflict={id:string;sourceUrl:string;observedOn:string;originalSnapshotThrough:string;originalState:string;originalCountyFips:string;reportedState:string;reportedCountyFips:string;performanceState:string|null;performanceCountyFips:string|null;recipientName:string;recipientUei:string|null;description:string|null;obligation:number|null;currentEndDate:string|null;potentialEndDate:string|null;payloadSha256:string;status:'recipient-county-conflict';annualObservations?:AnnualContractObservation[]};
export type FederalAwardDetailEdition={schemaVersion:1;source:'USAspending';retainedContractRows:number;records:RetainedFederalAwardDetail[];heldCountyConflicts?:FederalCountyConflict[]};
export const nativeContractId=(x:unknown):x is string=>typeof x==='string'&&/^CONT_AWD_[A-Za-z0-9_-]{1,230}$/.test(x);
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const day=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
function validateAnnualObservations(input:unknown,awardId:string,annualKeys:Set<string>){
  if(input!==undefined){
   if(!Array.isArray(input))throw Error('Invalid annual contract archive observations');
   for(const a of input){
    if(!object(a)||a.awardId!==awardId||typeof a.agencyCode!=='string'||!/^\d{3}$/.test(a.agencyCode)||typeof a.fiscalYear!=='number'||!Number.isSafeInteger(a.fiscalYear)||typeof a.nativeTransactionKey!=='string'||!a.nativeTransactionKey||annualKeys.has(a.nativeTransactionKey)||!['same_reported_name','historical_or_conflicting_name'].includes(String(a.recipientContext))||!object(a.source)||!object(a.values))throw Error('Invalid annual source identity');
    const p=a.source,v=a.values;
    if(typeof p.archiveSha256!=='string'||!/^[a-f0-9]{64}$/.test(p.archiveSha256)||typeof p.csvLine!=='number'||!Number.isSafeInteger(p.csvLine)||p.csvLine<2||typeof p.fileUrl!=='string'||!/^https:\/\/files\.usaspending\.gov\/award_data_archive\/FY\d{4}_\d{3}_Contracts_Full_\d{8}\.zip$/.test(p.fileUrl)||!p.fileUrl.includes('/FY'+a.fiscalYear+'_'+a.agencyCode+'_')||typeof p.member!=='string'||!/^[-A-Za-z0-9_.]+\.csv$/.test(p.member))throw Error('Invalid original annual source receipt');
    if(Object.keys(v).length!==annualContractFields.length||annualContractFields.some(k=>typeof v[k]!=='string')||v.contract_award_unique_key!==awardId||v.contract_transaction_unique_key!==a.nativeTransactionKey||!day(v.action_date)||typeof v.federal_action_obligation!=='string'||!v.federal_action_obligation.trim()||!Number.isFinite(Number(v.federal_action_obligation)))throw Error('Invalid native annual transaction values');
    annualKeys.add(a.nativeTransactionKey);
   }
  }
}
export function parseFederalAwardDetailEdition(input:unknown):FederalAwardDetailEdition{
 if(!object(input)||input.schemaVersion!==1||input.source!=='USAspending'||typeof input.retainedContractRows!=='number'||!Number.isSafeInteger(input.retainedContractRows)||!Array.isArray(input.records)||input.retainedContractRows<input.records.length)throw Error('Invalid retained federal edition');
 const seen=new Set<string>(),annualKeys=new Set<string>();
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
  validateAnnualObservations(d.annualObservations,d.id,annualKeys);
  seen.add(d.id);
 }
 if(input.heldCountyConflicts!==undefined){
  if(!Array.isArray(input.heldCountyConflicts)||input.records.length+input.heldCountyConflicts.length>input.retainedContractRows)throw Error('Invalid federal conflict population');
  for(const r of input.heldCountyConflicts){
   if(!object(r)||!nativeContractId(r.id)||seen.has(r.id)||r.status!=='recipient-county-conflict'||r.sourceUrl!=='https://api.usaspending.gov/api/v2/awards/'+r.id+'/'||!day(r.observedOn)||!day(r.originalSnapshotThrough)||r.originalState!==r.reportedState||typeof r.reportedState!=='string'||!(/^[A-Z]{2}$/.test(r.reportedState))||typeof r.originalCountyFips!=='string'||!(/^\d{5}$/.test(r.originalCountyFips))||typeof r.reportedCountyFips!=='string'||!(/^\d{5}$/.test(r.reportedCountyFips))||r.originalCountyFips===r.reportedCountyFips||r.originalCountyFips.slice(0,2)!==r.reportedCountyFips.slice(0,2)||typeof r.recipientName!=='string'||!r.recipientName||typeof r.payloadSha256!=='string'||!(/^[a-f0-9]{64}$/.test(r.payloadSha256)))throw Error('Invalid held recipient county evidence');
   for(const k of ['recipientUei','description','currentEndDate','potentialEndDate','performanceState','performanceCountyFips'])if(r[k]!==null&&(typeof r[k]!=='string'||!r[k]))throw Error('Invalid held source value');
   if(r.performanceCountyFips!==null&&(!r.performanceState||!/^\d{5}$/.test(r.performanceCountyFips as string)))throw Error('Invalid held performance county');
   if(r.obligation!==null&&(typeof r.obligation!=='number'||!Number.isFinite(r.obligation)))throw Error('Invalid held obligation');
   validateAnnualObservations(r.annualObservations,r.id,annualKeys);
   seen.add(r.id);
  }
 }
 return input as unknown as FederalAwardDetailEdition;
}
export function federalGeographicDetails(edition:FederalAwardDetailEdition,state:string,county?:string){
 if(state==='all'?county!==undefined:!retainedGeographicScope(state,county))return [];
 return edition.records.flatMap(record=>{
  const f=record.fields;
  const recipient=(state==='all'||f.recipientState===state)&&(!county||f.recipientCountyFips===county);
  const performance=(state==='all'||f.performanceState===state)&&(!county||f.performanceCountyFips===county)&&f.performanceState!==null;
  return recipient||performance?[{record,recipient,performance}]:[];
 });
}
export function federalCountyConflicts(edition:FederalAwardDetailEdition,state:string,county?:string){
 if(state==='all'?county!==undefined:!retainedGeographicScope(state,county))return [];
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
