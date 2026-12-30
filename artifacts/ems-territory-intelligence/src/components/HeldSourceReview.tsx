import React,{useMemo,useState} from 'react';
import {heldSourceReview,reviewCsv,reviewLabels} from '../services/heldSourceReview';
import type {LedgerRecord} from '../services/reconciliationRecord';
export function HeldSourceReview({rows,dataset}:{rows:LedgerRecord[];dataset:string}){
 const [task,setTask]=useState(''),[limit,setLimit]=useState(8);
 const items=useMemo(()=>rows.flatMap(row=>{
  const t=heldSourceReview(row);
  return t?[{row,...t}]:[];
 }),[rows]);
 const groups=new Map<string,number>();
 for(const i of items)groups.set(i.task,(groups.get(i.task)??0)+1);
 const selected=groups.has(task)?task:'';
 const filtered=selected?items.filter(i=>i.task===selected):items;
 const download=()=>{
  const blob=new Blob(['\ufeff',reviewCsv(filtered.map(i=>i.row))],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='ATLAS-'+dataset+'-review.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
 if(!items.length)return null;
 return <details className="p-3 bg-teal-50 rounded-lg break-words min-w-0" data-testid="held-source-review">
  <summary className="cursor-pointer font-bold">Next evidence needed · {items.length.toLocaleString()} unresolved records</summary>
  <p>These records match the filters above. Candidates have no effect on provider totals. {dataset==='funding-afg'?'A federal UEI identifies a recipient. Confirm the beneficiary separately.':'Confirm who ran the site on the historical date before checking current staffing.'}</p>
  <label className="block my-2">Narrow this review
   <select className="block max-w-full min-h-11 w-full" value={selected} onChange={e=>{setTask(e.target.value);setLimit(8);}}>
    <option value="">All open questions</option>
    {Object.entries(reviewLabels).map(([k,v])=>groups.has(k)?<option key={k} value={k}>{v} ({groups.get(k)})</option>:null)}
   </select>
  </label>
  <button type="button" className="min-h-11 underline" onClick={download}>Download {filtered.length.toLocaleString()} review rows as CSV</button>
  {filtered.slice(0,limit).map(({row:r,count,task,question,uei})=><article key={r.id} className="py-2 border-t">
    <strong>{r.label??r.id}</strong><p>{r.fundingObservation?.awardNumber??('FDID '+(r.stationObservation?.reportedFdid||'unreported'))}{uei&&' · UEI '+uei} · {count} candidate{count===1?'':'s'}</p>
    <p>{reviewLabels[task]} · {question}</p>
    <a href={r.fundingObservation?.sourceUrl??r.stationObservation?.sourceUrl} target="_blank" rel="noreferrer" className="underline">Original source · {r.id}</a>
  </article>)}
  {filtered.length>limit&&<button type="button" className="min-h-11 underline" onClick={()=>setLimit(n=>n+8)}>Show 8 more</button>}
 </details>;
}
