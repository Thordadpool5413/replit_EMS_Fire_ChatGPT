import {retainedGeographicScope} from './retainedGeographicScope';
// Exact USAspending assistance CSV observations are not REST award details.
export type FederalGrantArchiveRow={sourceId:string;femaSourceUrl:string;awardId:string;nativeObservationKey:string;sourceRow:number;recipientState:string;recipientCountyFips:string|null;performanceState:string|null;performanceCountyFips:string|null;values:Record<string,string>};
export type FederalGrantArchiveSourceEdition={schemaVersion:1;source:'USAspending official CSV';archive:{url:string;sha256:string;member:string;fiscalYear:number;publishedOn:string;workflowRun:number;artifactId:number;sourceRows:number};records:FederalGrantArchiveRow[]};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function parseFederalGrantArchiveSource(input:unknown):FederalGrantArchiveSourceEdition{
 if(!object(input)||input.schemaVersion!==1||input.source!=='USAspending official CSV'||!object(input.archive)||!Array.isArray(input.records)||input.records.length>20000)throw Error('Invalid retained federal archive');
 const a=input.archive;
 if(typeof a.url!=='string'||!/^https:\/\/files\.usaspending\.gov\/award_data_archive\/FY[0-9]{4}_070_Assistance_Full_[0-9]{8}\.zip$/.test(a.url)||typeof a.sha256!=='string'||!/^[a-f0-9]{64}$/.test(a.sha256)||typeof a.member!=='string'||!/^[A-Za-z0-9_.-]+\.csv$/.test(a.member)||typeof a.sourceRows!=='number'||!Number.isInteger(a.sourceRows)||a.sourceRows<input.records.length||typeof a.fiscalYear!=='number'||!Number.isInteger(a.fiscalYear)||typeof a.publishedOn!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(a.publishedOn)||typeof a.workflowRun!=='number'||typeof a.artifactId!=='number')throw Error('Invalid original archive receipt');
 const seen=new Set<string>(),lines=new Set<number>();
 for(const r of input.records){
  if(!object(r)||typeof r.sourceId!=='string'||typeof r.femaSourceUrl!=='string'||r.femaSourceUrl!=='https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/'+r.sourceId.split('/').at(-1)||typeof r.awardId!=='string'||!/^ASST_NON_[A-Za-z0-9_-]+$/.test(r.awardId)||typeof r.nativeObservationKey!=='string'||!r.nativeObservationKey||seen.has(r.nativeObservationKey)||typeof r.sourceRow!=='number'||!Number.isInteger(r.sourceRow)||r.sourceRow<2||r.sourceRow>a.sourceRows+1||lines.has(r.sourceRow)||!object(r.values))throw Error('Invalid original transaction reference');
  const v=r.values;
  if(Object.keys(v).length!==archiveFields.length||archiveFields.some(k=>typeof v[k]!=='string'))throw Error('Incomplete original archive field coverage');
  if(Object.values(v).some(x=>typeof x!=='string')||v.assistance_award_unique_key!==r.awardId||v.assistance_transaction_unique_key!==r.nativeObservationKey||v.cfda_number!=='97.044'||v.awarding_agency_code!=='070'||v.awarding_sub_agency_name!=='Federal Emergency Management Agency'||v.action_date_fiscal_year!==String(a.fiscalYear)||v.recipient_state_code!==r.recipientState||v.recipient_country_code!=='USA'||typeof v.recipient_uei!=='string'||!/^[A-Z0-9]{12}$/.test(v.recipient_uei)||typeof v.award_id_fain!=='string'||!v.award_id_fain||typeof v.federal_action_obligation!=='string'||!v.federal_action_obligation.trim()||!Number.isFinite(Number(v.federal_action_obligation)))throw Error('Invalid exact archive transaction values');
  if(typeof r.recipientState!=='string'||!/^[A-Z]{2}$/.test(r.recipientState)||r.performanceState!==null&&(typeof r.performanceState!=='string'||!/^[A-Z]{2}$/.test(r.performanceState)))throw Error('Invalid archive state scope');
  for(const key of ['recipientCountyFips','performanceCountyFips'] as const)if(r[key]!==null&&(typeof r[key]!=='string'||!/^\d{5}$/.test(r[key] as string)))throw Error('Invalid archive county scope');
  if(r.recipientCountyFips!==null&&r.recipientCountyFips!==v.prime_award_transaction_recipient_county_fips_code||r.performanceCountyFips!==null&&r.performanceCountyFips!==v.prime_award_transaction_place_of_performance_county_fips_code)throw Error('Altered source geography');
  seen.add(r.nativeObservationKey);lines.add(r.sourceRow);
 }
 return input as unknown as FederalGrantArchiveSourceEdition;
}

