import React,{useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {loadSupplementalPublicEvidence} from '../../services/supplementalPublicEvidence';
import {useDepartmentBrief} from './ServiceBrief';
import {projectPublicFields,projectSupplementalFields,safeLineageLink,type FieldGroup} from '../../services/publicFieldLineage';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';

export function ProviderFieldLineage({record}:{record:ProviderProfileRef}){
 const [open,setOpen]=useState(false);
 return <details className="pr-panel" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Source field intelligence</summary>{open&&<Fields record={record}/>}</details>;
}
function Fields({record}:{record:ProviderProfileRef}){
 const q=useDepartmentBrief(record);
 const extra=useQuery({queryKey:['supplemental-public-evidence',record.state,record.source,record.id],queryFn:()=>loadSupplementalPublicEvidence(record),retry:false,staleTime:Infinity});
 const [group,setGroup]=useState('');
 const [limit,setLimit]=useState(25);
 if(q.isPending)return <p role="status">Loading public source fields…</p>;
 if(q.isError||!q.data)return <p role="alert">Source fields unavailable. <button onClick={()=>void q.refetch()}>Retry</button></p>;
 const projection=projectPublicFields(q.data);
 const supplementary=extra.data?projectSupplementalFields(extra.data):undefined;
 const groups=[...projection.groups,...(supplementary?.groups??[])];
 const selected=groups.find(g=>g.id===group)??groups[0];
 return <div><p>Source-reported observations, not independently verified current inventory or clinical outcomes. Billing identities and operating providers remain distinct.</p>
 {!!q.data.unavailable.length&&<p role="status">Some source editions could not be loaded.</p>}
 {extra.isPending&&<p role="status">Checking separately loaded retained evidence…</p>}
 {extra.isError&&<p role="alert">Supplemental source editions unavailable. <button onClick={()=>void extra.refetch()}>Retry</button></p>}
 <p>{Object.keys(projection.counts.unmapped).length+Object.keys(supplementary?.counts.unmapped??{}).length} populated field paths require mapping review. Unreviewed values are withheld. Repeated views of the same source observation are not additive.</p>
 {!selected?<p>No mapped source fields in this brief.</p>:<>
 <label>Evidence group <select value={selected.id} onChange={e=>{setGroup(e.target.value);setLimit(25);}}>{groups.map(g=><option key={g.id} value={g.id}>{g.id} ({g.rows.length})</option>)}</select></label>
 <p>{selected.subject}. Source: {selected.storage}</p>
 <FieldGroupRows group={selected} limit={limit}/>
 {selected.rows.length>limit&&<button onClick={()=>setLimit(n=>n+25)}>Show more observations</button>}
 </>}
 </div>;
}

// Shared actual presentation, tested with real projected source row markers.
export function FieldGroupRows({group,limit}:{group:FieldGroup;limit:number}){
 return <>{group.rows.slice(0,limit).map((row,i)=><details key={group.id+':'+i} data-field-group={group.id} data-row-ordinal={i+1}><summary>Source observation {i+1}</summary><dl className="pr-metrics">{row.map(v=>{const link=typeof v.value==='string'&&/(url|Url)$/.test(v.field)?safeLineageLink(v.value):undefined;return <div key={v.path} data-source-field={v.field}><dt>{v.path}</dt><dd className="break-all">{link?<a href={link} target="_blank" rel="noreferrer">{v.value}</a>:String(v.value)}</dd></div>})}</dl></details>)}</>;
}
