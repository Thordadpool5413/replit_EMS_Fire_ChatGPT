import { loadReconciliationSourceLedger } from './providerCatalogAssets';
import type { DiscoveryFact } from './discoveryEvidence';

export const stationGapLabels={
 registry:'Check the original USFA registry link',
 operator:'Confirm the operating name',
 locality:'Check county, city and ZIP',
 site:'Resolve the physical site or competing address',
 line:'Verify a direct department phone',
};
export type StationReviewGap=keyof typeof stationGapLabels;
export const stationGapQuestions:Record<StationReviewGap,string>={
 registry:'Which retained department record ties this FDID to an operator on the archive date?',
 operator:'Did the archived name identify the same department, a separate company or a district? Check the operating name on the archive date.',
 locality:'Which county, city and ZIP applied to this operator when the station was listed? Keep the headquarters and service area separate.',
 site:'Check the full site address, unit and other departments at the same address. Who operated this site at the time?',
 line:'Was this a direct station line or a shared dispatch number? Confirm which department held it on the archive date.',
};
const identityReasons:Record<string,string>={
 archive_hq_line:'Historical operator only. The suffix differs. The department ID, jurisdiction name, county, full headquarters address and unique site phone agree. Current station location and ownership remain unconfirmed.',
 archive_operator_line:'Historical operator only. The FDID, name, county, city, ZIP and site phone agree with a unique USFA headquarters line. Current station location and ownership remain unconfirmed.',
 native_fdid_and_name:'Exact fire department ID and reported name',
 native_fdid_and_confirmed_alias:'Exact fire department ID and verified operating name',
 native_fdid_and_station_name_address:'Exact fire department ID, station name and address',
 native_station_address_and_parent:'Matching station address and reported parent name',
 native_station_name_address_parent_retired_key:'Named physical site and current parent. Historical FDID unconfirmed.',
 native_station_label_address_parent_unresolved_fdid:'Physical address, named operator and station label. Historical FDID unresolved.',
 native_shared_address_unique_station_name:'Unique named station with a shared address and one verified parent',
 native_station_operator_form_ordinal_address:'Operator name, station number and NERIS site address',
 native_fdid_name_verified_usfa_hq_address:'Fire department ID, operator name and unique USFA headquarters address',
 fdid_operator_usfa_site:'Same FDID and unique USFA headquarters street, city and ZIP. Fire department wording differs across editions.',
 fdid_operator_usfa_station:'Same FDID, operator and street, city and ZIP in the USFA station catalog',
 operator_neris_site:'Unique NERIS physical address and matching parent operator. No current station number inferred.',
};
export function stationIdentityLabel(basis:string){
 return Object.hasOwn(identityReasons,basis)?identityReasons[basis]:basis;
}

export type ArchivedStation = {
  sourceId: number;
  name: string;
  address: string;
  stationId?: string;
  identityBasis?: string;
  date?: string;
  phone?: string;
  figures: Record<string, number>;
};
export const stationHistorySource =
  'https://services.arcgis.com/XG15cJAlne2vxtgt/ArcGIS/rest/services/Critical_Infrastructure_Map_Service/FeatureServer/12';
export async function loadStationHistory(state: string) {
  const res = await fetch(
    (import.meta.env?.BASE_URL ?? '/') + 'data/providers/stations-' + state + '.json',
    { signal: AbortSignal.timeout(20000) },
  );
  if (!res.ok) throw Error('Archived station contacts unavailable');
  return (await res.json()) as Record<string, ArchivedStation[]>;
}

// Historical source fields are observations about the listed site, not
// current inventory or proof that its claimed FDID belongs to an operator.
export function archivedServiceText(o:StationSourceObservation){
 const fields=[
  ['EMS flag',o.emsFlag],['Level',o.serviceLevel],['EMS license',o.emsLicense],['Specialty',o.specialty]
 ].flatMap(([label,value])=>value?.trim()?[label+' · '+value.trim()]:[]);
 return fields.length?'Historical station listing only. '+fields.join(' · ')+'. Confirm current service level, license and transport role.':'';
}
export type StationSourceObservation={
 emsFlag?:string; serviceLevel?:string; emsLicense?:string; specialty?:string;
 name:string; street:string; city:string; state:string; zip:string; reportedFdid:string;
 contactDateAsReported:number|null;
 measurements:Record<'NUMTRKS'|'NUMABUL'|'TOTAL_VEHI'|'FRST_MBRS'|'EMS_MBRS'|'TOTALPERS',number|null>;
 sourceUrl:string; archiveCollectionDate:string;
};
export const stationSourceMeasurementLabels={
 NUMTRKS:'Trucks',NUMABUL:'Ambulances',TOTAL_VEHI:'Total vehicles',
 FRST_MBRS:'Fire personnel',EMS_MBRS:'EMS personnel',TOTALPERS:'Total personnel',
} as const;
export type StationSourceIdentity={providerKey:string;basis:string;stationId?:string;scope:'historical-site-identity-only'|'historical-site-measures'};
export type StationSourceRecord={stationReviewGap?:StationReviewGap;id:string;status:string;sourceState?:string;sourceCounty?:string;sourceCountyReported?:string;sourceCountyBasis?:string;stationObservation?:StationSourceObservation;stationIdentity?:StationSourceIdentity;routes?:readonly {state:string;route:string}[]};
export function filterStationSourceRecords(rows:readonly StationSourceRecord[],state='all',county?:string){
 return rows.filter(row=>row.stationObservation&&(state==='all'||row.sourceState===state)&&(!county||row.sourceCounty===county));
}
/** The generated ledger's verified canonical route is the only provider attribution.
 * Source geography, a matching name or FDID, and candidate routes are not authority.
 * Include historical identity-only observations without promoting them to operational measures. */
