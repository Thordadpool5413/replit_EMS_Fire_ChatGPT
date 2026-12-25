import {sameProvider} from '../../services/providerSourceContextCore';
import {ProviderFieldChecks} from './ProviderFieldChecks';
import {accountEvidenceReview} from '../../services/accountEvidenceReview';
import React,{useState} from 'react';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import {useOpportunityClock} from '../../hooks/useOpportunityDay';
import {useProviderSourceContext} from './useProviderSourceContext';
import {missingPaymentHistory,tpsPreparation,tpsServicePreparation,type TpsField} from '../../services/tpsPreparation';

export function TpsPreparation({record,add,hasAction}:{record:ProviderProfileRef;add:(field:TpsField,text:string)=>void;hasAction:boolean}){
 const query=useProviderSourceContext(record);
 const {now}=useOpportunityClock(query.data?.commercialQualification?.map(q=>q.noticeEvidence?.deadlineAt)??[]);
 const [term,setTerm]=useState(''),[limit,setLimit]=useState(8);
 const events=accountEvidenceReview(query.data,record);
 const [topic,setTopic]=useState('');
 const topics=[...new Set(events.map(e=>e.label))].sort();
 const visible=events.filter(e=>(!topic||e.label===topic)&&e.draft.toLowerCase().includes(term.trim().toLowerCase()));
 const call=query.data&&sameProvider(query.data.provider.ref,record)?query.data.callPrep:undefined;
 const services=tpsServicePreparation(query.data,record);
 const plans=tpsPreparation(query.data,record,now);
 const [family,setFamily]=useState('');
 const plan=plans.find(p=>p.family===family);
 if(query.isPending)return <p role="status">Loading product research…</p>;
 if(query.isError)return <button type="button" onClick={()=>void query.refetch()}>Retry product research</button>;
 return <div className="space-y-2 min-w-0 break-words" data-testid="tps-working-plan">
  {call&&<section data-testid="tps-call-review" className="min-w-0 space-y-2 border-b py-2">
   <h3 className="font-semibold">Next call · {call.title}</h3>
   <p>{call.reason}</p>
   <p>Ask for · {call.role}</p>
   <p>{call.ask}</p>
   <p>Request · {call.request}</p>
   <button type="button" className="workspace-button min-h-11" onClick={()=>add('hypothesis',
    ['Unconfirmed question for '+call.role,call.ask,'Request '+call.request].join(' · '))}>Add call question to TPS</button>
  </section>}
  {missingPaymentHistory(query.data,record).map(item=><div key={item.npi} className="border-b py-2">
   <p>{item.question}</p>
   <button type="button" className="workspace-button min-h-11" onClick={()=>add('hypothesis',item.question)}>Add billing question to TPS</button>
  </div>)}
  <ProviderFieldChecks context={query.data} record={record} add={text=>add('hypothesis',text)}/>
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
  {plans.length?<label>Product to prepare
   <select className="block w-full p-2 border rounded bg-transparent" value={plan?.family??''} onChange={e=>setFamily(e.target.value)}>
    <option value="">Choose a product</option>
    {plans.map(p=><option key={p.family} value={p.family}>{p.label}</option>)}
   </select>
  </label>:<p>No matched product preparation available.</p>}
  {!!events.length&&<details data-testid="tps-account-events" className="min-w-0 border-b py-2 [overflow-wrap:anywhere]">
   <summary>Provider evidence for account planning ({events.length})</summary>
   <p>Check the reporting period and organization. Billing records can cover a different operator. Events can overlap. An award is not an available balance, and a proposal does not confirm installation.</p>
   <label className="block">Review by topic<select className="block w-full min-h-11 border rounded bg-transparent" value={topic} onChange={e=>{setTopic(e.target.value);setLimit(8)}}><option value="">All topics ({events.length})</option>{topics.map(t=><option key={t} value={t}>{t} ({events.filter(e=>e.label===t).length})</option>)}</select></label>
   <label>Find a record<input className="block w-full min-h-11 border rounded bg-transparent" type="search" value={term} onChange={e=>{setTerm(e.target.value);setLimit(8)}} placeholder="Measure, payer, model, date or record ID"/></label>
   <div className="flex flex-wrap items-center justify-between gap-2">
    <p role="status">{visible.length} matching records</p>
    {(term||topic)&&<button type="button" className="workspace-button min-h-11" onClick={()=>{setTerm('');setTopic('');setLimit(8)}}>Clear filters</button>}
   </div>
   {visible.slice(0,limit).map(({observation:o,label,action,reference,draft})=><article key={o.observationId} className="space-y-2 py-2 border-t">
    <strong>{label} · {o.source.date}</strong>
    {o.scope==='station'&&<p>Archived site record. Current operator and equipment assignments require confirmation.</p>}<p>{o.detail}</p><p>{o.limitation}</p>
    <p>{reference}</p><p>{action}</p><p>{o.question}</p>
    <button type="button" className="workspace-button min-h-11" onClick={()=>add('hypothesis',draft)}>Add account evidence to working opportunity</button>
   </article>)}
   {visible.length>limit&&<button type="button" className="workspace-button min-h-11" onClick={()=>setLimit(n=>n+8)}>Show more records</button>}
  </details>}

  {plan&&<div className="space-y-2" key={plan.family}>
   <p>{plan.why}</p><p>{plan.roles}</p>
   <button type="button" className="workspace-button" onClick={()=>add('stakeholders',plan.roles)}>Add roles to verify</button>
   {!!plan.historical.length&&<details className="min-w-0 border-t py-2 [overflow-wrap:anywhere]">
    <summary>Historical product roles to confirm ({plan.historical.length})</summary>
    <p>Check current responsibilities separately for each project.</p>
    {plan.historical.map(v=><div key={v}><p>{v}</p>
     <button type="button" className="workspace-button min-h-11" onClick={()=>add('stakeholders',[plan.label,'Verify historical role',v].join(' · '))}>Add role to verify</button></div>)}
   </details>}
   {(plan.projects.length>0||plan.records.length>0)&&<details className="min-w-0 border-t py-2 [overflow-wrap:anywhere]" data-testid="tps-equipment-research">
    <summary>{plan.label} · Equipment and purchasing evidence ({plan.records.length} records, {plan.projects.length} assessments)</summary>
    <p>Records may overlap. Confirm current inventory, remaining funds and purchasing authority before planning a purchase.</p>
    {plan.projects.map((p,i)=><article key={i} className="space-y-2 border-t py-2">
     <h5>Purchasing assessment {i+1}</h5><p>{p.detail}</p>
     {!!p.stages.length&&<p>Documented product stages · {p.stages.join(', ')}</p>}
     {p.stakeholders.map(v=><div key={v}><p>{v}</p>
      <button type="button" className="workspace-button min-h-11" onClick={()=>add('stakeholders',[plan.label,'Confirm current project responsibility',v].join(' · '))}>Add project role to verify</button></div>)}
     {p.limitations.map((v,j)=><p key={j}>{v}</p>)}
     {p.references.map((v,j)=><p className="text-xs" key={j}>{v}</p>)}
     <button type="button" className="workspace-button min-h-11" onClick={()=>add('hypothesis',[plan.label,'Who approves this replacement, what funding remains and when is the purchase decision due?',p.detail,...p.stages,...p.limitations,...p.references].join(' · '))}>Add purchasing question</button>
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
