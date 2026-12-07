import React from 'react';
import {commercialReadinessText} from '../../services/commercialActionReadiness';
import {useOpportunityClock} from '../../hooks/useOpportunityDay';
import {commercialAction,commercialActionText,commercialBandLabels,commercialMotions} from '../../services/commercialTerritoryPlanning';
import {commercialLabels,qualificationText,type Qualification} from '../../services/opportunityQualification';
export function CommercialOpportunitySummary({items,showEmpty=true}:{items:readonly Qualification[];showEmpty?:boolean}){
 const {day,now}=useOpportunityClock(items.map(q=>q.noticeEvidence?.deadlineAt));
 const visible=items.map(q=>{
  const action=commercialAction(q,day,now),stale=q.asOf!==day;
  const view:Qualification=stale?{...q,freshness:q.checkedOn?'stale-check':'not-checked',deadline:undefined,noticeEvidence:undefined,remaining:q.remaining&&{...q.remaining,current:false},funding:q.funding&&{...q.funding,current:false}}:q;
  const current=action.outcome===q.outcome?view:{...view,outcome:action.outcome,reason:'Current competitive status requires rechecking.',nextAction:action.nextAction};
  return {q:current,action};
 });
 if(!visible.length&&!showEmpty)return null;
 return <section className="min-w-0 space-y-2 break-words" aria-label="Commercial opportunity qualification" data-testid="commercial-opportunity-summary">
  <h3>Commercial opportunity qualification</h3>
  <p className="pr-muted">Research classifications, not sales forecasts. Current competitive status expires without an official same-day check. Missing evidence is not a negative finding.</p>
  {!items.length&&<p>No qualifying project or lifecycle observation linked. Start provider discovery; no current opportunity is established.</p>}
  {visible.map(({q,action})=><article key={q.key} className="rounded border p-2 space-y-1 min-w-0" data-outcome={q.outcome} data-opportunity-key={q.key}>
   <strong>{commercialLabels[q.outcome]}</strong><p>{q.category} · {q.projectId??'Unlinked lifecycle research'}</p>
   <p>{q.reason}</p>{q.outcome==='active-competitive'&&<p data-testid="response-readiness">{commercialReadinessText(q,day,now)}</p>}<p>Status evaluated {q.asOf} UTC · {q.checkedOn?'Official check '+q.checkedOn:'Official status not checked'}</p>
   <p><strong>Next action:</strong> {q.nextAction}</p><p><strong>{commercialBandLabels[action.band]}</strong> · {commercialMotions[action.motion]}</p><details><summary>Product and TPS preparation</summary><p>{commercialActionText(action,now)}</p></details>
   <details><summary>Timing, funding, quantity, authority and source evidence</summary><p>{qualificationText(q)}</p>
    <ul>{q.sources.map(s=><li key={s.url+'|'+s.date+'|'+s.label}><a className="pr-source-link" href={s.url} target="_blank" rel="noopener noreferrer">{s.label} · {s.date}</a></li>)}</ul>
   </details>
  </article>)}
 </section>;
}
