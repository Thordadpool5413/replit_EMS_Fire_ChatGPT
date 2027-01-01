import {fieldMatches} from '../../services/retainedTrace';
import React,{useState} from 'react';
import {ProviderResearchCandidates} from './ProviderResearchCandidates';
import {researchSection} from '../../services/providerResearchCandidates';
import {safeLineageLink,type FieldGroup} from '../../services/publicFieldLineage';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import type {SourceObservation} from '../../services/providerSourceContextCore';
import {useProviderSourceContext} from './useProviderSourceContext';
import {ProviderSourceContextPanel} from './ProviderSourceContextPanel';
import {functionalGroups,hasFunctionalDestination} from '../../services/functionalSourceDestinations';
import type {SourceContext} from '../../services/providerSourceContextCore';

export function ProviderFieldLineage({record}:{record:ProviderProfileRef}){
 const [open,setOpen]=useState(false);
 return <details aria-label="Provider source observations" className="pr-panel min-w-0" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Source field intelligence</summary>{open&&<Fields key={[record.state,record.source,record.id].join('/')} record={record}/>}</details>;
}
function Fields({record}:{record:ProviderProfileRef}){
 const q=useProviderSourceContext(record),[group,setGroup]=useState(''),[limit,setLimit]=useState(25);
 const context=q.data,groups=context?.groups??[],selected=groups.find(g=>g.id===group)??groups[0];
 return <div className="min-w-0 space-y-3 break-words">
 <p>Original source observations and separately labeled summaries. Billing, physician, agency, station and geographic scopes are not interchangeable.</p>
 {context && <SourceFinder context={context}/>}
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
export function FieldGroupRows({group,limit,observations,showScope=false,ordinalOffset=0}:{group:FieldGroup;limit:number;observations?:SourceObservation[];showScope?:boolean;ordinalOffset?:number}){
 return <>{group.rows.slice(0,limit).map((row,i)=>{const o=observations?.[i];return <details key={group.id+':'+i} data-field-group={group.id} data-row-ordinal={ordinalOffset+i+1} data-source-record-id={o?.sourceRecordId} data-observation-id={o?.observationId} data-revision-id={o?.revisionId} data-source-scope={o?.scope} className="min-w-0"><summary>{o?.kind==='metadata'?'Source metadata':o?.kind==='summary'?'Formatted summary':'Source observation'} {ordinalOffset+i+1}</summary>{(showScope||group.id==='secondary-practice-details'||group.id==='reviewed-provider-geography')&&o&&<p className="text-xs break-words" data-practice-scope="true">{showScope?o.scope+' · ':''}{o.limitation} Source edition: {o.source.date}.</p>}{showScope&&o?.kind==='observation'&&<p className="text-xs"><strong>Verify:</strong> {o.question}</p>}<dl className="pr-metrics">{row.map((v,j)=>{const link=typeof v.value==='string'&&/(url|Url)$/.test(v.field)?safeLineageLink(v.value):undefined;return <div key={v.path+':'+j} data-source-field={v.field}><dt className="break-all">{v.path}</dt><dd className="break-all">{link?<a href={link} target="_blank" rel="noreferrer">{v.value}</a>:String(v.value)}</dd></div>})}</dl></details>;})}</>;
}

/** Original typed records available directly in the matching account section.
 * Use the same context/query and original field renderer as Sources/Evidence.
 * Progressive disclosure avoids loading or duplicating all values on first paint. */
export function FunctionalFieldEvidence({record,mode,section}:{record:ProviderProfileRef;mode:'public'|'saved';section:string}){
 const [open,setOpen]=useState(false);
 if(!hasFunctionalDestination(mode,section))return null;
 return <details className="pr-panel min-w-0" data-testid="functional-field-evidence" data-functional-mode={mode} data-functional-section={section} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary><strong>Original records for this section</strong></summary>
  {open&&<FunctionalFieldLoader key={[record.state,record.source,record.id,mode,section].join('/')} record={record} mode={mode} section={section}/>}
 </details>;
}
function FunctionalFieldLoader({record,mode,section}:{record:ProviderProfileRef;mode:'public'|'saved';section:string}){
 const q=useProviderSourceContext(record);
 return <FunctionalFieldEvidenceView context={q.data} mode={mode} section={section} loading={q.isPending} error={q.isError} onRetry={()=>void q.refetch()}/>;
}
export function FunctionalFieldEvidenceView({context,mode,section,loading,error,onRetry}:{context?:SourceContext;mode:'public'|'saved';section:string;loading?:boolean;error?:boolean;onRetry?:()=>void}){
 const groups=context?functionalGroups(context,mode,section):[];
 const [selected,setSelected]=useState(''),[limit,setLimit]=useState(25);
 const group=groups.find(g=>g.id===selected)??groups[0];
 const rows=groups.reduce((n,g)=>n+g.rows.length,0),fields=groups.reduce((n,g)=>n+g.rows.reduce((k,r)=>k+r.length,0),0);
 return <div className="min-w-0 space-y-2 break-words">
  <p className="pr-muted">Retained original values and labeled summaries for this topic. Source scope, period and limitations remain distinct; do not sum repeated projections or treat historical data as current.</p>
  {loading&&<p role="status">Loading section records…</p>}
  {error&&<p role="alert">Section records unavailable. {onRetry&&<button type="button" onClick={onRetry}>Retry</button>}</p>}
  {context&&<>
   {!!context.unavailable.length&&<p role="status">Partial source coverage: {context.unavailable.join('; ')}. Available records remain visible independently. {onRetry&&<button type="button" onClick={onRetry}>Retry</button>}</p>}
   <ProviderResearchCandidates key={context.provider.key+'/'+mode+'/'+section} records={(context.researchCandidates??[]).filter(c=>researchSection(c,mode)===section)}/>
   <p data-testid="functional-field-count" data-rows={rows} data-fields={fields}>{rows.toLocaleString()} projected records · {fields.toLocaleString()} registered values in this section.</p>
   {group?<><label>Section evidence group <select aria-label="Section evidence group" data-testid="functional-evidence-group" className="block w-full min-w-0" value={group.id} onChange={e=>{setSelected(e.target.value);setLimit(25);}}>{groups.map(g=><option key={g.id} value={g.id}>{g.id} ({g.rows.length})</option>)}</select></label>
    <p>{group.subject}. Source: {group.storage}</p>
    <FieldGroupRows group={group} limit={limit} observations={context.observations.filter(o=>o.groupId===group.id)} showScope/>
    {group.rows.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+25)}>Show more observations</button>}
   </>:<p>No registered records for this section in loaded sources. This does not establish absence.</p>}
   <a className="pr-source-link" href={context.provider.route+'#sources'}>Open complete provider source catalog</a>
  </>}
 </div>;
}

