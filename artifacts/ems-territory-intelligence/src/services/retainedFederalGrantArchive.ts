// Exact USAspending assistance CSV observations are not REST award details.
export type FederalGrantArchiveRow={sourceId:string;femaSourceUrl:string;awardId:string;nativeObservationKey:string;sourceRow:number;recipientState:string;recipientCountyFips:string|null;performanceState:string|null;performanceCountyFips:string|null;values:Record<string,string>};
export type FederalGrantArchiveEdition={schemaVersion:1;source:'USAspending official CSV';archive:{url:string;sha256:string;member:string;fiscalYear:number;publishedOn:string;workflowRun:number;artifactId:number;sourceRows:number};records:FederalGrantArchiveRow[]};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function parseFederalGrantArchive(input:unknown):FederalGrantArchiveEdition{
 if(!object(input)||input.schemaVersion!==1||input.source!=='USAspending official CSV'||!object(input.archive)||!Array.isArray(input.records)||input.records.length>20000)throw Error('Invalid retained federal archive');
 const a=input.archive;
 if(typeof a.url!=='string'||!/^https:\/\/files\.usaspending\.gov\/award_data_archive\/FY[0-9]{4}_070_Assistance_Full_[0-9]{8}\.zip$/.test(a.url)||typeof a.sha256!=='string'||!/^[a-f0-9]{64}$/.test(a.sha256)||typeof a.member!=='string'||!/^[A-Za-z0-9_.-]+\.csv$/.test(a.member)||typeof a.sourceRows!=='number'||!Number.isInteger(a.sourceRows)||a.sourceRows<input.records.length||typeof a.fiscalYear!=='number'||!Number.isInteger(a.fiscalYear)||typeof a.publishedOn!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(a.publishedOn)||typeof a.workflowRun!=='number'||typeof a.artifactId!=='number')throw Error('Invalid original archive receipt');
 const seen=new Set<string>(),lines=new Set<number>();
 for(const r of input.records){
  if(!object(r)||typeof r.sourceId!=='string'||typeof r.femaSourceUrl!=='string'||r.femaSourceUrl!=='https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/'+r.sourceId.split('/').at(-1)||typeof r.awardId!=='string'||!/^ASST_NON_[A-Za-z0-9_-]+$/.test(r.awardId)||typeof r.nativeObservationKey!=='string'||!r.nativeObservationKey||seen.has(r.nativeObservationKey)||typeof r.sourceRow!=='number'||!Number.isInteger(r.sourceRow)||r.sourceRow<2||r.sourceRow>a.sourceRows+1||lines.has(r.sourceRow)||!object(r.values))throw Error('Invalid original transaction reference');
  const v=r.values;
  if(Object.values(v).some(x=>typeof x!=='string')||v.assistance_award_unique_key!==r.awardId||v.assistance_transaction_unique_key!==r.nativeObservationKey||v.cfda_number!=='97.044'||v.awarding_agency_code!=='070'||v.awarding_sub_agency_name!=='Federal Emergency Management Agency'||v.action_date_fiscal_year!==String(a.fiscalYear)||v.recipient_state_code!==r.recipientState||v.recipient_country_code!=='USA'||typeof v.recipient_uei!=='string'||!/^[A-Z0-9]{12}$/.test(v.recipient_uei)||typeof v.award_id_fain!=='string'||!v.award_id_fain||typeof v.federal_action_obligation!=='string'||!v.federal_action_obligation.trim()||!Number.isFinite(Number(v.federal_action_obligation)))throw Error('Invalid exact archive transaction values');
  if(typeof r.recipientState!=='string'||!/^[A-Z]{2}$/.test(r.recipientState)||r.performanceState!==null&&(typeof r.performanceState!=='string'||!/^[A-Z]{2}$/.test(r.performanceState)))throw Error('Invalid archive state scope');
  for(const key of ['recipientCountyFips','performanceCountyFips'] as const)if(r[key]!==null&&(typeof r[key]!=='string'||!/^\d{5}$/.test(r[key] as string)))throw Error('Invalid archive county scope');
  if(r.recipientCountyFips!==null&&r.recipientCountyFips!==v.prime_award_transaction_recipient_county_fips_code||r.performanceCountyFips!==null&&r.performanceCountyFips!==v.prime_award_transaction_place_of_performance_county_fips_code)throw Error('Altered source geography');
  seen.add(r.nativeObservationKey);lines.add(r.sourceRow);
 }
 return input as unknown as FederalGrantArchiveEdition;
}
export function archiveByFemaSource(edition:FederalGrantArchiveEdition,url:string,awardNumber?:string){
 return edition.records.filter(r=>r.femaSourceUrl===url&&(!awardNumber||r.values.award_id_fain===awardNumber));
}
export function archiveGeography(edition:FederalGrantArchiveEdition,state:string,county?:string){
 return edition.records.flatMap(record=>{
  const recipient=(state==='all'||record.recipientState===state)&&(!county||record.recipientCountyFips===county);
  const performance=record.performanceState!==null&&(state==='all'||record.performanceState===state)&&(!county||record.performanceCountyFips===county);
  return recipient||performance?[{record,recipient,performance}]:[];
 });
}
export async function loadFederalGrantArchive(signal?:AbortSignal){
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/federal-afg-archive.json',{signal});
 if(!response.ok)throw Error('Retained federal archive unavailable');
 return parseFederalGrantArchive(await response.json());
}
