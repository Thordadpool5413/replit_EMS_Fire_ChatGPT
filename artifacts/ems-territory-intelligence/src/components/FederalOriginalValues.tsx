import React,{useState} from 'react';
import {federalOriginalValues,federalOriginalValueKind,federalOriginalValueText,type FederalOriginalValue,type FederalPrefix} from '../services/federalOriginalValues';

export function FederalOriginalValueRows({rows}:{rows:readonly FederalOriginalValue[]}){
 return <dl className="pr-metrics min-w-0">{rows.map(row=><div key={row.path} className="min-w-0"><dt className="break-all">{row.path}</dt><dd className="break-all" data-federal-original-field={row.field} data-federal-original-path={row.path} data-federal-original-kind={federalOriginalValueKind(row.value)}>{federalOriginalValueText(row.value)}</dd></div>)}</dl>;
}
/** Lazy expansion avoids building thousands of raw-value nodes in map panels.
 * Pagination is a display limit only: every registered scalar is reachable.
 */
export function FederalOriginalValues({prefix,record}:{prefix:FederalPrefix;record:unknown}){
 const [open,setOpen]=useState(false),[limit,setLimit]=useState(80);
 const projection=open?federalOriginalValues(prefix,record):undefined;
 return <details className="min-w-0 break-words" data-testid="federal-original-registered-values" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Original registered source values</summary>
  {projection&&<><p>Exact retained source fields and original array positions. Zero, negative values, empty strings and nulls are distinct. These observations do not establish current local inventory, provider ownership or purchasing authority. Award, account and transaction amounts are not additive.</p>
   <p>{projection.rows.length.toLocaleString()} original registered values. {Object.values(projection.withheld).reduce((a,b)=>a+b,0)} unregistered values withheld for mapping review.</p>
   <FederalOriginalValueRows rows={projection.rows.slice(0,limit)}/>
   {projection.rows.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+80)}>Show 80 more original values</button>}</>}
 </details>;
}