function SourceFinder({context}:{context:SourceContext}) {
  const [query,setQuery]=useState('');
  const [selection,setSelection]=useState(0);
  const [position,setPosition]=useState(0);
  const matches=React.useMemo(()=>fieldMatches(context.groups,query),[context.groups,query]);
  const hit=matches[selection];
  const index=hit?.rows[position];
  const observation=hit && index!==undefined
    ? context.observations.filter(o=>o.groupId===hit.group.id)[index] : undefined;
  return <div className="min-w-0 space-y-2">
    <label>Find a source field
      <input type="search" className="block w-full min-w-0" placeholder="Try model, grant or license"
        value={query} onChange={e=>{setQuery(e.target.value);setSelection(0);setPosition(0);}}/>
    </label>
    {query.trim() && <p role="status">{matches.length} matching fields in loaded records</p>}
    {hit && index!==undefined && <>
      <label>Matching field
        <select className="block w-full min-w-0" value={selection}
          onChange={e=>{setSelection(Number(e.target.value));setPosition(0);}}>
          {matches.map(({group,field,rows},i)=>
            <option key={group.id+':'+field} value={i}>{group.id} · {field} ({rows.length})</option>)}
        </select>
      </label>
      <p>{hit.group.subject} · {hit.group.storage} · Source row {index+1}</p>
      <dl className="pr-metrics">{hit.group.rows[index].filter(v=>v.field===hit.field).map((v,i)=>
        <div key={i}><dt className="break-all">{v.path}</dt><dd className="break-all">{String(v.value)}</dd></div>)}</dl>
      {observation && <p>{observation.scope} · {observation.source.date} · {observation.limitation}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={!position} onClick={()=>setPosition(position-1)}>Previous record</button>
        <span>{position+1} of {hit.rows.length}</span>
        <button type="button" disabled={position+1>=hit.rows.length} onClick={()=>setPosition(position+1)}>Next record</button>
      </div>
      <FieldGroupRows key={hit.group.id+':'+index} group={{...hit.group,rows:[hit.group.rows[index]]}}
        limit={1} observations={observation?[observation]:[]} showScope ordinalOffset={index}/>
    </>}
  </div>;
}
