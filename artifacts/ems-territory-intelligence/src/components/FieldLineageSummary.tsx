import {IntegrationVerificationSummary} from './IntegrationVerificationSummary';
import {useQuery} from '@tanstack/react-query';
import {useState} from 'react';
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
 <label>Field status <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="unmapped">Mapping review</option><option value="mapped">Mapped</option></select></label>
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Field path</th><th>Occurrences</th></tr></thead><tbody>{entries.map(([key,count])=><tr key={key}><td className="break-all">{key}</td><td>{count.toLocaleString()}</td></tr>)}</tbody></table></div>
 </>}
 </>}</details><IntegrationVerificationSummary state={state} county={county}/></>;
}
