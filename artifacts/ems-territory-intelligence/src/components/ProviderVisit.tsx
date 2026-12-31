import {VisitResearch} from './AccountResearch';
import {VisitCheck} from './VisitCheck';
import {useState} from 'react';
import {visitPlanText,type VisitPlan} from '../services/providerVisitPlan';

function Citation({source}:{source:NonNullable<VisitPlan['context']>['source']}){
 return <a href={source.url} target="_blank" rel="noreferrer">{source.label} · {source.date}</a>;
}

export function ProviderVisit({plan,partial}:{plan:VisitPlan;partial:boolean}){
 const [copy,setCopy]=useState<'idle'|'done'|'manual'>('idle');
 const text=()=>[partial?'Partial record. Some sources could not be loaded.':'',visitPlanText(plan)].filter(Boolean).join('\n');
 async function copyPlan(){
  try{await navigator.clipboard.writeText(text());setCopy('done');}
  catch{setCopy('manual');}
 }
 const c=plan.contact;
 return <section className="visit-plan" data-testid="visit-plan" aria-label={'Visit plan for '+plan.name}>
  <div className="visit-intro">
   <div className="visit-row"><h4>Before the visit</h4>
    <button type="button" onClick={copyPlan}>{copy==='done'?'Copied':'Copy brief'}</button></div>
   <div aria-live="polite">{copy==='manual'&&<label>Copy the brief from here
     <textarea readOnly value={text()} onFocus={e=>e.target.select()} rows={5}/></label>}</div>
   {partial&&<p role="status">Some sources are unavailable. Treat missing details as open questions.</p>}
   <p className="visit-contact">Ask for <strong>{plan.who}</strong></p>
   {c&&<p className="visit-number">
    <a href={'tel:+1'+c.phone}>{c.phone.replace(/(\d{3})(\d{3})(\d{4})/,'($1) $2-$3')}</a>
    {' · '}{c.name} · {c.role} · <Citation source={c.source}/>
   </p>}
   <p className="visit-label">{plan.start}</p>
   <p className="visit-question">{plan.ask}</p>
   {plan.context&&<p className="visit-source">{plan.context.text} · <Citation source={plan.context.source}/></p>}
   {plan.nextQuestion&&<p className="visit-next"><strong>Follow up</strong> {plan.nextQuestion}</p>}
  </div>
  <div className="visit-topics">
   {plan.topics.map(t=><details key={t.label}>
    <summary><span>{t.label}</span><small className={t.records.length?'visit-reported':''}>{t.status}</small></summary>
    {t.records.map((r,i)=><div className="visit-item" key={i}><p>{r.text}</p><Citation source={r.source}/></div>)}
    <p className="visit-ask">{t.ask}</p>
   </details>)}
  </div>
  <VisitResearch key={plan.route} plan={plan}/>
  <VisitCheck key={"check"+plan.route} plan={plan}/>
  <p className="visit-note">Open a topic for the evidence and the next question. Confirm what is in use today. A warranty end or a grant does not set a replacement date.</p>
 </section>;
}
