import React,{useState} from 'react';
import {safeLineageLink,type FieldGroup} from '../../services/publicFieldLineage';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import type {SourceObservation} from '../../services/providerSourceContextCore';
import {useProviderSourceContext} from './useProviderSourceContext';
import {ProviderSourceContextPanel} from './ProviderSourceContextPanel';

export function ProviderFieldLineage({record}:{record:ProviderProfileRef}){
 const [open,setOpen]=useState(false);
 return <details aria-label="Provider source observations" className="pr-panel min-w-0" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Source field intelligence</summary>{open&&<Fields key={[record.state,record.source,record.id].join('/')} record={record}/>}</details>;
}
function Fields({record}:{record:ProviderProfileRef}){
 const q=useProviderSourceContext(record),[group,setGroup]=useState(''),[limit,setLimit]=useState(25);
 const context=q.data,groups=context?.groups??[],selected=groups.find(g=>g.id===group)??groups[0];
 return <div className="min-w-0 space-y-3 break-words">
 <p>Original source observations and separately labeled summaries. Billing, physician, agency, station and geographic scopes are not interchangeable.</p>
 <ProviderSourceContextPanel context={context} loading={q.isPending} error={q.isError} onRetry={()=>void q.refetch()}/>
 {!!context&&<p>{Object.keys(context.counts.unmapped).length} populated field paths require mapping review. Unreviewed values are withheld.</p>}
 {!selected?<p>{q.isPending?'Checking available evidence...':q.isError||context?.unavailable.length?'No mapped fields from available sources. Some sources remain unverified.':'No mapped source fields in this brief.'}</p>:<>
 <EvidenceGroupSelect groups={groups} selected={selected.id} onSelect={id=>{setGroup(id);setLimit(25);}}/>
 <p>{selected.subject}. Source: {selected.storage}</p>
 <FieldGroupRows group={selected} limit={limit} observations={context?.observations.filter(o=>o.groupId===selected.id)}/>
 {selected.rows.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+25)}>Show more observations</button>}
 </>}
 </div>;
}
/** Distinct accessible control: product, procurement and research filters in the
 * surrounding source context must never change the selected native field group. */
export function EvidenceGroupSelect({groups,selected,onSelect}:{groups:readonly FieldGroup[];selected:string;onSelect:(id:string)=>void}){
 return <label>Evidence group <select aria-label="Evidence group" data-testid="provider-evidence-group" className="block w-full min-w-0" value={selected} onChange={e=>{const id=e.target.value;if(groups.some(g=>g.id===id))onSelect(id);}}>{groups.map(g=><option key={g.id} value={g.id}>{g.id} ({g.rows.length})</option>)}</select></label>;
}
export function FieldGroupRows({group,limit,observations}:{group:FieldGroup;limit:number;observations?:SourceObservation[]}){
 return <>{group.rows.slice(0,limit).map((row,i)=>{const o=observations?.[i];return <details key={group.id+':'+i} data-field-group={group.id} data-row-ordinal={i+1} data-source-record-id={o?.sourceRecordId} data-observation-id={o?.observationId} data-revision-id={o?.revisionId} data-source-scope={o?.scope} className="min-w-0"><summary>{o?.kind==='metadata'?'Source metadata':o?.kind==='summary'?'Formatted summary':'Source observation'} {i+1}</summary>{(group.id==='secondary-practice-details'||group.id==='reviewed-provider-geography')&&o&&<p className="text-xs break-words" data-practice-scope="true">{o.limitation} Source edition: {o.source.date}.</p>}<dl className="pr-metrics">{row.map((v,j)=>{const link=typeof v.value==='string'&&/(url|Url)$/.test(v.field)?safeLineageLink(v.value):undefined;return <div key={v.path+':'+j} data-source-field={v.field}><dt className="break-all">{v.path}</dt><dd className="break-all">{link?<a href={link} target="_blank" rel="noreferrer">{v.value}</a>:String(v.value)}</dd></div>})}</dl></details>;})}</>;
}
