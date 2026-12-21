import {missingPaths} from '../services/fieldPathCoverage';
import {IntegrationVerificationSummary} from './IntegrationVerificationSummary';
import {useQuery} from '@tanstack/react-query';
import {useState} from 'react';
import {functionalDestinations,type FunctionalDestinationCounts} from '../services/functionalSourceDestinations';
type Counts={mapped:Record<string,number>;unmapped:Record<string,number>};
type Summary=Counts&{profiles:number};
type National={schemaVersion:1;groups:{id:string;category:string;fields:string[]}[];national:Summary;states:Record<string,Summary>};
type State={schemaVersion:1;state:string;summary:Summary;counties:Record<string,Summary>;providers:Record<string,Counts>};
async function load<T>(suffix:string):Promise<T>{
 const r=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/field-lineage-'+suffix+'.json',{cache:'no-cache'});
 if(!r.ok)throw Error('Field lineage unavailable');
 const d=await r.json();if(d.schemaVersion!==1)throw Error('Invalid field lineage edition');return d as T;
}
const total=(v:Record<string,number>)=>Object.values(v).reduce((a,b)=>a+b,0);
type ReceiptFamily='public'|'supplemental';
type ScopeReceipt={schemaVersion:1;scope:ReceiptFamily;state?:string;functionalDestinations?:{national?:FunctionalDestinationCounts;states?:Record<string,FunctionalDestinationCounts>;counties?:Record<string,FunctionalDestinationCounts>};counties?:Record<string,{profiles:number}>};
const destinationLabels:Record<string,string>={equipment:'Equipment',purchasing:'Purchasing',funding:'Funding',quality:'Quality and outcomes',operations:'Operations and service',people:'People and roles',stations:'Stations and locations',financial:'Financial and billing',identity:'Identity and eligibility','source-metadata':'Source metadata'};
async function loadFunctionalScope(family:ReceiptFamily,state:string,county?:string,signal?:AbortSignal):Promise<FunctionalDestinationCounts>{
 const suffix=county?state:'national';
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/source-delivery-'+family+'-'+suffix+'.json',{cache:'no-cache',signal});
 if(!response.ok)throw Error('Functional delivery receipt unavailable');
 const data:ScopeReceipt=await response.json();
 if(data.schemaVersion!==1||data.scope!==family||!data.functionalDestinations||county&&data.state!==state)throw Error('Functional delivery receipt edition or scope mismatch');
 const counts=county?data.functionalDestinations.counties?.[county]??(data.counties&&!Object.hasOwn(data.counties,county)?{}:undefined):state==='all'?data.functionalDestinations.national:data.functionalDestinations.states?.[state];
 if(!counts||Object.entries(counts).some(([id,v])=>!functionalDestinations.some(d=>d.id===id)||!Array.isArray(v)||v.length!==2||v.some(n=>!Number.isSafeInteger(n)||n<0)))throw Error('Invalid functional destination counts');
 return counts;
}
export function FunctionalDeliverySummary({state,county}:{state:string;county?:string}){
 const [open,setOpen]=useState(false);
 const publicReceipt=useQuery({queryKey:['functional-delivery','public',state,county],queryFn:({signal})=>loadFunctionalScope('public',state,county,signal),enabled:open,staleTime:Infinity,retry:false});
 const supplemental=useQuery({queryKey:['functional-delivery','supplemental',state,county],queryFn:({signal})=>loadFunctionalScope('supplemental',state,county,signal),enabled:open,staleTime:Infinity,retry:false});
 return <details className="min-w-0" data-testid="functional-delivery-summary" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Functional intelligence destinations</summary>{open&&<>
  <p>Population build receipts for canonical provider-associated projections in this geography. Includes labeled summaries and source metadata. Each topic has a primary public and saved account destination. These counts do not certify browser rendering, commercial calculations, unique source records or actual geographic service territory.</p>
  <p>Independently supported source geography records remain available in the reconciliation ledger even when no provider association exists.</p>
  {(publicReceipt.isError||supplemental.isError)&&<p role="alert">Some delivery receipts are unavailable. Available receipt families remain independent. <button type="button" onClick={()=>{if(publicReceipt.isError)void publicReceipt.refetch();if(supplemental.isError)void supplemental.refetch();}}>Retry</button></p>}
  {(publicReceipt.isPending||supplemental.isPending)&&<p role="status">Loading destination receipts…</p>}
  <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Topic / destination</th><th>Public brief rows / values</th><th>Supplemental rows / values</th></tr></thead><tbody>{functionalDestinations.map(d=><tr key={d.id}><th scope="row">{destinationLabels[d.id]??d.id}<small className="block font-normal">Public: {d.publicSection} · Saved: {d.savedSection}</small></th>{[publicReceipt,supplemental].map((q,i)=><td key={i}>{q.data?(q.data[d.id]??[0,0]).map(v=>v.toLocaleString()).join(' / '):q.isError?'Unavailable':'Loading'}</td>)}</tr>)}</tbody></table></div>
 </>}</details>;
}
export function FieldLineageSummary({state,county}:{state:string;county?:string}){
 const [open,setOpen]=useState(false);
 const [filter,setFilter]=useState('unmapped');
 const n=useQuery({queryKey:['field-lineage','national'],queryFn:()=>load<National>('national'),enabled:open,staleTime:Infinity});
 const s=useQuery({queryKey:['field-lineage',state],queryFn:()=>load<State>(state),enabled:open&&!!county&&state!=='all',staleTime:Infinity});
 const summary=county?s.data?.counties[county]:state==='all'?n.data?.national:n.data?.states[state];
 const entries=Object.entries(filter==='mapped'?summary?.mapped??{}:summary?.unmapped??{}).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 return <><details onToggle={e=>setOpen(e.currentTarget.open)}><summary>Full stack public field mapping</summary>{open&&<>
 <p>Counts of populated fields delivered to the shared public evidence renderer. Unknown paths are counted but their values are not published. County totals may overlap. Private database and external live APIs are not included.</p>
 {n.isError||s.isError?<p role="alert">Field lineage data unavailable. <button onClick={()=>{void n.refetch();if(county)void s.refetch();}}>Retry</button></p>:!n.data||county&&!s.data?<p role="status">Loading field lineage…</p>:!summary?<p>No provider field records in this geographic scope.</p>:<>
 <p>{summary.profiles.toLocaleString()} profiles · {total(summary.mapped).toLocaleString()} mapped field occurrences · {total(summary.unmapped).toLocaleString()} occurrences requiring review</p>
 {state==="all"&&!county&&n.data&&<MissingFieldPaths data={n.data}/>}
 <label>Field status <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="unmapped">Mapping review</option><option value="mapped">Mapped</option></select></label>
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Field path</th><th>Occurrences</th></tr></thead><tbody>{entries.map(([key,count])=><tr key={key}><td className="break-all">{key}</td><td>{count.toLocaleString()}</td></tr>)}</tbody></table></div>
 </>}
 </>}</details><IntegrationVerificationSummary state={state} county={county}/><FunctionalDeliverySummary key={state+'/'+(county??'')} state={state} county={county}/></>;
}

