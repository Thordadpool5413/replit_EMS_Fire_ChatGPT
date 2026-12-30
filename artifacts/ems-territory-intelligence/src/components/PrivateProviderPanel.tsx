import {ProviderVisit} from './ProviderVisit';
import {oversightByRole} from '../services/oversightReview';
import {fieldCoverage,sourceFields,type History,type Register,type ReviewRow,type Panel,type Core} from '../services/privateProviderPanel';

export function ProviderChecks({panel:p}:{panel:Panel}){
 return <>
  {p.visit&&<ProviderVisit key={p.visit.route} plan={p.visit} partial={p.issues.length>0}/>}
  {!!p.checks?.length&&<section data-testid="provider-verification" className="prf-checks rounded-lg border border-slate-200 bg-white p-3">
   <h4 className="font-bold">What to confirm with this provider</h4>
   <p className="text-sm text-slate-600">Check the date and scope with the agency. Questions don’t count toward coverage.</p>
   {p.checks.map((c,i)=><details key={i} open={i===0} className="mt-2 border-t pt-2">
    <summary className="cursor-pointer font-semibold">{c.topic} · {c.topic==='Station review'?'Unconfirmed':c.source.date}
     {c.topic==='Equipment'&&c.value.includes(' · ')&&' · '+c.value.split(' · ')[0]}
     {c.topic==='Clinical outcome'&&' · '+c.value.split(' · ')[1]}
     {c.topic==='Medical oversight'&&' · '+c.value.split(' · ')[0]}
    </summary>
    <p className="my-2 border-l-4 border-teal-700 pl-2 font-medium">{c.question}</p>
    <p className="mt-1">{c.value}</p>
    <a className="text-sm underline" href={c.source.url} target="_blank" rel="noopener noreferrer">{c.source.label} · {c.source.date}</a>
   </details>)}
  </section>}</>;
}

