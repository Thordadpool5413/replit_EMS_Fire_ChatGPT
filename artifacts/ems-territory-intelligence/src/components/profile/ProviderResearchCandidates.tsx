import React,{useState} from 'react';
import {RetainedSourceRowFields} from '../NationalReconciliationPanel';
import {researchCandidateSummary,researchLimitation,type ResearchCandidate} from '../../services/providerResearchCandidates';
import {publicSourceUrl} from '../../services/providerSourceContextCore';

/** Original public evidence is already retained. Show its candidate association
 * separately so the user can review it without contaminating linked facts. */
export function ProviderResearchCandidates({records}:{records:readonly ResearchCandidate[]}){
 const [limit,setLimit]=useState(10),[search,setSearch]=useState('');
 const q=search.trim().toLowerCase();
 const filtered=records.filter(c=>!q||researchCandidateSummary(c).detail.toLowerCase().includes(q));
 if(!records.length)return null;
 return <section className="pr-panel min-w-0 break-words" data-testid="account-research-candidates">
  <h3>Research candidates · {records.length.toLocaleString()}</h3>
  <p>{researchLimitation} Confirm or reject the relationship during account research. The original source remains unchanged.</p>
  <label>Find a candidate <input aria-label="Find an account research candidate" value={search} onChange={e=>{setSearch(e.target.value);setLimit(10);}}/></label>
  <p>{filtered.length.toLocaleString()} matching original records</p>
  {filtered.slice(0,limit).map(c=><Candidate key={c.dataset+'/'+c.row.id} candidate={c}/>)}
  {filtered.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+10)}>Show 10 more research candidates</button>}
 </section>;
}
function Candidate({candidate:c}:{candidate:ResearchCandidate}){
 const [open,setOpen]=useState(false),s=researchCandidateSummary(c),url=publicSourceUrl(s.source.url);
 return <details className="min-w-0 border-t py-2" data-research-candidate-source={c.row.id} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>{s.subject} · {s.topic} · Unconfirmed ({c.row.status.replaceAll('_',' ')})</summary>
  {open&&<><p className="break-words">{s.detail}</p><p><strong>Ask:</strong> {s.question}</p><p>{s.source.label} · {s.source.date}{url&&<> · <a href={url} target="_blank" rel="noreferrer">Original source</a></>}</p><RetainedSourceRowFields row={c.row}/></>}
 </details>;
}
