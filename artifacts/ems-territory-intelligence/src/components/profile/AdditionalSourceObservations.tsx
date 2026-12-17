import React,{useState} from 'react';
import {publicSourceUrl,type SourceObservation} from '../../services/providerSourceContextCore';

/** Presentation of existing source projections, never a second source matcher.
 * Explicitly unresolved candidates and edition metadata stay in their own views. */
export function additionalProviderObservations(observations:readonly SourceObservation[],shown:readonly SourceObservation[]){
 const existing=new Set(shown.map(o=>o.observationId));
 return observations.filter(o=>o.kind==='observation'&&o.scope!=='unresolved'&&o.scope!=='source-edition'&&!existing.has(o.observationId));
}

export function AdditionalSourceObservations({observations,shown}:{observations:readonly SourceObservation[];shown:readonly SourceObservation[]}){
 const [search,setSearch]=useState(''),[category,setCategory]=useState(''),[limit,setLimit]=useState(10);
 const extra=additionalProviderObservations(observations,shown);
 const categories=[...new Set(extra.map(o=>o.category))].sort();
 const needle=search.trim().toLowerCase();
 const matches=extra.filter(o=>(!category||category===o.category)&&(!needle||[o.detail,o.subject,o.source.label,o.source.date,...o.fields.map(f=>String(f.value))].some(v=>v.toLowerCase().includes(needle))));
 if(!extra.length)return null;
 return <details className="min-w-0 break-words" data-testid="additional-provider-source-observations">
  <summary>Additional source observations ({extra.length})</summary>
  <p>Retained provider-associated evidence outside the preparation summary. Territory managers confirm the original information; these are not confirmed current conditions or qualified sales opportunities.</p>
  <label>Intelligence category <select value={category} onChange={e=>{setCategory(e.target.value);setLimit(10)}}><option value="">All categories</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
  <label>Find source evidence <input value={search} onChange={e=>{setSearch(e.target.value);setLimit(10)}}/></label>
  <p role="status">{matches.length} matching observations</p>
  {matches.slice(0,limit).map(o=><article key={o.observationId} className="border-t py-2 break-words" data-additional-observation={o.observationId} data-source-record-id={o.sourceRecordId} data-revision-id={o.revisionId}>
   <p><strong>{o.category} · {o.scope}</strong></p><p>{o.detail}</p><p>{o.limitation}</p><p><strong>Discussion question:</strong> {o.question}</p>
   <p>{o.source.label} · {o.source.date}{publicSourceUrl(o.source.url)&&<> · <a href={publicSourceUrl(o.source.url)} target="_blank" rel="noreferrer">Original source</a></>}</p>
   <details><summary>Original source values</summary><dl>{o.fields.map(f=><React.Fragment key={f.path}><dt>{f.path}</dt><dd className="break-all">{String(f.value)}</dd></React.Fragment>)}</dl></details>
  </article>)}
  {matches.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+10)}>Show 10 more</button>}
 </details>;
}
