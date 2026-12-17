import React from 'react';
import type {ProviderEvidence,ProviderStation,ProviderEvidenceSource} from '../../data/providerProfileEvidence';
import {assetLifecycleObservations,assetScopeLabels,equipmentQuantityLabel,stationAllocationMatches,replacementEvidence,manufacturerLifecycleContext,replacementEvidenceGaps} from '../../services/equipmentAssetLifecycle';
import {ProviderSourceLink} from './ProviderSourceLink';
import {providerStationDirectories} from '../../services/reconcileProviderEvidence';

export function ProviderAssetAllocations({evidence,station,source}:{evidence?:ProviderEvidence;station?:ProviderStation;source?:ProviderEvidenceSource}){
 // A partial station request cannot establish an asset-to-station relationship.
 if(Boolean(station)!==Boolean(source))return null;
 const directories=providerStationDirectories(evidence);
 const rows=assetLifecycleObservations(evidence).flatMap(o=>o.allocations.filter(a=>station&&source?stationAllocationMatches(a,station,source,directories):true).map((a,i)=>({o,a,i})));
 if(!rows.length)return null;
 return <section className="pr-panel" data-testid={station?'station-asset-allocations':'provider-asset-allocations'}>
   <h3>{station?'Explicit station equipment allocations':'Reported equipment allocations'}</h3>
   <p className="pr-muted">Dated source relationships, not a live asset register. A named apparatus or public site is not a verified station assignment.</p>
   <ul className="pr-source-grid">{rows.map(({o,a,i})=><li key={o.index+':'+i} className="pr-source-tile">
    <strong>{a.label}</strong><p>{[o.row.manufacturer??o.row.brand,o.row.model??o.row.category].filter(Boolean).join(' ')}</p>
    <p>{a.kind} · {assetScopeLabels[o.scope]} · {o.row.source.date}</p>
    <p>{a.quantity!==undefined?'Reported allocation: '+a.quantity:'Individual quantity not reported'}</p>
    {!station&&<p className="pr-muted">{a.kind==='station'?'Station relationship requires exact directory verification':'No verified station assignment'}</p>}
    <ProviderSourceLink source={o.row.source}/>
   </li>)}</ul>
 </section>;
}
export function ProviderAssetLifecycle({evidence}:{evidence?:ProviderEvidence}){
 const rows=assetLifecycleObservations(evidence).filter(o=>o.row.assetContext||replacementEvidence(o.row).dates.length||manufacturerLifecycleContext(o.row));
 if(!rows.length)return null;
 return <section className="pr-panel" data-testid="provider-asset-lifecycle">
   <h2>Asset lifecycle and deployment evidence</h2>
   <p className="pr-muted">Separate approval, purchase, receipt, allocation, service and dated inventory observations. Do not combine quantities or infer current possession, replacement dates or purchasing intent.</p>
   {rows.map(o=><article key={o.index} className="pr-source-tile">
    <h3>{[o.row.manufacturer??o.row.brand,o.row.model??o.row.category].filter(Boolean).join(' ')}</h3>
    <p>{assetScopeLabels[o.scope]} · {o.row.status}</p>
    <p>{equipmentQuantityLabel(o.row)??'Quantity not reported'} · Source: {o.row.source.date}</p>
    {replacementEvidence(o.row).dates.map(d=><p key={d.label}>{d.label}: {d.date}</p>)}
    {replacementEvidence(o.row).signals.map((signal,i)=><p key={i}><strong>{signal.label}</strong> · {signal.date}. {signal.note}</p>)}
    {replacementEvidenceGaps(o.row).acquisitionYears!==undefined&&<p>Completed years since reported acquisition: {replacementEvidenceGaps(o.row).acquisitionYears} (not device age)</p>}
    <details><summary>Evidence gaps to verify</summary><ul>{replacementEvidenceGaps(o.row).gaps.map(gap=><li key={gap}>{gap}</li>)}</ul></details>
    <p className="pr-muted">Current replacement opportunity not verified. Acquisition and service dates do not establish current possession or an active purchase.</p>
    {manufacturerLifecycleContext(o.row)&&<p><strong>Manufacturer lifecycle context:</strong> {manufacturerLifecycleContext(o.row)?.detail} {manufacturerLifecycleContext(o.row)?.limitation} <a className="pr-source-link" href={manufacturerLifecycleContext(o.row)?.sourceUrl} target="_blank" rel="noreferrer">June 2020 manufacturer notice</a></p>}
    {o.row.assetContext?.capitalProject?.intendedApparatus&&<p><strong>Intended apparatus:</strong> {o.row.assetContext.capitalProject.intendedApparatus}. Project intent only; allocation, installation and current possession are not confirmed.</p>}
    {o.row.assetContext?.serviceTerm&&<p>Reported service term: {o.row.assetContext.serviceTerm}</p>}
    {o.events.length>0&&<ol>{o.events.map((event,i)=><li key={i}><strong>{event.date} · {event.kind}</strong><p>{event.note}</p></li>)}</ol>}
    <ProviderSourceLink source={o.row.source}/>
   </article>)}
   <ProviderAssetAllocations evidence={evidence}/>
 </section>;
}
