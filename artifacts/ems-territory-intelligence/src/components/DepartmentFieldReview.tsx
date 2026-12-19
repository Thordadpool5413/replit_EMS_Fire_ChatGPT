import React,{useMemo,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {loadClassifiedProviderCatalog} from '../services/providerCatalog';
import {stateFips} from '../services/retainedGeographicScope';
import {checks,fieldReviewRows,loadReviewRows,type Check} from '../services/fieldReview';
import {providerProfileHref} from '../navigation/providerProfileUrl';
import {DirectoryDesignation} from './ProviderServiceGeography';

export function DepartmentFieldReview({state,county}:{state:string;county?:string}){
 const [open,setOpen]=useState(false);
 const [chosen,setChosen]=useState('');
 const code=state==='all'?chosen:state;
 return <details className="cg-field-review" data-testid="department-field-review" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Department field review</summary>
  <p>Review the department’s operating role, billing organization and purchasing contacts separately. Confirm current services and equipment with the territory manager.</p>
  {state==='all'&&<label>State or district<select value={chosen} onChange={e=>setChosen(e.target.value)}>
   <option value="">Choose a jurisdiction</option>{Object.keys(stateFips).sort().map(s=><option key={s}>{s}</option>)}
  </select></label>}
  {open&&Object.hasOwn(stateFips,code)&&<ReviewList key={code+'/'+county} state={code} county={county}/>}
 </details>;
}

function ReviewList({state,county}:{state:string;county?:string}){
 const [check,setCheck]=useState<Check>('all'),[term,setTerm]=useState(''),[limit,setLimit]=useState(12);
 const directory=useQuery({queryKey:['field-review-directory',state],queryFn:()=>loadClassifiedProviderCatalog(state,true),retry:1,staleTime:300000});
 const key=['field-review',state,directory.dataUpdatedAt];
 const facts=useQuery({queryKey:[...key,'eligibility'],enabled:!!directory.data,queryFn:()=>loadReviewRows(state,directory.data!,'eligibility'),retry:1});
 const categories=useQuery({queryKey:[...key,'presence'],enabled:!!directory.data,queryFn:()=>loadReviewRows(state,directory.data!,'presence'),retry:1});
 const rows=useMemo(()=>fieldReviewRows(state,county,directory.data??[],facts.data,categories.data),[state,county,directory.data,facts.data,categories.data]);
 if(directory.isPending)return <p role="status">Loading the directory…</p>;
 if(directory.isError)return <button type="button" onClick={()=>void directory.refetch()}>Retry directory</button>;
 const query=term.trim().toLowerCase();
 const filtered=rows.filter(r=>r.flags[check]&&(!query||[r.provider.name,r.provider.city,r.provider.address,r.key,...(r.facts?.medicareTransportNpis??[])].some(v=>v?.toLowerCase().includes(query))));
 const missing=rows.some(r=>r.flags[check]===undefined);
 const incomplete=directory.data.some(p=>!p.serviceClassification);
 return <>
  {incomplete&&<button type="button" onClick={()=>void directory.refetch()}>Retry service classifications</button>}
  {facts.isError&&<button type="button" onClick={()=>void facts.refetch()}>Retry billing and leadership data</button>}
  {categories.isError&&<button type="button" onClick={()=>void categories.refetch()}>Retry equipment and funding data</button>}
  <div className="cg-field-review__filters">
   <label>Review focus<select value={check} onChange={e=>{setCheck(e.target.value as Check);setLimit(12)}}>
    {(Object.keys(checks) as Check[]).filter(k=>!county||k!=='unassigned').map(k=>{
     const available=rows.every(r=>r.flags[k]!==undefined);
     return <option key={k} value={k} disabled={!available}>{checks[k]} · {available?rows.filter(r=>r.flags[k]).length:'unavailable'}</option>;
    })}
   </select></label>
   <label>Find a department<input type="search" placeholder="Name, location, ID or billing NPI" value={term} onChange={e=>{setTerm(e.target.value);setLimit(12)}}/></label>
  </div>
  <p role="status">{missing?'The selected evidence is unavailable.':filtered.length+' matches in '+state+(county?' · County '+county:'')+' across '+rows.length+' department profiles.'}</p>
  <p>Medicare service units belong to a billing NPI. They cannot establish the operator, its transport status or call volume. A funding record does not confirm available funds.</p>
  {!missing&&<ul>{filtered.slice(0,limit).map(({provider:p,key,flags,facts,categories})=><li key={key}>
   <a href={providerProfileHref(p.ref)}>{p.name}</a>
   <p>{[p.kind.toUpperCase(),p.address||p.city,p.pointBasis].filter(Boolean).join(' · ')}</p>
   <DirectoryDesignation row={p}/>
   {!!facts?.medicareTransportNpis.length&&<p>2024 Medicare transport billing · NPI {facts.medicareTransportNpis.join(', ')}</p>}
   {flags.billing&&<strong>Who operates the transporting units and where are they based?</strong>}
   <p>{[flags.stations&&'Station information',flags.leaders&&'Named contact',flags.funding&&'Funding',flags.purchasing&&'Procurement',flags.equipment&&'Equipment',categories?.includes('lifecycleDate')&&'Lifecycle date'].filter(Boolean).join(' · ')}</p>
   {flags.lifecycle&&<strong>Confirm the installed equipment, replacement date and purchasing authority.</strong>}
  </li>)}</ul>}
  {!missing&&filtered.length>limit&&<button type="button" className="workspace-button" onClick={()=>setLimit(n=>n+12)}>Show more departments</button>}
 </>;
}
