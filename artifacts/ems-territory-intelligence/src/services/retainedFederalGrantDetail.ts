import {retainedGeographicScope} from './retainedGeographicScope';
// Federal grant details supplement the exact original FEMA row, not an inferred purchase.
export type ReviewedFederalGrantPurchase={awardNumber:string;recipient:string;recipientUei:string;purpose:string;scope:'nonmedical-communications';status:'payment-reported';supplier:string;product:string;requestedQuantity:number;recommendedAgreementCeiling:number;reportedPaymentApproximate:number;reportedReimbursementApproximate:number;paymentDate:string;reimbursementDate:string;authority:string;checkedOn:string;opportunityDisposition:'exclude-grant-from-medical-pipeline';limitation:string;evidence:{kind:'grant-purpose'|'solicitation-award'|'award-status'|'payment';date:string;sourceUrl:string;detail:string}[]};
export type FederalGrantDetail={id:string;femaSourceUrl:string;sourceUrl:string;observedOn:string;payloadSha256:string;awardNumber:string;recipient:string;recipientUei:string|null;recipientDuns:string|null;parentRecipient:string|null;parentUei:string|null;state:string;recipientCountyFips:string|null;performanceState:string|null;performanceCountyFips:string|null;description:string|null;startDate:string|null;endDate:string|null;lastModifiedDate:string|null;obligation:number|null;outlay:number|null;accountObligation:number|null;accountOutlay:number|null;nonFederalFunding:number|null;totalFunding:number|null;assistanceListing:'97.044';reviewedPurchase?:ReviewedFederalGrantPurchase};
export type FederalGrantEdition={schemaVersion:1;source:'USAspending';records:FederalGrantDetail[]};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const dates=['observedOn','startDate','endDate','lastModifiedDate'] as const;
const amounts=['obligation','outlay','accountObligation','accountOutlay','nonFederalFunding','totalFunding'] as const;
export function parseFederalGrantEdition(input:unknown):FederalGrantEdition{
 if(!obj(input)||input.schemaVersion!==1||input.source!=='USAspending'||!Array.isArray(input.records))throw Error('Invalid federal grant detail edition');
 const seen=new Set<string>(),ids=new Set<string>();
 for(const v of input.records){
  if(!obj(v)||typeof v.id!=='string'||!/^ASST_NON_[A-Za-z0-9_-]+$/.test(v.id)||ids.has(v.id)||typeof v.femaSourceUrl!=='string'||!/^https:\/\/www\.fema\.gov\/api\/open\/v1\/NonDisasterAssistanceFirefighterGrants\/[A-Za-z0-9_-]+$/.test(v.femaSourceUrl)||seen.has(v.femaSourceUrl)||v.sourceUrl!=='https://api.usaspending.gov/api/v2/awards/'+v.id+'/'||typeof v.payloadSha256!=='string'||!/^[a-f0-9]{64}$/.test(v.payloadSha256)||typeof v.awardNumber!=='string'||!v.awardNumber||typeof v.recipient!=='string'||!v.recipient||typeof v.state!=='string'||!(/^[A-Z]{2}$/.test(v.state))||v.assistanceListing!=='97.044')throw Error('Invalid exact retained grant');
  for(const key of dates){const n=v[key];if(n===null&&key!=='observedOn')continue;if(typeof n!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(n)||!Number.isFinite(Date.parse(n))||new Date(n).toISOString().slice(0,10)!==n)throw Error('Invalid federal grant date');}
  for(const key of amounts){const n=v[key];if(n!==null&&(typeof n!=='number'||!Number.isFinite(n)))throw Error('Invalid federal grant amount');}
  for(const key of ['recipientCountyFips','performanceCountyFips'])if(v[key]!==null&&(typeof v[key]!=='string'||!(/^\d{5}$/.test(v[key] as string))))throw Error('Invalid federal grant county');
  for(const key of ['recipientUei','recipientDuns','parentRecipient','parentUei','performanceState','description'])if(v[key]!==null&&(typeof v[key]!=='string'||!v[key]))throw Error('Invalid federal grant source text');
  if(v.reviewedPurchase!==undefined){
   const p=v.reviewedPurchase;
   if(!obj(p)||p.awardNumber!==v.awardNumber||p.recipient!==v.recipient||p.recipientUei!==v.recipientUei||p.scope!=='nonmedical-communications'||p.status!=='payment-reported'||p.opportunityDisposition!=='exclude-grant-from-medical-pipeline'||!Array.isArray(p.evidence)||p.evidence.length<3)throw Error('Invalid reviewed purchasing relationship');
   for(const k of ['purpose','supplier','product','authority','limitation'])if(typeof p[k]!=='string'||!p[k])throw Error('Invalid reviewed purchasing text');
   for(const k of ['requestedQuantity','recommendedAgreementCeiling','reportedPaymentApproximate','reportedReimbursementApproximate']){const n=p[k];if(typeof n!=='number'||!Number.isFinite(n)||n<=0)throw Error('Invalid reviewed purchasing amount');}
   if(!Number.isInteger(p.requestedQuantity))throw Error('Invalid requested quantity');
   for(const k of ['paymentDate','reimbursementDate','checkedOn'])if(typeof p[k]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p[k] as string)||!Number.isFinite(Date.parse(p[k] as string)))throw Error('Invalid purchasing date');
   const kinds=new Set<string>();
   for(const e of p.evidence){if(!obj(e)||typeof e.kind!=='string'||!['grant-purpose','solicitation-award','award-status','payment'].includes(e.kind)||typeof e.sourceUrl!=='string'||!e.sourceUrl.startsWith('https://www.mofd.org/')||typeof e.date!=='string'||typeof e.detail!=='string'||!e.detail)throw Error('Invalid purchase source');kinds.add(e.kind);}
   if(!['grant-purpose','solicitation-award','award-status','payment'].every(k=>kinds.has(k)))throw Error('Missing independent purchasing source');
  }
  seen.add(v.femaSourceUrl);ids.add(v.id);
 }
 return input as unknown as FederalGrantEdition;
}
export function selectFederalGrantGeography(edition:FederalGrantEdition,state:string,county?:string){
 if(state==='all'?county!==undefined:!retainedGeographicScope(state,county))return [];
 return edition.records.flatMap(record=>{
  const recipient=(state==='all'||record.state===state)&&(!county||record.recipientCountyFips===county);
  const performance=record.performanceState!==null&&(state==='all'||record.performanceState===state)&&(!county||record.performanceCountyFips===county);
  return recipient||performance?[{record,recipient,performance}]:[];
 });
}
export async function loadFederalGrantDetails(signal?:AbortSignal){
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/federal-afg-award-details.json',{signal});
 if(!response.ok)throw Error('Retained federal grant detail unavailable');
 return parseFederalGrantEdition(await response.json());
}