export type Context={register:Register;core:Core[];reviews:ReviewRow[]|null};
export function PrivateProviderPanel({panel:p,history:h,context,publicOnly=false}:{panel:Panel;history:History;context:Context;publicOnly?:boolean}){
 const {source,blocked,values}=sourceFields(p,h,context.core);
 const score=fieldCoverage(context.register,source,blocked,context.reviews);
 const s=p.service,follow=p.review?.followUp;
 const evidence=p.detail?.evidence;
 const percent=(n:number)=>score.total?Math.round(1000*n/score.total)/10+'%':'Unknown';
 const heldNames=new Set(evidence?.medicalOversight?.filter(r=>p.heldRoles?.includes(r.id)).map(r=>r.person.name));
 const reports=p.detail?.facts.filter(f=>!(f.kind==='people'&&heldNames.has(f.value))&&['license','quality','people','operations','equipment','procurement','claims'].includes(f.kind))??[];
 const missing=[...p.issues,...Object.entries(h).filter(([,v])=>typeof v==='object'&&v?.status==='rejected').map(([k])=>k)];
 return <div className="space-y-3 break-words">
  {!publicOnly&&<ProviderChecks panel={p}/>}
  <section className="rounded-lg bg-teal-50 p-3">
   <h4 className="font-bold">Field coverage · {score.supported} of {score.total} ({percent(score.supported)})</h4>
   <p>{publicOnly?'Source documentation only':score.confirmed===null?'TM history unavailable':score.confirmed+' TM confirmed ('+percent(score.confirmed)+')'} · {score.disputed} disputed fields</p>
   <p>This checklist counts each documented field once, including optional and historical fields. Values may refer to different records. Check the original observation for paired counts, dates and ownership.</p>
   {!!missing.length&&<p role="status">Partial evidence · unavailable sources include {missing.join(', ')}</p>}
   {!!p.depth?.length&&<details className="my-3" data-testid="scoped-source-facts">
    <summary className="cursor-pointer font-semibold">Dated sources and what they cover ({p.depth.length})</summary>
    <p>Historical sites and awards can guide a conversation. Verify current station assignments, staffing and purchasing authority with the agency. Each field counts once.</p>
    {p.depth.map((d,i)=><article key={i} className="py-2 border-t break-words">
     <strong>{context.register.topics[d.key.split('.')[0]]} · {d.key==='operations.service'?'Reported fire capabilities':d.key==='operations.staffing'?'Department staffing':d.key==='purchasing.leader'?'Decision body':context.register.labels[d.key.split('.')[1]]}</strong>
     <p>{d.value} · {d.scope}</p>
     <a className="underline text-sm" target="_blank" rel="noopener noreferrer" href={d.source.url}>{d.source.label} · {d.source.date}</a>
    </article>)}
   </details>}
   <details><summary className="cursor-pointer font-semibold">Review fields and gaps</summary>
    {score.groups.map(g=><details key={g.topic}><summary className="cursor-pointer">{g.title} · {g.fields.filter(f=>f.status==='Gap').length} gaps</summary>
     {g.fields.map(f=><p key={f.key}>{f.key==='operations.service'?'Service designation or reported fire capability':f.key==='fleet.purchased'?'Purchase date or year':f.key==='operations.staffing'?'Department staffing':f.key==='purchasing.leader'?'Decision body or lead':f.label} · {f.status}{f.separateDispute?' · A separate report is disputed':''}
      {f.status==='Source reported'&&<span className="block text-xs">{[...(values.get(f.key)??[])].join(' · ')}</span>}</p>)}</details>)}
   </details>
  </section>
  {!!p.comparisons.length&&<section>
   <h4 className="font-bold">Regional identity review</h4>
   {p.comparisons.map(c=><p key={c.key}>{c.key} · {c.disposition}</p>)}
   <p>Ask the roster issuer for a dated agency crosswalk. A directory target alone does not establish common ownership.</p>
  </section>}
  {s&&<section>
   <h4 className="font-bold">Operating scope · {p.review?.label??'Review roster'}</h4>
   <p>{s.conflictingMedicalScope?'Conflicting service reports. Confirm the current operating authorization.':
    'Reported care level · '+(s.clinical.join(', ')||'Unknown')+' · Transport · '+(s.transport.join(', ')||'Unknown')}</p>
   {follow&&<div className="border-l-4 border-teal-700 pl-2 my-2"><strong>{follow.title}</strong><p>{follow.question}</p><p>{follow.planning}</p></div>}
   <details><summary className="cursor-pointer">Licensing and billing evidence</summary>
    {s.observations.map((o,i)=><p key={i} className="my-2">{[o.source,o.date,o.original,o.credentialId,o.credentialStatus,o.issued&&'Issued '+o.issued,o.expires&&'Expires '+o.expires].filter(Boolean).join(' · ')}</p>)}
    {p.review?.basis.map((line,i)=><p key={i}>{line}</p>)}
    <p>Historical codes are scoped to the billing NPI. They cannot establish the current operator or transport authority.</p>
   </details>
  </section>}
  {p.record?.credentials.map((r,i)=><p key={'credential'+i}>{r.organization} · {r.scope} · {r.credential} · {r.classification} · observed {p.credentialDate}</p>)}
  {p.record?.enrollments.map((r,i)=><p key={'enrollment'+i}>CMS enrollment · {r.organization} · NPI {r.npi} · {r.enrollmentId} · {r.enrollmentState} · {p.enrollmentDate}</p>)}
  <details><summary className="cursor-pointer font-bold">Funding records ({evidence?.funding?.length??0})</summary>
   <p>Check with finance whether funds were spent and equipment delivered. Related records may overlap.</p>
   {evidence?.funding?.map((a,i)=><article className="border-t py-2" key={i}>
    <strong>{a.title} · {a.status}</strong>
    <p>{[a.recipient,a.awardCode,a.awardedOn,a.fiscalYear&&'FY '+a.fiscalYear,a.amount!=null?a.amount.toLocaleString('en-US',{style:'currency',currency:'USD'}):'Amount unavailable',a.amountBasis,a.fundingStatus,a.spendBy&&'Spend by '+a.spendBy].filter(Boolean).join(' · ')}</p>
    <p>{a.basis} · {a.source.label} · {a.source.date}</p>
    {!!a.supersededBy?.length&&<p>Superseded · excluded from coverage</p>}
   </article>)}
  </details>
  <details><summary className="cursor-pointer font-bold">Medical oversight ({evidence?.medicalOversight?.length??0})</summary>
   {oversightByRole(evidence?.medicalOversight).map(m=><article key={m.id} className="border-t py-2">
    <strong>{p.heldRoles?.includes(m.id)&&'Service identity disputed · '}{m.role} · {m.person.name}</strong><p>{m.person.license} {m.person.npi&&' · Physician NPI '+m.person.npi}</p>
    <p>{m.scope}</p><p>{m.source.label} · {m.source.date} · Observed {m.observedOn} {m.reportedEffectiveOn&&' · Effective '+m.reportedEffectiveOn}</p>
    {m.corroboration.map((c,i)=><p key={i}>{c.label} · {c.date}</p>)}
   </article>)}
   <p>Confirm who oversees this service today and which bases the appointment covers.</p>
  </details>
  {!!reports.length&&<details><summary className="cursor-pointer font-bold">Other reported facts ({reports.length})</summary>
   {reports.map((f,i)=><article className="py-2 border-t" key={i}><strong>{f.label} · {f.value}</strong><p>{f.note}</p><p>{f.source}</p></article>)}
  </details>}
 </div>;
}
