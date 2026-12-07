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
export type StationSourceRecord={id:string;status:string;sourceState?:string;sourceCounty?:string;sourceCountyBasis?:string;stationObservation?:StationSourceObservation;stationIdentity?:StationSourceIdentity};
export function filterStationSourceRecords(rows:readonly StationSourceRecord[],state='all',county?:string){
 return rows.filter(row=>row.stationObservation&&(state==='all'||row.sourceState===state)&&(!county||row.sourceCounty===county));
}
export async function loadStationSourceRecords():Promise<StationSourceRecord[]>{
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/reconciliation-source-historical-stations.json',{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Retained historical station observations unavailable');
 const data=await response.json();
 if(data.schemaVersion!==1||data.dataset!=='historical-stations'||!Array.isArray(data.records)||data.records.some((r:StationSourceRecord)=>!r.stationObservation))throw Error('Incomplete historical station observations');
 return data.records;
}
