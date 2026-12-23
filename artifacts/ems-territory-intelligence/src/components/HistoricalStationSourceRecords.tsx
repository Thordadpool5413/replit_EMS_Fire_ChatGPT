import React,{useMemo,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {archivedServiceText,stationGapLabels,stationGapQuestions,stationIdentityLabel,filterProviderStationSourceRecords,filterStationSourceRecords,loadStationSourceRecords,stationHistorySource,stationSourceMeasurementLabels,type StationSourceRecord} from '../services/stationHistory';
import {departmentProfile} from '../services/departmentIdentity';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';

export function HistoricalStationSourceFields({row}:{row:StationSourceRecord}){
 const o=row.stationObservation;
 if(!o)return null;
 const service=archivedServiceText(o);
 const date=o.contactDateAsReported===null?undefined:new Date(o.contactDateAsReported);
 const validDate=date&&o.contactDateAsReported!==null&&o.contactDateAsReported>0&&Number.isFinite(date.getTime());
 const url=o.sourceUrl.startsWith(stationHistorySource+'/')?o.sourceUrl:undefined;
 return <article className="pr-source-tile min-w-0 break-words" data-source-grain="historical-station" data-historical-source-id={row.id}>
  <h4>{o.name||'Unnamed archived site'}</h4>
  <p>{[o.street,o.city,o.state,o.zip].filter(Boolean).join(', ')}</p>
  <p>Reported FDID: {o.reportedFdid?.trim()||'Not reported'} · {row.status.replaceAll('_',' ')}</p>
  {row.stationReviewGap&&<p data-testid="station-review-gap"><strong>{stationGapLabels[row.stationReviewGap]}</strong> · {stationGapQuestions[row.stationReviewGap]}</p>}
  {row.stationIdentity&&<p data-testid="historical-site-identity">{['archive_operator_line','archive_hq_line'].includes(row.stationIdentity.basis)?'Historical operator':'Verified historical site association'}: {row.stationIdentity.providerKey}{row.stationIdentity.stationId?' · NERIS site '+row.stationIdentity.stationId:''}. {row.stationIdentity.scope==='historical-site-identity-only'?'Identity only; no publishable positive measures or station phone.':'Historical source measurements only.'} The original reported FDID is not reassigned.</p>}
  {row.stationIdentity&&<p>{stationIdentityLabel(row.stationIdentity.basis)} <span className="pr-muted" data-testid="historical-site-identity-basis">{row.stationIdentity.basis}</span></p>}
  {row.sourceCountyReported&&<p>Original HIFLD county FIPS as reported: {row.sourceCountyReported}. {row.sourceCounty&&row.sourceCounty!==row.sourceCountyReported?'Retained county sources differ; verify original geography.':''}</p>}
  {row.sourceCounty&&<p>Approximate source-address county: {row.sourceCounty} · {row.sourceCountyBasis}. Not a verified current site or service territory.</p>}
  {service&&<p className="my-2 rounded-md border border-current/20 p-3 text-sm leading-relaxed" data-testid="archived-service">{service}</p>}
  <dl className="pr-metrics">{Object.entries(stationSourceMeasurementLabels).map(([key,label])=>{
   const n=o.measurements[key as keyof typeof o.measurements];
   return <div key={key}><dt>{label} as reported</dt><dd data-source-field={key}>{n===null?'Not reported':n<0?String(n)+' (negative source value; not a count)':String(n)}</dd></div>;
  })}</dl>
  <p>Source contact date: {validDate&&date?date.toISOString().slice(0,10):o.contactDateAsReported===null?'Not reported':String(o.contactDateAsReported)+' (raw source value)'}</p>
  <small>Archive collected {o.archiveCollectionDate} · {url&&<a href={url} target="_blank" rel="noreferrer">Original HIFLD record</a>}</small>
  <p className="pr-muted">Historical source observations, not current fleet or staff totals. Do not attribute to a provider without a verified relationship.</p>
 </article>;
}
export function HistoricalStationSourceRecords({state='all',county,record}:{state?:string;county?:string;record?:ProviderProfileRef}){
 const canonical=record?departmentProfile(record):undefined;
 const region=canonical?.state??state;
 const route=canonical?canonical.source+'/'+canonical.id:undefined;
 const [open,setOpen]=useState(false);
 const [search,setSearch]=useState('');
 const [limit,setLimit]=useState(25);
 const query=useQuery({queryKey:['historical-station-source-records',region],queryFn:({signal})=>loadStationSourceRecords(region,signal),enabled:open,staleTime:Infinity});
 const scoped=useMemo(()=>route?filterProviderStationSourceRecords(query.data??[],region,route):filterStationSourceRecords(query.data??[],region,county),[query.data,region,route,county]);
 const matches=useMemo(()=>scoped.filter(r=>{
  const o=r.stationObservation!;
  return !search||[r.id,o.name,o.street,o.city,o.zip,o.reportedFdid,r.stationIdentity?.providerKey,r.stationIdentity?.basis,r.stationIdentity?.stationId].join(' ').toLowerCase().includes(search.trim().toLowerCase());
 }),[scoped,search]);
 return <details className="pr-panel min-w-0" data-testid={route?'provider-historical-station-observations':undefined} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>{route?'Original historical station observations':'Historical station operations and apparatus observations'}</summary>
  <p className="pr-muted">{route?'Original HIFLD source rows with an exact verified relationship to this provider, including historical identity-only records omitted from the compact directory. These are the underlying observations, not additional stations, current fleet or staff totals.':'Independent source observations at their reported geographic scope, including sites whose operator relationship is unresolved. County associations use retained locality evidence or corroborated historical HIFLD county and point evidence, not a verified current station location. Counts are source rows, not unique operating stations.'}</p>
  {open&&(query.isError?<p role="alert">Historical station observations unavailable. <button type="button" onClick={()=>void query.refetch()}>Retry</button></p>:query.isPending?<p role="status">Loading retained observations…</p>:<>
   <p>{scoped.length.toLocaleString('en-US')} source rows · {scoped.filter(r=>r.status==='identity_conflict'||r.status==='identity_unresolved'||r.status==='ambiguous').length.toLocaleString('en-US')} unresolved operator relationships</p>
   <label>Find an archived site <input aria-label="Find an archived site" value={search} onChange={e=>{setSearch(e.target.value);setLimit(25);}}/></label>
   <div className="pr-source-grid">{matches.slice(0,limit).map(row=><HistoricalStationSourceFields key={row.id} row={row}/>)}</div>
   {!matches.length&&<p>{route?'No retained observations match this verified provider relationship and search. This does not establish that the provider has no stations.':'No retained observations match this source geography and search.'}</p>}
   {matches.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+25)}>Show more records</button>}
  </>)}
 </details>;
}
