import React,{useState,useEffect,useRef} from 'react';
import {nationalStates,type NationalSample} from '../services/nationalProcurementContract';
import {loadNationalProcurement,linkedNationalGrantRows} from '../services/nationalProcurementResearch';
import {stateAuthorityInventory} from '../services/procurementAuthorityInventory';
import {CooperativePurchasingOptions} from './profile/CooperativePurchasingOptions';
import {LocalProcurementReview} from './LocalProcurementReview';
import type {SourceContext} from '../services/providerSourceContextCore';
export function NationalProcurementResearch({state,context}:{state?:string;context?:SourceContext}){
 const [selected,setSelected]=useState(state??'FL'),[sample,setSample]=useState<NationalSample>(),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 async function load(){
  request.current?.abort();const controller=new AbortController();request.current=controller;setBusy(true);setMessage('');setSample(undefined);
  try{const data=await loadNationalProcurement(selected,controller.signal);if(!controller.signal.aborted)setSample(data);}catch{if(!controller.signal.aborted)setMessage('Scheduled state sample not available. No new purchasing facts inferred.');}finally{if(!controller.signal.aborted)setBusy(false);}
 }
 const linked=sample&&context?linkedNationalGrantRows(sample,context):[];
 const authority=stateAuthorityInventory(selected);
 return <section className="rounded border p-2 space-y-2 min-w-0" data-testid="national-procurement-research">
  <h3>National recurring procurement research</h3><p className="text-xs">Scheduled first-page public grant and supplier award samples across 50 states and DC; equipment search topics rotate. Local capital plans, active bids and addenda require separately verified sources. No automatic provider association or sales stage.</p>
  {!state&&<label>Jurisdiction <select value={selected} onChange={e=>{request.current?.abort();setSelected(e.target.value);setSample(undefined);setMessage('');setBusy(false);}}>{nationalStates.map(s=><option key={s}>{s}</option>)}</select></label>}
  <details><summary>State authority and portal inventory ({authority.portals.length} directory entries)</summary><p>{authority.registeredBindings.length} registered historical project relationships in this jurisdiction. Portal entries are navigation only, not provider purchasing authority.</p><p className="text-xs">GovSentry directory (CC BY 4.0); navigation only. Confirm official notices, addenda and access requirements independently.</p><ul>{authority.portals.map(p=><li key={p.url}><a href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a></li>)}</ul></details>
  <CooperativePurchasingOptions links={context?.procurementAuthorities??[]}/>
  <details><summary>Direct local procurement sources</summary><LocalProcurementReview key={selected+(context?.provider.key??'')} state={selected} context={context}/></details>
  <button className="workspace-button" type="button" disabled={busy} onClick={()=>void load()}>{busy?'Loading source sample…':'Review scheduled state sample'}</button>
  {message&&<p role="status">{message}</p>}
  {sample&&<><p>{sample.state} · run {sample.runAt}{Date.now()-Date.parse(sample.runAt)>48*3600000?' · stale scheduled sample':''}. A missing or stale row is not closure or absence of procurement.</p>
   <ul>{sample.scopes.map(s=><li key={s.id}>{s.id} · {s.status} · last attempted {s.attemptedAt??'never'} · last successful {s.lastSuccess??'never'} · {s.records.length} retained rows{s.hasMore?' · first page only':''}{s.status==='unavailable'&&s.lastSuccess?' · prior successful rows only':''}</li>)}</ul>
   {context?<><h4>Exact retained provider grant identity matches</h4>{!linked.length&&<p>No exact source-native grant match in this sample.</p>}{linked.map(({row,observation})=><p key={row.id}><a href={row.url} target="_blank" rel="noopener noreferrer">{row.number}</a> · {row.recipient} · <a href={context.provider.route+'#sources'}>{observation.source.label}</a>. Verify eligible uses and remaining grant balance.</p>)}</>:<details><summary>Source research candidates</summary>{sample.scopes.map(s=><div key={s.id}><strong>{s.id}</strong>{s.records.map(row=><p key={row.id}><a href={row.url} target="_blank" rel="noopener noreferrer">{row.number}</a> · {row.recipient} · {row.amount===null?'Amount unreported':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(row.amount)} · {s.id==='fema'||s.id==='grants'?'Grant recipient; available funds unknown':'Contract recipient / supplier; end buyer unknown'}</p>)}</div>)}</details>}
  </>}
 </section>;
}
