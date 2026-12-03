import {useState} from 'react';
import {useDepartmentBrief} from './ServiceBrief';
import {projectPublicFields,safeLineageLink} from '../../services/publicFieldLineage';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';

export function ProviderFieldLineage({record}:{record:ProviderProfileRef}){
 const [open,setOpen]=useState(false);
 return <details className="pr-panel" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Source field intelligence</summary>{open&&<Fields record={record}/>}</details>;
}
function Fields({record}:{record:ProviderProfileRef}){
 const q=useDepartmentBrief(record);
 const [group,setGroup]=useState('');
 const [limit,setLimit]=useState(25);
 if(q.isPending)return <p role="status">Loading public source fields…</p>;
 if(q.isError||!q.data)return <p role="alert">Source fields unavailable. <button onClick={()=>void q.refetch()}>Retry</button></p>;
 const projection=projectPublicFields(q.data);
 const selected=projection.groups.find(g=>g.id===group)??projection.groups[0];
 return <div><p>Source-reported observations, not independently verified current inventory or clinical outcomes. Billing identities and operating providers remain distinct.</p>
 {!!q.data.unavailable.length&&<p role="status">Some source editions could not be loaded.</p>}
 <p>{Object.keys(projection.counts.unmapped).length} populated field paths require mapping review. Unreviewed values are withheld.</p>
 {!selected?<p>No mapped source fields in this brief.</p>:<>
 <label>Evidence group <select value={selected.id} onChange={e=>{setGroup(e.target.value);setLimit(25);}}>{projection.groups.map(g=><option key={g.id} value={g.id}>{g.id} ({g.rows.length})</option>)}</select></label>
 <p>{selected.subject}. Source: {selected.storage}</p>
 {selected.rows.slice(0,limit).map((row,i)=><details key={selected.id+':'+i}><summary>Source observation {i+1}</summary><dl className="pr-metrics">{row.map(v=>{const link=typeof v.value==='string'&&/(url|Url)$/.test(v.field)?safeLineageLink(v.value):undefined;return <div key={v.path}><dt>{v.path}</dt><dd className="break-all">{link?<a href={link} target="_blank" rel="noreferrer">{v.value}</a>:String(v.value)}</dd></div>})}</dl></details>)}
 {selected.rows.length>limit&&<button onClick={()=>setLimit(n=>n+25)}>Show more observations</button>}
 </>}
 </div>;
}
