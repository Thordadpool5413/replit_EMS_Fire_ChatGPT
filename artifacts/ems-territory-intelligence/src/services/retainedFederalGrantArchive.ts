/** One annual archive transaction is not a complete award history, purchase or payment record. */
export const archiveFields=["action_date","assistance_award_unique_key","assistance_transaction_unique_key","award_id_fain","awarding_agency_name","awarding_sub_agency_name","cfda_number","cfda_title","federal_action_obligation","funding_agency_name","funding_sub_agency_name","modification_number","period_of_performance_current_end_date","period_of_performance_start_date","primary_place_of_performance_city_name","primary_place_of_performance_county_name","recipient_city_name","recipient_county_name","recipient_duns","recipient_name","recipient_parent_duns","recipient_parent_name","recipient_parent_uei","recipient_state_code","recipient_uei","total_non_federal_funding_amount","total_outlayed_amount_for_overall_award","transaction_description"] as const;
export type ArchiveField=typeof archiveFields[number];
export type FederalGrantArchiveRow={awardId:string;grain:'transaction';nativeObservationKey:string;sourceId:string;source:{archiveSha256:string;csvLine:number;fileUrl:string;member:string};values:Record<ArchiveField,string>};
export type FederalGrantArchiveGroup={femaSourceUrl:string;awardNumber:string;recipient:string;state:string;recipientCountyFips:string[];rows:FederalGrantArchiveRow[]};
export type FederalGrantArchiveEdition={schemaVersion:1;source:'USAspending official CSV';records:FederalGrantArchiveGroup[]};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const archiveLegalName=(v:string)=>v.trim().replace(/\s+/g,' ').toUpperCase();
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0;
export function parseFederalGrantArchive(input:unknown):FederalGrantArchiveEdition{
 if(!obj(input)||input.schemaVersion!==1||input.source!=='USAspending official CSV'||!Array.isArray(input.records)||input.records.length>100000)throw Error('Invalid retained assistance archive');
 const seen=new Set<string>(),native=new Set<string>(),lines=new Set<string>();
 for(const g of input.records){
  if(!obj(g)||typeof g.femaSourceUrl!=='string'||!/^https:\/\/www\.fema\.gov\/api\/open\/v1\/NonDisasterAssistanceFirefighterGrants\/[a-zA-Z0-9-]+$/.test(g.femaSourceUrl)||seen.has(g.femaSourceUrl)||!text(g.awardNumber)||!text(g.recipient)||typeof g.state!=='string'||!/^[A-Z]{2}$/.test(g.state)||!Array.isArray(g.recipientCountyFips)||g.recipientCountyFips.some(c=>typeof c!=='string'||!/^\d{5}$/.test(c))||new Set(g.recipientCountyFips).size!==g.recipientCountyFips.length||!Array.isArray(g.rows)||g.rows.length<1||g.rows.length>1000)throw Error('Invalid retained FEMA archive group');
  for(const r of g.rows){
   if(!obj(r)||r.grain!=='transaction'||!text(r.awardId)||!r.awardId.startsWith('ASST_NON_')||!text(r.nativeObservationKey)||native.has(r.nativeObservationKey)||typeof r.sourceId!=='string'||!g.femaSourceUrl.endsWith('/'+r.sourceId.split('/').at(-1))||r.sourceId.split('/')[0]!==g.state||!obj(r.source)||!obj(r.values))throw Error('Invalid original archive transaction');
   const v=r.values,p=r.source;
   if(Object.keys(v).length!==archiveFields.length||archiveFields.some(k=>typeof v[k]!=='string')||v.assistance_award_unique_key!==r.awardId||v.assistance_transaction_unique_key!==r.nativeObservationKey||v.award_id_fain!==g.awardNumber||v.recipient_state_code!==g.state||archiveLegalName(v.recipient_name as string)!==archiveLegalName(g.recipient)||v.cfda_number!=='97.044'||v.awarding_sub_agency_name!=='Federal Emergency Management Agency'||typeof v.recipient_uei!=='string'||!/^[A-Z0-9]{12}$/.test(v.recipient_uei))throw Error('Original grant context differs');
   if(typeof p.archiveSha256!=='string'||!/^[a-f0-9]{64}$/.test(p.archiveSha256)||typeof p.fileUrl!=='string'||!/^https:\/\/files\.usaspending\.gov\/award_data_archive\/[A-Za-z0-9_.-]+\.zip$/.test(p.fileUrl)||typeof p.member!=='string'||!/^[-A-Za-z0-9_.]+\.csv$/.test(p.member)||typeof p.csvLine!=='number'||!Number.isSafeInteger(p.csvLine)||p.csvLine<2)throw Error('Invalid archive source receipt');
   const line=p.archiveSha256+'/'+p.member+'/'+p.csvLine;if(lines.has(line))throw Error('Duplicate original CSV row');lines.add(line);native.add(r.nativeObservationKey);
  }
  seen.add(g.femaSourceUrl);
 }
 return input as unknown as FederalGrantArchiveEdition;
}
export function selectFederalGrantArchive(edition:FederalGrantArchiveEdition,state:string,county?:string){
 return edition.records.filter(g=>(state==='all'||g.state===state)&&(!county||g.recipientCountyFips.includes(county)));
}
export async function loadFederalGrantArchive(signal?:AbortSignal){
 const r=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/federal-afg-archive.json',{signal});
 if(!r.ok)throw Error('Retained FEMA archive unavailable');
 return parseFederalGrantArchive(await r.json());
}