function MissingFieldPaths({data}:{data:National}){
 const [term,setTerm]=useState(''),[limit,setLimit]=useState(20),[reason,setReason]=useState('');
 const audit=useQuery({queryKey:['supplemental-path-coverage'],queryFn:async()=>{
  const r=await fetch((import.meta.env?.BASE_URL??'/')+'data/providers/integration-verification-national.json',{cache:'no-cache'});
  if(!r.ok)throw Error();
  const d=await r.json();
  if(d.schemaVersion!==1||d.national?.profiles!==data.national.profiles||!d.mappedPaths||total(d.mappedPaths)!==d.national.mapped)throw Error();
  return d.mappedPaths as Record<string,number>;
 }});
 if(audit.isPending)return <p>Checking supplemental fields…</p>;
 if(audit.isError)return <button type="button" onClick={()=>void audit.refetch()}>Retry supplemental field coverage</button>;
 const gaps=missingPaths(data.groups,data.national.mapped,audit.data);
 const reasons=[...new Set(gaps.map(g=>g.label))].sort();
 const filtered=gaps.filter(g=>(!reason||reason===g.label)&&[g.key,g.source,g.consumer,g.label].join(' ').toLowerCase().includes(term.trim().toLowerCase()));
 return <details data-testid="missing-field-paths">
  <summary>{gaps.length} registered fields without a national provider value</summary>
  <p>{gaps.filter(g=>g.active).length} belong to groups with other populated fields. Values may still exist in geographic or source records.</p>
  <label>Reason for missing provider value
   <select className="block max-w-full min-h-11" value={reason} onChange={e=>{setReason(e.target.value);setLimit(20)}}>
    <option value="">All reasons</option>{reasons.map(label=><option key={label} value={label}>{label} ({gaps.filter(g=>g.label===label).length})</option>)}
   </select>
  </label>
  <label>Search fields or sources<input type="search" value={term} onChange={e=>{setTerm(e.target.value);setLimit(20)}}/></label>
  <p role="status">{filtered.length} fields</p>
  <ul>{filtered.slice(0,limit).map(g=><li key={g.key} className="break-words py-2"><strong>{g.key}</strong><p>{g.label}</p><p>{g.source} → {g.consumer}</p><p>{g.action}</p></li>)}</ul>
  {filtered.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+20)}>Show more fields</button>}
 </details>;
}
