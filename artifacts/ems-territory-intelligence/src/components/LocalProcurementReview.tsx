import React,{useState,useRef,useEffect} from 'react';
import {localScopeIds,localWatches,matterUrl,type LocalSample} from '../services/localProcurementContract';
import {localReview,loadLocalProcurement,watchMatchesContext,watchMatchesEvidence} from '../services/localProcurementResolution';
import type {SourceContext} from '../services/providerSourceContextCore';
import type {ProviderEvidence} from '../data/providerProfileEvidence';
export function LocalProcurementReview({state,context,evidence}:{state:string;context?:SourceContext;evidence?:ProviderEvidence}){
 const [sample,setSample]=useState<LocalSample>(),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 const watched=localWatches.filter(w=>w.state===state&&(!context||watchMatchesContext(w,context))&&(!evidence||watchMatchesEvidence(w,evidence)));
 const review=sample&&localReview(sample,context,evidence);
 async function load(){controller.current?.abort();const ctrl=new AbortController();controller.current=ctrl;setBusy(true);setError(false);setSample(undefined);
 try{const result=await loadLocalProcurement(state,ctrl.signal);if(!ctrl.signal.aborted)setSample(result);}catch{if(!ctrl.signal.aborted)setError(true);}finally{if(!ctrl.signal.aborted)setBusy(false);}}
 return <section className="rounded border p-2 space-y-2 min-w-0" data-testid="local-procurement-review">
  <h3>Local procurement source verification</h3><p className="text-xs">Original public document retrieval and bounded local award research. A changed document or reported legislative status requires review; it never certifies buying intent, available funds, deployment or a live bid.</p>
  {!localScopeIds(state).length?<p>No direct local adapter configured for this jurisdiction. Existing portal links are manual research only.</p>:<>
   {(context||evidence)&&!watched.length?<p>No exact provider and purchasing-project source binding registered. Unlinked local records remain regional research.</p>:<>
    {watched.map(w=><p key={w.id}><a href={w.url} target="_blank" rel="noopener noreferrer">{w.projectId}</a> · {w.categories.join(', ')} · {w.kind}</p>)}
    <button type="button" className="workspace-button" disabled={busy} onClick={()=>void load()}>{busy?'Loading local sample…':'Check scheduled local source sample'}</button>
    {error&&<p role="status">Scheduled local source sample unavailable. Retained evidence remains historical.</p>}
    {sample&&review&&<><p>Snapshot {sample.runAt}{Date.now()-Date.parse(sample.runAt)>48*3600000?' · stale':''}</p>
     {review.documents.map(({watch,scope,resolution})=><article key={watch.id} className="border rounded p-2"><strong>{watch.projectId} · {scope?.status??'not checked'}</strong><p>Last retrieval {scope?.lastSuccess??'never'}</p><p>{resolution.state} · {resolution.action}</p>{scope?.document&&<><p>Document fingerprint {scope.document.change} · {scope.document.bytes.toLocaleString()} bytes. Review original evidence before updating status.</p>{scope.document.matter&&<p>Legislative source: {scope.document.matter.file} · {scope.document.matter.status} · {scope.document.matter.body} · {scope.document.matter.title}{scope.document.matter.passedDay&&' · Passed date '+scope.document.matter.passedDay} · <a href={matterUrl(watch)} target="_blank" rel="noopener noreferrer">Original legislative record</a></p>}</>}</article>)}
     {!context&&!evidence&&<><p>LA award scopes: {sample.scopes.filter(s=>s.id.startsWith('la-')).map(s=>s.id+' '+s.status+' ('+s.awards.length+')').join(' · ')||'not configured'}. Conflicting identities withheld: {review.conflictingAwards}.</p><details><summary>Unresolved local award candidates ({review.unresolvedAwards.length})</summary>{review.unresolvedAwards.map(row=><p key={row.id}><a href={row.url} target="_blank" rel="noopener noreferrer">{row.title}</a> · {row.department} · {row.awardDay} · {row.contract??'Contract ID unreported'} · {row.amount===null?'Amount unreported':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(row.amount)}. Buyer/provider and project scope require verification.</p>)}</details></>}
    </>}
   </>}
  </>}
 </section>;
}
