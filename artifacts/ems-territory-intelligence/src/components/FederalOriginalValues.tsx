import dispositions from '../services/providerFieldDispositions.json';
import {federalGeographicFields,selectFederalValues} from '../services/federalEvidenceSearch';
import React,{useState} from 'react';
import {federalOriginalValues,federalOriginalValueKind,federalOriginalValueText,type FederalOriginalValue,type FederalPrefix} from '../services/federalOriginalValues';

const geography=federalGeographicFields(dispositions);
export function FederalOriginalValueRows({rows}:{rows:readonly FederalOriginalValue[]}){
 return <dl className="pr-metrics min-w-0">{rows.map(row=><div key={row.path} className="min-w-0"><dt className="break-all">{row.path}</dt><dd className="break-all" data-federal-original-field={row.field} data-federal-original-path={row.path} data-federal-original-kind={federalOriginalValueKind(row.value)}>{federalOriginalValueText(row.value)}</dd></div>)}</dl>;
}
/** Lazy expansion avoids building thousands of raw-value nodes in map panels.
 * Pagination is a display limit only: every registered scalar is reachable.
 */
export function FederalOriginalValues({prefix,record}:{prefix:FederalPrefix;record:unknown}){
 const [open,setOpen]=useState(false),[limit,setLimit]=useState(80);
 const [search,setSearch]=useState(''),[geoOnly,setGeoOnly]=useState(false);
 const projection=open?federalOriginalValues(prefix,record):undefined;
 const {selected,fieldCount}=selectFederalValues(projection?.rows??[],geography,search,geoOnly);
 return <details className="min-w-0 break-words" data-testid="federal-original-registered-values" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Original registered source values</summary>
  {projection&&<><p>Exact retained source fields and original array positions. Zero, negative values, empty strings and nulls are distinct. These observations do not establish current local inventory, provider ownership or purchasing authority. Award, account and transaction amounts are not additive.</p>
   <p>{projection.rows.length.toLocaleString()} original registered values. {Object.values(projection.withheld).reduce((a,b)=>a+b,0)} unregistered values withheld for mapping review.</p>
   <label className="block py-2">Find a field, identifier or value
    <input className="block w-full min-w-0" type="search" value={search} onChange={e=>{setSearch(e.target.value);setLimit(80)}}/>
   </label>
   <label className="block py-2"><input type="checkbox" checked={geoOnly} onChange={e=>{setGeoOnly(e.target.checked);setLimit(80)}}/> Only populated fields absent from provider projections ({fieldCount} distinct fields)</label>
   <p role="status">{selected.length.toLocaleString()} matching values. A field repeated across transactions counts once in the field total. Verify the recipient and end user before applying these details to an account.</p>
   <FederalOriginalValueRows rows={selected.slice(0,limit)}/>
   {selected.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+80)}>Show 80 more original values</button>}</>}
 </details>;
}
