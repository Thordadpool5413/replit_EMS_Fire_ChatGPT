import React from 'react';
import type {ProviderCallPlan} from '../../services/providerCallPrep';
import {retainedMedicaidSource} from '../../services/retainedOrganizationBilling';
import {publicSourceUrl} from '../../services/providerSourceContextCore';

const dollars=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const link='pr-source-link inline-flex min-h-11 items-center break-words font-semibold';

function Source({label,date,url}:{label:string;date?:string|null;url:string}){
 const href=publicSourceUrl(url);
 const text=[label,date].filter(Boolean).join(' · ');
 return href?<a className={link} href={href} target="_blank" rel="noreferrer">{text}</a>:<span>{text}</span>;
}

export function ProviderCallPrep({plan}:{plan:ProviderCallPlan}){
 const {contact,oversight,billing,reports,rescue,award,clinical,documents,assetSource}=plan;
 const raw=contact?.phone?.trim();
 const dial=raw&&/^\+?[\d. ()-]+$/.test(raw)?raw.replace(/[^+\d]/g,''):'';
 return <article className="pr-source-tile min-w-0 space-y-2 break-words text-sm" data-testid="account-call-prep" aria-label="Next account call">
   <h3 className="font-semibold">Next call · {plan.title}</h3>
   <p><strong>Ask for</strong> · {plan.role}</p>
   {contact&&<p>{contact.name} · {contact.role} · {/^(?:\+?1)?\d{10}$/.test(dial)?
    <a className={link} href={'tel:'+dial}>{raw}</a>:raw} <span className="pr-muted">Listed {contact.date}</span></p>}
   <p>{plan.reason}</p>
   {!!billing.length&&<p className="pr-muted">Billing units do not establish patient counts, current staffing or which agency transported patients.</p>}
   {!!documents.length&&<p className="pr-muted">A funding or contract reference alone cannot establish delivery, ownership or installed equipment.</p>}
   <p className="font-semibold">{plan.ask}</p>
   <p><strong>Request</strong> · {plan.request}</p>
   <details className="min-w-0">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">Review supporting records and dates</summary>
    <div className="space-y-3">
     {contact&&<p>Directory entry · <Source {...contact}/> · Confirm the role and purchasing authority separately.</p>}
     {oversight&&<p>{oversight.role} · {oversight.name} · <Source label="Oversight record" {...oversight}/></p>}
     {reports.map((o,i)=><p key={i}>{o.original} {o.credentialId&&<> · Credential {o.credentialId}</>} · <Source label={o.source} url={o.url} date={o.date}/></p>)}
     {billing.map(g=><div className="min-w-0" key={g.npi+'/'+g.year}>
      <strong>{g.name}</strong> · NPI {g.npi} · {g.linked?'Linked billing organization':'Registry billing identity'}
      {g.alternate&&<p>Other name in billing directory · {g.alternate}</p>}
      <p><Source label="CMS Medicare Part B" date={String(g.year)} url={g.url}/> · {[
        g.ALS>0?'ALS '+g.ALS.toLocaleString('en-US'):'',g.BLS>0?'BLS '+g.BLS.toLocaleString('en-US'):''
       ].filter(Boolean).join(' · ')} billed service units · {g.codes.join(', ')}</p>
      {g.other.map(r=><p key={r.code+'/'+r.place}>Separate {r.code==='A0434'?'specialty care transport':'air transport'} billing · {r.code} · Place of service {r.place} · {r.units.toLocaleString('en-US')} service units</p>)}
      {!!g.medicaid.length&&<p>Medicaid payment years for this NPI · {g.medicaid.join(', ')}</p>}
      {g.paid&&<p><Source label="HHS Medicaid" date={g.paid.year} url={retainedMedicaidSource}/> · {g.paid.lines.toLocaleString('en-US')} published transport and mileage claim lines · {dollars.format(g.paid.cents/100)} paid to this billing identity. Small cells may be suppressed.</p>}
     </div>)}
     {rescue&&<p>{rescue.count.toLocaleString('en-US')} rescue and EMS incident reports · {rescue.period} · <Source {...rescue.source}/> · NFIRS participation varies.</p>}
     {award&&<div><strong>{award.title}</strong> · {award.id} · {award.date} · {award.status}
       <p>{award.recipient} {award.amount!=null&&dollars.format(award.amount)} · {award.basis}</p>
       <Source {...award.source}/><p>Confirm use of funds and any available balance.</p></div>}
     {clinical&&<div><strong>Reported {clinical.kind} · {clinical.measure}</strong> · {clinical.value} · {clinical.period}
      <p>{clinical.cohort}</p><Source {...clinical.source}/>
      {!!clinical.missing.length&&<p>Verify {clinical.missing.join(', ')}</p>}
      <p>Request separately reported pediatric cases and the eligible population.</p></div>}
     {assetSource&&<p>Equipment record · <Source {...assetSource}/></p>}
     {documents.map(d=><div key={d.key}>
      <strong>{d.products.join(' / ')}</strong> · {d.title} · {d.status} · {d.date}
      {d.recipient&&<p>Listed recipient · {d.recipient}</p>}
      {d.supplier&&<p>Listed supplier · {d.supplier}</p>}
      {d.award&&<p>Record · {d.award}</p>}
      {d.amount!=null&&<p>{dollars.format(d.amount)} · {d.amountBasis}</p>}
      <p>{d.question}</p><p>Request · {d.request}</p>
      <Source {...d.source}/>
     </div>)}
    </div>
   </details>
 </article>;
}
