import React from 'react';
import {CooperativePurchasingOptions} from './CooperativePurchasingOptions';
import {authorityLinkText,type AuthorityLink} from '../../services/procurementAuthorityInventory';
import {lifecycleText,type PurchasingLifecycle} from '../../services/purchasingLifecycleResolution';
export function ProcurementAuthorityLifecycle({links,projects}:{links:readonly AuthorityLink[];projects:readonly PurchasingLifecycle[]}){
 if(!links.length&&!projects.length)return null;
 return <section className="min-w-0 space-y-2 break-words" aria-label="Purchasing authority and lifecycle" data-testid="procurement-authority-lifecycle">
  <h3>Purchasing authorities &amp; lifecycle resolution</h3>
  <p className="text-xs">Historical project relationships only. A cooperative vehicle, contact, sponsor or approving body is not automatically current delegated purchasing authority.</p>
  {links.length?<ul>{links.map(l=><li key={[l.projectId,l.authorityId,l.role].join('/')}><strong>{l.name}</strong> · {l.role}<p>{authorityLinkText(l)}</p><a href={l.source.url} target="_blank" rel="noopener noreferrer">{l.source.label} · {l.source.date}</a></li>)}</ul>:<p>No reviewed purchasing authority relationship for these records.</p>}
  <CooperativePurchasingOptions links={links}/>
  {projects.map(p=><details key={p.projectId}><summary>{p.projectId} · reconciled lifecycle</summary><p>{lifecycleText(p)}</p><ol>{p.events.map((e,i)=><li key={i} className="border-t py-1"><strong>{e.stage} · {e.category??'transaction-level'} · {e.date}</strong><p>{e.relation}{e.scopeId?' · '+e.scopeId:''} · {e.detail}</p>{e.amount!==undefined&&<p>Reported amount {new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(e.amount)}; not additive.</p>}{e.quantity!==undefined&&<p>Reported quantity {e.quantity}; not installed or remaining count.</p>}<a href={e.source.url} target="_blank" rel="noopener noreferrer">{e.source.label}</a></li>)}</ol></details>)}
 </section>;
}