export function filterProviderStationSourceRecords(rows:readonly StationSourceRecord[],state:string,route:string){
 return rows.filter(row=>row.stationObservation&&row.status==='linked'&&row.stationIdentity&&
  row.routes?.length===1&&row.routes[0].state===state&&row.routes[0].route===route);
}
/** Source records are historical context for a verification conversation, not
 * current equipment or staffing, nor additional unique stations. */
export function historicalStationDiscoveryFacts(rows:readonly StationSourceRecord[],state:string,route:string):DiscoveryFact[]{
 return filterProviderStationSourceRecords(rows,state,route).flatMap(row=>{
  const o=row.stationObservation!,identity=row.stationIdentity!;
  if(!o.sourceUrl.startsWith(stationHistorySource+'/'))return [];
  const d=o.contactDateAsReported;
  const date=d!==null&&d>0&&Number.isFinite(new Date(d).getTime())?new Date(d).toISOString().slice(0,10):d===null?'Not reported':String(d)+' (raw source value)';
  const values=Object.entries(stationSourceMeasurementLabels).map(([key,label])=>{
   const n=o.measurements[key as keyof typeof o.measurements];
   return label+' as reported: '+(n===null?'Not reported':n<0?String(n)+' (negative source value; not a count)':String(n));
  });
  return [{topic:'Stations',detail:[
   'Historical HIFLD source observation '+row.id+'; verify current site and apparatus with the customer. Not current fleet, staff or equipment inventory.',
   identity.scope==='historical-site-identity-only'?'Identity only; no publishable positive measures or station phone.':'Historical source measurements only.',
   o.name,[o.street,o.city,o.state,o.zip].filter(Boolean).join(', '),
   'Historical relationship: '+identity.providerKey+' · '+stationIdentityLabel(identity.basis)+' ('+identity.basis+')',
   identity.stationId?'Corroborating NERIS station ID: '+identity.stationId:'',
   'Reported historical FDID: '+(o.reportedFdid||'Not reported')+' (not reassigned)',
   'Source contact date: '+date,'Archive collected: '+o.archiveCollectionDate,
   row.sourceCounty?'Source-address county: '+row.sourceCounty+' (not a service area)':'',
   archivedServiceText(o),
   ...values
  ].filter(Boolean).join(' · '),source:{label:'Original HIFLD historical station observation',date:o.archiveCollectionDate,url:o.sourceUrl}}];
 });
}
export async function loadStationSourceRecords(state='all',signal?:AbortSignal):Promise<StationSourceRecord[]>{
 // Reuse the exact generated per-state ledger instead of downloading the
 // entire national historical-station payload in every state/county view.
 // The shared loader checks dataset and state binding; failures never fall
 // back to an unrelated scope. Source geography is filtered separately.
 const timeout=AbortSignal.timeout(30000);
 const records=await loadReconciliationSourceLedger<StationSourceRecord>('historical-stations',{signal:signal?AbortSignal.any([signal,timeout]):timeout},state==='all'?undefined:state);
 if(records.some(row=>!row?.stationObservation))throw Error('Incomplete historical station observations');
 return records;
}

/** Historical identity-only observations are not compact operational measures. */
export function historicalIdentityOnlyProjection(rows:readonly StationSourceRecord[],state:string){
 const byRoute=new Map<string,HistoricalIdentityOnlyRecord[]>();
 const seen=new Set<string>();
 for(const row of rows){
  if(row.status!=='linked'||row.stationIdentity?.scope!=='historical-site-identity-only'||row.routes?.length!==1)continue;
  const route=row.routes[0];
  if(route.state!==state)continue;
  const o=row.stationObservation,objectId=row.id.split('/')[1];
  if(!o||row.sourceState!==state||o.state!==state||!new RegExp('^'+state+'/\\d+$').test(row.id)||
     o.sourceUrl!==stationHistorySource+'/'+objectId||!row.stationIdentity.providerKey||!row.stationIdentity.basis||
     !route.route||seen.has(row.id))throw Error('Invalid historical identity-only source binding');
  seen.add(row.id);
  const value:HistoricalIdentityOnlyRecord={sourceId:row.id,scope:row.stationIdentity.scope,providerKey:row.stationIdentity.providerKey,
   identityBasis:row.stationIdentity.basis,stationId:row.stationIdentity.stationId,date:o.archiveCollectionDate,sourceUrl:o.sourceUrl,
   name:o.name,street:o.street,city:o.city,state:o.state,zip:o.zip,reportedFdid:o.reportedFdid,
   contactDateAsReported:o.contactDateAsReported,contactDateReported:o.contactDateAsReported!==null,
   measurements:{...o.measurements},missingMeasurements:Object.keys(o.measurements).filter(k=>o.measurements[k as keyof typeof o.measurements]===null).sort(),
   sourceCounty:row.sourceCounty,sourceCountyReported:row.sourceCountyReported,sourceCountyBasis:row.sourceCountyBasis};
  const list=byRoute.get(route.route)??[];list.push(value);byRoute.set(route.route,list);
 }
 return byRoute;
}
export type HistoricalIdentityOnlyRecord={
 sourceId:string;scope:'historical-site-identity-only';providerKey:string;identityBasis:string;stationId?:string;
 date:string;sourceUrl:string;name:string;street:string;city:string;state:string;zip:string;reportedFdid:string;
 contactDateAsReported:number|null;contactDateReported:boolean;measurements:StationSourceObservation['measurements'];missingMeasurements:string[];
 sourceCounty?:string;sourceCountyReported?:string;sourceCountyBasis?:string;
};
