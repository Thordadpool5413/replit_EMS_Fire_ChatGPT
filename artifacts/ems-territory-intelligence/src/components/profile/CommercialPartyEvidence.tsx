import React,{useState} from 'react';
import {commercialPartyText,type CommercialParty} from '../../services/commercialPartyEvidence';
export function CommercialPartyEvidence({parties}:{parties:readonly CommercialParty[]}){
 const [query,setQuery]=useState(''),[limit,setLimit]=useState(12);
 if(!parties.length)return null;
 const needle=query.trim().toLowerCase(),rows=parties.filter(r=>!needle||commercialPartyText(r).toLowerCase().includes(needle));
 return <details className="min-w-0 break-words" data-testid="commercial-party-evidence"><summary>Commercial parties and end-user evidence ({parties.length})</summary>
  <p>Keep legal recipients, suppliers, historical authorities, named beneficiaries and actual end users distinct. These observations do not establish current purchasing delegation, installed inventory or active demand.</p>
  <label>Filter relationships <input value={query} onChange={e=>{setQuery(e.target.value);setLimit(12)}}/></label>
  <p>{rows.length} matching relationships</p>
  {rows.slice(0,limit).map(r=><article key={JSON.stringify([r.role,r.name,r.recordId,r.category,r.projectId,r.source.url,r.source.date])} className="border-t py-2"><strong>{r.name}</strong><p>{commercialPartyText(r)}</p><a href={r.source.url} target="_blank" rel="noreferrer">{r.source.label} · {r.source.date}</a></article>)}
  {rows.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+12)}>Show 12 more</button>}
 </details>;
}
