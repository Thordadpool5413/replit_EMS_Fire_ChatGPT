import React from 'react';
import type {MunicipalPurchasingObservation} from '../../services/retainedMunicipalPurchasing';
import {ProviderSourceLink} from './ProviderSourceLink';

export function RetainedMunicipalPurchasingEvidence({rows}:{rows:readonly MunicipalPurchasingObservation[]}){
 if(!rows.length)return null;
 return <details className="min-w-0 break-words" data-testid="retained-municipal-purchasing-observations">
  <summary>Original municipal purchasing research ({rows.length})</summary>
  <p className="pr-muted">Original historical observation, not a second purchase or evidence of current inventory, payment or a qualified opportunity.</p>
  {rows.map(row=><article key={row.transactionId} className="border-t py-2">
   <h4>{row.recordType} · {row.status}</h4>
   <p>{row.details}</p>
   <dl className="pr-evidence-fields">
   {([
    ['Source provider',row.registryName],['Source registry key',row.registryKey],['Source city / state',row.city+' / '+row.state],
    ['Source county FIPS (not a device location)',row.countyFips],['Native registry',row.sourceNativeIdentity.source],['Native registry ID',row.sourceNativeIdentity.id],
    ['Retained registry address',row.sourceNativeIdentity.location],['Retained registry ZIP',row.sourceNativeIdentity.zip],
    ['Reported event date',row.eventDate],['Original transaction reference',row.transactionId],['Manufacturer',row.manufacturer],['Model',row.model],
    ['Supplier as originally recorded',row.supplier],['Reported quantity',row.quantity],['Reported amount (USD)',row.amount],['Amount basis',row.amountBasis],
    ['Retained research date',row.observedOn],['Existing project ID',row.linkedProjectId],['Existing source record',row.linkedEquipmentSourceRecordId],
   ] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
   </dl>
   <p>Original review limitation: {row.hold}</p><p>{row.limitations}</p>
   {row.sources.map(source=><ProviderSourceLink key={source.url} source={source}/>)}
  </article>)}
 </details>;
}
