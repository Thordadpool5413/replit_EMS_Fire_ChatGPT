import {useQuery} from '@tanstack/react-query';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {readSourceHistory} from '../services/privateSourceHistory';
import {providerPanel} from '../services/privateProviderPanel';
import {register} from '../services/providerReviewRegister';
import {formatProviderMetric} from '../services/providerCardIntelligence';
import {clinicalCounts} from '../services/clinicalCounts';
import {oversightByRole} from '../services/oversightReview';
import {PrivateProviderPanel,ProviderChecks} from './PrivateProviderPanel';
import {HistoryView} from './PrivateSourceReview';

// These loaders read published editions only. There are no member or review requests.
export function ProviderEvidenceSummary({record}:{record:ProviderProfileRef}){
 const result=useQuery({
   queryKey:['atlas-directory-evidence',record.state,record.source,record.id],
   queryFn:async({signal})=>{
     const history=await readSourceHistory(record,signal);
     signal.throwIfAborted();
     const panel=await providerPanel(record,history);
     return {history,panel};
   },
   retry:1,staleTime:300000
 });
 if(!result.data)return result.isError?
  <p role="status">Directory evidence unavailable. <button type="button" className="underline" onClick={()=>void result.refetch()}>Try again</button></p>:
  <p role="status">Loading registry and operating history…</p>;
 const {history,panel}=result.data;
 const d=panel.detail, e=d?.evidence, s=panel.service;
 const designation=[...(s?.clinical??[]),...(s?.transport??[])].join(' · ');
 const grants=e?.funding?.filter(a=>a.status==='Awarded'&&!a.supersededBy?.length)??[];
 const facts=d?.facts.filter(row=>row.kind==='stations'||row.kind==='staff')??[];
 return <section className="prf-section break-words" aria-label="Linked registry evidence">
  <h3>What the sources report</h3>
  <p className="font-semibold">{s?.conflictingMedicalScope?'Care level disputed. Check the current roster.':designation||'Confirm current care level and transport status.'}</p>
  <ProviderChecks panel={panel}/>
  {facts.map((row,i)=><p key={i}>{row.label} · <strong>{row.value}</strong> <small>{row.source}</small></p>)}
  {grants.slice(0,3).map((g,i)=><p key={i}>{g.fiscalYear?'FY '+g.fiscalYear+' · ':g.awardedOn} {g.title}
   {g.amount!=null&&<strong> · {g.amount.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2})}</strong>} · {g.source.label}</p>)}
  {grants.length>0&&<small>Historical funding. Check delivery and ownership with the agency.</small>}
  {oversightByRole(e?.medicalOversight).map(m=><p key={m.id}>{panel.heldRoles.includes(m.id)&&<strong>Service identity disputed · </strong>}{m.role} · {m.person.name} · {m.scope} · observed {m.observedOn}</p>)}
  {e?.quality?.map((q,i)=>{
    const o=q.clinicalObservation;
    if(!o||o.scope!=='provider')return null;
    return <p key={i}><strong>{q.label} · {formatProviderMetric(q)}</strong> · {q.reportingPeriod??'Period unavailable'} · {o.cohort} · {clinicalCounts(o)} · {q.source.label}</p>;
  })}
  {e?.equipment?.map((a,i)=><p key={i}>{[a.category,a.manufacturer||a.brand,a.model,a.status,a.quantity!=null?'Quantity '+a.quantity:'',a.owner&&'Owner '+a.owner,a.lastPurchasedOn&&'Purchased '+a.lastPurchasedOn,a.warrantyEnds&&'Warranty ends '+a.warrantyEnds,a.serviceEnds&&'Service ends '+a.serviceEnds,a.source.label,a.source.date].filter(Boolean).join(' · ')}</p>)}
  {e?.equipment?.map((a,i)=>{
    const project=a.assetContext?.capitalProject;
    if(project?.relationship!=='exact-project'||!project.sourceRecordId||!project.eventOn)return null;
    return <p key={'project-'+i}><strong>{project.sourceRecordId} · {project.eventOn} · {project.stage}</strong>
      {project.incumbentManufacturer&&<> · Reported incumbent {project.incumbentManufacturer} {project.incumbentModel}</>}
      {project.authority&&<> · Listed authority {project.authority}</>}
      {project.projectContact&&<> · Project contact {project.projectContact}</>}
      {project.limitation&&<small className="block">{project.limitation}</small>}
    </p>;
  })}
  {e?.procurement?.map(a=><p key={a.evidenceId}>{a.title} · {a.status} · {a.eventDate} · {a.amountBasis} {a.amount.toLocaleString('en-US',{style:'currency',currency:'USD'})} · {a.supplier||'Supplier unreported'}</p>)}
  {history.npi&&<p>Billing NPI {history.npi} · {history.scope.status!=='fulfilled'||!history.scope.value?'Attribution unresolved':history.scope.value.shared?'Shared billing identity':'One retained profile'}</p>}
  <details className="mt-2">
   <summary className="cursor-pointer font-semibold">Check all 91 fields, original sources and payer periods</summary>
   <PrivateProviderPanel publicOnly history={history} panel={panel} context={{register,reviews:null,core:[]}}/>
   <HistoryView history={history}/>
  </details>
 </section>;
}
