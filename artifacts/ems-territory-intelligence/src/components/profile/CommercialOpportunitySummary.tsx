import React from 'react';
import {commercialReadinessText} from '../../services/commercialActionReadiness';
import {useOpportunityDay} from '../../hooks/useOpportunityDay';
import {commercialAction,commercialActionText,commercialBandLabels,commercialMotions} from '../../services/commercialTerritoryPlanning';
import {commercialLabels,qualificationText,type Qualification} from '../../services/opportunityQualification';
export function CommercialOpportunitySummary({items,showEmpty=true}:{items:readonly Qualification[];showEmpty?:boolean}){
 const day=useOpportunityDay();
 const visible=items.map(q=>q.asOf===day?q:{...q,outcome:q.outcome==='active-competitive'?'replacement-research' as const:q.outcome,freshness:q.checkedOn?'stale-check' as const:'not-checked' as const,deadline:undefined,noticeEvidence:undefined,remaining:q.remaining&&{...q.remaining,current:false},funding:q.funding&&{...q.funding,current:false},reason:q.outcome==='active-competitive'?'Cached official status is no longer current.':q.reason,nextAction:q.outcome==='active-competitive'?'Recheck the official notice and addenda before responding.':q.nextAction});
 if(!visible.length&&!showEmpty)return null;
 return <section className="min-w-0 space-y-2 break-words" aria-label="Commercial opportunity qualification" data-testid="commercial-opportunity-summary">
  <h3>Commercial opportunity qualification</h3>
  <p className="pr-muted">Research classifications, not sales forecasts. Current competitive status expires without an official same-day check. Missing evidence is not a negative finding.</p>
  {!items.length&&<p>No qualifying project or lifecycle observation linked. Start provider discovery; no current opportunity is established.</p>}
  {visible.map(q=><article key={q.key} className="rounded border p-2 space-y-1 min-w-0" data-outcome={q.outcome} data-opportunity-key={q.key}>
   <strong>{commercialLabels[q.outcome]}</strong><p>{q.category} · {q.projectId??'Unlinked lifecycle research'}</p>
   <p>{q.reason}</p>{q.outcome==='active-competitive'&&<p data-testid="response-readiness">{commercialReadinessText(q,day)}</p>}<p>Status evaluated {q.asOf} UTC · {q.checkedOn?'Official check '+q.checkedOn:'Official status not checked'}</p>
   <p><strong>Next action:</strong> {q.nextAction}</p><p><strong>{commercialBandLabels[commercialAction(q,day).band]}</strong> · {commercialMotions[commercialAction(q,day).motion]}</p><details><summary>Product and TPS preparation</summary><p>{commercialActionText(commercialAction(q,day))}</p></details>
   <details><summary>Timing, funding, quantity, authority and source evidence</summary><p>{qualificationText(q)}</p>
    <ul>{q.sources.map(s=><li key={s.url+'|'+s.date+'|'+s.label}><a className="pr-source-link" href={s.url} target="_blank" rel="noopener noreferrer">{s.label} · {s.date}</a></li>)}</ul>
   </details>
  </article>)}
 </section>;
}