export const archiveFields=["action_date","assistance_award_unique_key","assistance_transaction_unique_key","award_id_fain","awarding_agency_name","awarding_sub_agency_name","cfda_number","cfda_title","federal_action_obligation","funding_agency_name","funding_sub_agency_name","modification_number","period_of_performance_current_end_date","period_of_performance_start_date","primary_place_of_performance_city_name","primary_place_of_performance_county_name","recipient_city_name","recipient_county_name","recipient_duns","recipient_name","recipient_parent_duns","recipient_parent_name","recipient_parent_uei","recipient_state_code","recipient_uei","total_non_federal_funding_amount","total_outlayed_amount_for_overall_award","transaction_description","recipient_country_code","prime_award_transaction_recipient_county_fips_code","prime_award_transaction_recipient_state_fips_code","primary_place_of_performance_country_code","prime_award_transaction_place_of_performance_county_fips_code","prime_award_transaction_place_of_performance_state_fips_code","action_date_fiscal_year","total_obligated_amount","action_type_code","action_type_description","correction_delete_indicator_code","correction_delete_indicator_description","last_modified_date","awarding_agency_code","awarding_sub_agency_code","non_federal_funding_amount","prime_award_base_transaction_description"] as const;
export type FederalGrantArchiveGroup={femaSourceUrl:string;awardNumber:string;recipient:string;state:string;recipientCountyFips:string[];archive:FederalGrantArchiveSourceEdition['archive'];rows:FederalGrantArchiveRow[]};
export type FederalGrantArchiveEdition={schemaVersion:1;source:'USAspending official CSV';records:FederalGrantArchiveGroup[]};
export const archiveLegalName=(v:string)=>v.trim().replace(/\s+/g,' ').toUpperCase();
export function groupFederalGrantArchive(source:FederalGrantArchiveSourceEdition,originals:ReadonlyMap<string,{awardNumber:string;vendorName:string;vendorState:string}>):FederalGrantArchiveEdition{
 const bySource=new Map<string,FederalGrantArchiveGroup>();
 for(const row of source.records){
  const o=originals.get(row.femaSourceUrl);
  if(!o||o.awardNumber!==row.values.award_id_fain||archiveLegalName(o.vendorName)!==archiveLegalName(row.values.recipient_name)||o.vendorState!==row.recipientState)throw Error('Archive source relationship differs');
  const g:FederalGrantArchiveGroup=bySource.get(row.femaSourceUrl)??{femaSourceUrl:row.femaSourceUrl,awardNumber:o.awardNumber,recipient:o.vendorName,state:o.vendorState,recipientCountyFips:[],archive:source.archive,rows:[]};
  if(row.recipientCountyFips&&!g.recipientCountyFips.includes(row.recipientCountyFips))g.recipientCountyFips.push(row.recipientCountyFips);
  g.rows.push(row);bySource.set(row.femaSourceUrl,g);
 }
 return {schemaVersion:1,source:'USAspending official CSV',records:[...bySource.values()].map(g=>({...g,recipientCountyFips:g.recipientCountyFips.sort()})).sort((a,b)=>a.femaSourceUrl.localeCompare(b.femaSourceUrl))};
}
export function parseFederalGrantArchive(input:unknown):FederalGrantArchiveEdition{
 if(!object(input)||input.schemaVersion!==1||input.source!=='USAspending official CSV'||!Array.isArray(input.records)||input.records.length>20000)throw Error('Invalid grouped archive');
 if(!input.records.length)return input as unknown as FederalGrantArchiveEdition;
 const groups=input.records,first=groups[0];
 if(!object(first)||!object(first.archive))throw Error('Invalid grouped archive receipt');
 const originals=new Map<string,{awardNumber:string;vendorName:string;vendorState:string}>(),rows:unknown[]=[];
 for(const g of groups){
  if(!object(g)||typeof g.femaSourceUrl!=='string'||typeof g.awardNumber!=='string'||typeof g.recipient!=='string'||typeof g.state!=='string'||originals.has(g.femaSourceUrl)||!Array.isArray(g.rows)||!g.rows.length||!Array.isArray(g.recipientCountyFips)||JSON.stringify(g.archive)!==JSON.stringify(first.archive))throw Error('Invalid grouped source');
  if(g.rows.some(r=>!object(r)||r.femaSourceUrl!==g.femaSourceUrl))throw Error('Cross-source archive row');
  originals.set(g.femaSourceUrl,{awardNumber:g.awardNumber,vendorName:g.recipient,vendorState:g.state});rows.push(...g.rows);
 }
 const source=parseFederalGrantArchiveSource({schemaVersion:1,source:'USAspending official CSV',archive:first.archive,records:rows});
 const rebuilt=groupFederalGrantArchive(source,originals);
 if(JSON.stringify(rebuilt)!==JSON.stringify(input))throw Error('Grouped archive projection differs');
 return rebuilt;
}
export function selectFederalGrantArchive(edition:FederalGrantArchiveEdition,state:string,county?:string){
 if(state==='all'?county!==undefined:!retainedGeographicScope(state,county))return [];
 return edition.records.flatMap(g=>{
  const rows=g.rows.filter(r=>((state==='all'||r.recipientState===state)&&(!county||r.recipientCountyFips===county))||(r.performanceState!==null&&(state==='all'||r.performanceState===state)&&(!county||r.performanceCountyFips===county)));
  return rows.length?[rows.length===g.rows.length?g:{...g,rows}]:[];
 });
}
export async function loadFederalGrantArchive(signal?:AbortSignal){
 const r=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/federal-afg-archive.json',{signal});
 if(!r.ok)throw Error('Retained FEMA archive unavailable');
 return parseFederalGrantArchive(await r.json());
}
