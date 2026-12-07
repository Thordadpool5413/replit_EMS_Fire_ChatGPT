// Federal grant details supplement the exact original FEMA row, not an inferred purchase.
export type FederalGrantDetail={id:string;femaSourceUrl:string;sourceUrl:string;observedOn:string;payloadSha256:string;awardNumber:string;recipient:string;recipientUei:string|null;recipientDuns:string|null;parentRecipient:string|null;parentUei:string|null;state:string;recipientCountyFips:string|null;performanceState:string|null;performanceCountyFips:string|null;description:string|null;startDate:string|null;endDate:string|null;lastModifiedDate:string|null;obligation:number|null;outlay:number|null;accountObligation:number|null;accountOutlay:number|null;nonFederalFunding:number|null;totalFunding:number|null;assistanceListing:'97.044'};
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
  seen.add(v.femaSourceUrl);ids.add(v.id);
 }
 return input as unknown as FederalGrantEdition;
}
export function selectFederalGrantGeography(edition:FederalGrantEdition,state:string,county?:string){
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
