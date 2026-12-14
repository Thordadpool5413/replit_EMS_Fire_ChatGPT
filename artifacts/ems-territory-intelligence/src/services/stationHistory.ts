import { loadReconciliationSourceLedger } from './providerCatalogAssets';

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
export type StationSourceObservation={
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
export type StationSourceRecord={id:string;status:string;sourceState?:string;sourceCounty?:string;sourceCountyReported?:string;sourceCountyBasis?:string;stationObservation?:StationSourceObservation;stationIdentity?:StationSourceIdentity;routes?:readonly {state:string;route:string}[]};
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
