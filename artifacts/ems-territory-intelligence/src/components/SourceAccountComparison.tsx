import React,{useMemo,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {loadClassifiedProviderCatalog} from '../services/providerCatalog';
import {stateFips} from '../services/retainedGeographicScope';
import {comparisonStates,compareAccounts,type ComparisonInput} from '../services/sourceAccountComparison';
import {providerProfileHref} from '../navigation/providerProfileUrl';
import {DirectoryDesignation} from './ProviderServiceGeography';
import {ReviewBasis} from './profile/ProviderFieldChecks';
import {serviceReviewNote} from '../services/serviceReviewEvidence';

export function SourceAccountComparison({row}:{row:ComparisonInput}){
 const [open,setOpen]=useState(false);
 return <details data-testid="source-account-comparison" className="my-2 min-w-0 break-words text-sm" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary className="cursor-pointer font-semibold">Compare with provider directory</summary>
  {open&&<Comparison key={row.id} row={row}/>}
 </details>;
}
function Comparison({row}:{row:ComparisonInput}){
 const initial=comparisonStates(row);
 const [state,setState]=useState(initial[0]??'');
 const [query,setQuery]=useState('');
 const [limit,setLimit]=useState(5);
 const directory=useQuery({queryKey:['source-account-comparison',state],enabled:!!state,
  queryFn:()=>loadClassifiedProviderCatalog(state),retry:1,staleTime:300000});
 const results=useMemo(()=>compareAccounts(row,state,directory.data??[],query),[row,state,directory.data,query]);
 return <section className="min-w-0 space-y-2 py-2">
  <p><strong>{row.label??row.id}</strong> · Compare the original identifier, date and location. A search result or contract recipient does not establish the operator or end user.</p>
  <label className="block">Comparison state
   <select className="block min-h-11 w-full" value={state} onChange={e=>{setState(e.target.value);setQuery('');setLimit(5)}}>
    <option value="">Choose a state</option>
    {Object.keys(stateFips).sort().map(code=><option value={code} key={code}>{code}{initial.includes(code)?' · In source or routes':''}</option>)}
   </select>
  </label>
  <label className="block">Search directory for comparison
   <input className="block min-h-11 w-full" type="search" placeholder="Name, ID, NPI, billing code, city or ZIP" disabled={!state}
    value={query} onChange={e=>{setQuery(e.target.value);setLimit(5)}}/>
  </label>
  {state&&(directory.isError?<button type="button" className="workspace-button" onClick={()=>void directory.refetch()}>Directory unavailable. Retry</button>:
   directory.isPending?<p role="status">Loading directory…</p>:<>
    <p role="status">{!query.trim()?results.length+' retained routes in '+state+'. Search with at least three characters.':results.length+' directory matches. No assignments changed.'}</p>
    <ul>{results.slice(0,limit).map(({p,key,status})=><li className="py-2 border-t" key={key}>
     <strong>{status}</strong> · <a className="underline" href={providerProfileHref(p.ref)+'#sources'}>{p.name}</a>
     <p>{state}/{key} · {p.kind} · {p.address||p.city}{p.county?' · County '+p.county:''}</p>
     {row.stationObservation&&status==='Retained candidate'&&<div data-testid="station-operator-comparison" className="my-2 space-y-1 rounded border p-2">
      <p><strong>Archive</strong> · {row.stationObservation.state} · FDID {row.stationObservation.reportedFdid?.trim()||'not reported'} · {row.stationObservation.name}</p>
      <p>{[row.stationObservation.street,row.stationObservation.city,row.stationObservation.zip].filter(Boolean).join(', ')}</p>
      <p><strong>Directory</strong> · {p.name} · {[p.address,p.city,p.ref.state,p.zip].filter(Boolean).join(', ')||'Address unavailable'}</p>
      <p>Who operated this location on the source date? Confirm the department name and any change in ownership before attributing vehicles or personnel.</p>
     </div>}
     <DirectoryDesignation row={p}/>
     {p.serviceTrace&&p.serviceClassification&&<ReviewBasis review={serviceReviewNote(p.serviceClassification,p.serviceTrace)}/>}
    </li>)}</ul>
    {results.length>limit&&<button type="button" className="workspace-button min-h-11" onClick={()=>setLimit(n=>n+10)}>Show more results</button>}
   </>)}
 </section>;
}
