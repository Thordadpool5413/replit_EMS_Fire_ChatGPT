import React,{useState} from 'react';
import type {SourceContext,SourceObservation} from '../../services/providerSourceContextCore';
import {publicSourceUrl} from '../../services/providerSourceContextCore';
import {productAccountPlans,type AccountProductFamily} from '../../services/productAccountQualification';
import {commercialActionText,commercialBandLabels} from '../../services/commercialTerritoryPlanning';
import {commercialPartyText} from '../../services/commercialPartyEvidence';
import {authorityLinkText} from '../../services/procurementAuthorityInventory';
import {useOpportunityClock} from '../../hooks/useOpportunityDay';

function Observations({title,rows}:{title:string;rows:readonly SourceObservation[]}){
 const [limit,setLimit]=useState(3);
 if(!rows.length)return null;
 return <details className="min-w-0 break-words"><summary>{title} ({rows.length})</summary>{rows.slice(0,limit).map(o=><article key={o.observationId} className="border-t py-2" data-product-observation={o.observationId}><p>{o.detail}</p><p className="text-xs">{o.limitation}</p><p>{o.source.label} · {o.source.date} {publicSourceUrl(o.source.url)&&<a href={publicSourceUrl(o.source.url)} target="_blank" rel="noreferrer">Original source</a>}</p></article>)}{rows.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+10)}>Show more</button>}</details>;
}
export function ProductAccountQualificationPanel({context,focus}:{context?:SourceContext;focus?:AccountProductFamily}){
 const {now}=useOpportunityClock(context?.commercialQualification?.map(q=>q.noticeEvidence?.deadlineAt)??[]);
 const plans=productAccountPlans(context,now);
 const [selected,setSelected]=useState<AccountProductFamily|''>('');
 const best=plans.find(p=>p.projects.some(x=>x.action.band==='respond'))??plans.find(p=>p.projects.some(x=>x.action.band==='develop'))??plans.find(p=>p.basis!=='exploratory')??plans.find(p=>p.workflowQuestions.some(q=>['agency-clinical','clinical-workflow','clinician-context'].includes(q.kind)))??plans.find(p=>p.hasResearch)??plans[0];
 const plan=plans.find(p=>p.family===(focus??selected))??best;
 if(!plan||!context)return null;
 return <section className="min-w-0 space-y-2 break-words rounded border p-3" aria-label="Product-specific account qualification" data-testid="product-account-qualification">
  <h3>Product-specific account qualification</h3>
  <p className="text-xs">Research and evaluation planning, not a sales forecast, clinical recommendation or evidence of purchase intent. No inferred installed quantities or product benefits.</p>
  {!focus&&<label>Product family <select value={plan.family} onChange={e=>setSelected(e.target.value as AccountProductFamily)}>{plans.map(p=><option key={p.family} value={p.family}>{p.label}</option>)}</select></label>}
  <div key={plan.family} data-product-family={plan.family} data-product-basis={plan.basis}>
   <h4>{plan.label}</h4><p><strong>Why this account:</strong> {plan.why}</p>
   <p><strong>Potential evaluation:</strong> {plan.candidate}. Confirm current authorized product, configuration, clinical requirements and availability before recommending a model.</p>
   <p><strong>Next appropriate action:</strong> {plan.nextAction}</p>
   <p><strong>Roles to confirm:</strong> {plan.roles}</p><p><strong>Workflow to verify:</strong> {plan.workflow}</p>
   {plan.projects.map(x=><details key={x.action.q.key} className="min-w-0 break-words" data-product-project={x.action.q.key}><summary>{commercialBandLabels[x.action.band]} · {x.action.q.projectId??'Unlinked lifecycle research'}</summary><p>{commercialActionText(x.action,now)}</p>
    {x.authorities.map(a=><p key={a.authorityId+'|'+a.recordId+'|'+a.role}>{authorityLinkText(a)} <a href={a.source.url} target="_blank" rel="noreferrer">Source</a></p>)}
    {x.parties.map((r,i)=><p key={i}>{commercialPartyText(r)} <a href={r.source.url} target="_blank" rel="noreferrer">Source</a></p>)}
    {x.lifecycle&&<p>Documented product stages: {x.lifecycle.scopes.filter(s=>s.category===plan.family).map(s=>s.documentedStages.join(', ')).join('; ')||'Not established'}. Verify unresolved lifecycle milestones independently.</p>}
    <ul>{x.gaps.map((g,i)=><li key={i}>{g}</li>)}</ul>
    <ul>{x.action.q.sources.filter(s=>publicSourceUrl(s.url)).map((s,i)=><li key={i}><a href={publicSourceUrl(s.url)} target="_blank" rel="noreferrer">{s.label} · {s.date}</a></li>)}</ul>
   </details>)}
   {!!plan.independentAuthorities.length&&<details data-testid="independent-product-authorities"><summary>Reviewed historical purchasing context ({plan.independentAuthorities.length})</summary><p>These product-scoped records do not establish a qualified equipment project, current delegation or current buying intent.</p>{plan.independentAuthorities.map(a=><p key={a.authorityId+'|'+a.recordId+'|'+a.role}>{authorityLinkText(a)} <a href={a.source.url} target="_blank" rel="noreferrer">Original source</a></p>)}</details>}
   {plan.historicalParties.map((r,i)=><p key={i}>{commercialPartyText(r)} <a href={r.source.url} target="_blank" rel="noreferrer">Source</a></p>)}
   <Observations title="Dated structured equipment" rows={plan.evidence.equipment}/><Observations title="Original documentary references" rows={plan.evidence.documents}/><Observations title="Related agency clinical measurements (not device effects)" rows={plan.evidence.clinical}/><Observations title="Reported clinical workflow (confirm current protocol)" rows={plan.evidence.protocolContext}/><Observations title="Independent operational context (not product demand)" rows={plan.evidence.operational}/><Observations title="Reported medical oversight (not purchasing delegation)" rows={plan.evidence.oversight}/><Observations title="Separate related clinician procedures or measures (not agency outcomes)" rows={(plan.evidence.clinicianContext??[]).map(r=>r.observation)}/>
   {!!plan.workflowQuestions.length&&<details data-testid="product-workflow-research" className="min-w-0 break-words"><summary>Evidence-linked workflow research ({plan.workflowQuestions.length})</summary><p className="text-xs">Use these questions to verify scope with the appropriate role; research is not a qualified purchase opportunity.</p>{plan.workflowQuestions.map(q=><article key={q.id} data-workflow-question={q.id} className="border-t py-2"><strong>{q.role}</strong><p>{q.question}</p><p className="text-xs">{q.limitations}</p>{q.sources.map(o=><details key={o.observationId} data-workflow-observation={o.observationId} className="min-w-0 break-words"><summary>{o.source.label} · {o.source.date}</summary><p>{o.detail}</p><p className="text-xs">{o.limitation}</p>{publicSourceUrl(o.source.url)&&<a href={publicSourceUrl(o.source.url)} target="_blank" rel="noreferrer">Original source</a>}</details>)}</article>)}</details>}
   {!!plan.evidenceGaps.length&&<details data-testid="product-evidence-closure"><summary>Evidence closure questions ({plan.evidenceGaps.length})</summary><p className="text-xs">Questions for verification only. Related records do not establish a common transaction or asset.</p><ol>{plan.evidenceGaps.map(g=><li key={g.id} className="py-1" data-gap={g.id}><strong>{g.role}:</strong> {g.question} <span className="text-xs">({g.sourceRecords.length} related observations; not proof of the missing field)</span></li>)}</ol></details>}
   {!!plan.gaps.length&&<details><summary>Other evidence still required ({plan.gaps.length})</summary><ul>{plan.gaps.map(g=><li key={g}>{g}</li>)}</ul></details>}
   {!!context.unavailable.length&&<p>Some source pathways are unavailable; missing observations are not negative findings.</p>}
   <p className="text-xs">Purchasing status evaluated {plan.asOf} UTC. Independent evidence is not an exact project relationship. Do not combine funding or quantities across records.</p>
  </div>
 </section>;
}
