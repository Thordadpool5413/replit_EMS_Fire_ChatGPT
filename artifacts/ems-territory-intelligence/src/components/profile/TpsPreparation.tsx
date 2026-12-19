import React,{useState} from 'react';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import {useOpportunityClock} from '../../hooks/useOpportunityDay';
import {useProviderSourceContext} from './useProviderSourceContext';
import {tpsPreparation,tpsServicePreparation,type TpsField} from '../../services/tpsPreparation';

export function TpsPreparation({record,add,hasAction}:{record:ProviderProfileRef;add:(field:TpsField,text:string)=>void;hasAction:boolean}){
 const query=useProviderSourceContext(record);
 const {now}=useOpportunityClock(query.data?.commercialQualification?.map(q=>q.noticeEvidence?.deadlineAt)??[]);
 const services=tpsServicePreparation(query.data,record);
 const plans=tpsPreparation(query.data,record,now);
 const [family,setFamily]=useState('');
 const plan=plans.find(p=>p.family===family);
 if(query.isPending)return <p role="status">Loading product research…</p>;
 if(query.isError)return <button type="button" onClick={()=>void query.refetch()}>Retry product research</button>;
 if(!plans.length)return <p>No matched product preparation available.</p>;
 return <div className="space-y-2 min-w-0 break-words" data-testid="tps-working-plan">
  <details className="border-b py-2" data-testid="tps-service-review">
   <summary>Verify service scope {services?'('+services.length+')':''}</summary>
   {!services?<p>Service classification unavailable for this account.</p>:!services.length?
    <p>No recognized designation reported. Confirm clinical levels and transport responsibilities with operations.</p>:
    services.map(o=><div className="space-y-2 py-2" key={o.id}>
     <p>{o.detail}</p><p>{o.limitation}</p><p className="text-xs break-all">{o.reference}</p>
     <p>{o.question}</p>
     <button type="button" className="workspace-button min-h-11" onClick={()=>add('hypothesis',o.draft)}>Add service question to working opportunity</button>
    </div>)}
  </details>
  <label>Product to prepare
   <select className="block w-full p-2 border rounded bg-transparent" value={plan?.family??''} onChange={e=>setFamily(e.target.value)}>
    <option value="">Choose a product</option>
    {plans.map(p=><option key={p.family} value={p.family}>{p.label}</option>)}
   </select>
  </label>
  {plan&&<div className="space-y-2" key={plan.family}>
   <p>{plan.why}</p><p>{plan.roles}</p>
   <button type="button" className="workspace-button" onClick={()=>add('stakeholders',plan.roles)}>Add roles to verify</button>
   {(plan.projects.length>0||plan.records.length>0)&&<details className="min-w-0 border-t py-2 [overflow-wrap:anywhere]" data-testid="tps-equipment-research">
    <summary>{plan.label} · Equipment and purchasing evidence ({plan.records.length} records, {plan.projects.length} assessments)</summary>
    <p>Records may overlap. Confirm current inventory, remaining funds and purchasing authority before planning a purchase.</p>
    {plan.projects.map((p,i)=><article key={i} className="space-y-2 border-t py-2">
     <h5>Purchasing assessment {i+1}</h5><p>{p.detail}</p>
     {p.limitations.map((v,j)=><p key={j}>{v}</p>)}
     {p.references.map((v,j)=><p className="text-xs" key={j}>{v}</p>)}
     <button type="button" className="workspace-button min-h-11" onClick={()=>add('hypothesis',[plan.label,'Who approves this replacement, what funding remains and when is the purchase decision due?',p.detail,...p.limitations,...p.references].join(' · '))}>Add purchasing question</button>
    </article>)}
    {plan.records.map(r=><article key={r.id} className="space-y-2 border-t py-2">
     <p>{r.detail}</p><p>{r.limitation}</p><p className="text-xs">{r.reference}</p>
     <button type="button" className="workspace-button min-h-11" onClick={()=>add('hypothesis',[plan.label,'What equipment is in use today and who owns the replacement decision?',r.detail,r.limitation,r.reference].join(' · '))}>Add equipment question</button>
    </article>)}
   </details>}
   {plan.questions.map((q,i)=><details key={i} className="border-t py-2">
    <summary>{q.role} · {q.question}</summary>
    <p>{q.limitation}</p>
    {q.references.map((r,j)=><p key={j} className="text-xs break-all">{r}</p>)}
    <button type="button" className="workspace-button" onClick={()=>add('hypothesis',[plan.label,q.role,q.question,q.limitation,...q.references].join(' · '))}>Add question to working opportunity</button>
   </details>)}
   <p>{plan.action}</p>
   {hasAction?<p>Keep or edit the existing action below. Clear it to use this suggestion.</p>:
    <button type="button" className="workspace-button" onClick={()=>add('nextAction',plan.action)}>Use proposed action</button>}
  </div>}
 </div>;
}
