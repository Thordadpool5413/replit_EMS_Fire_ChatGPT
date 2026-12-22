import {replacementEvidence, equipmentAssetScope, assetScopeLabels} from '../../services/equipmentAssetLifecycle';
import React from 'react';
import {useOpportunityClock} from '../../hooks/useOpportunityDay';
import type {ProviderEvidence,ProviderEquipmentEvidence} from '../../data/providerProfileEvidence';
import {buildCapitalProjects,capitalObservationFields,capitalProjectGaps} from '../../services/equipmentCapitalPlanning';
import {qualifyProviderOpportunities,exactProjectTransactions} from '../../services/opportunityQualification';
import {monitoredProcurements} from '../../services/procurementLifecycleMonitoring';
import {ProviderProcurementMonitor} from './ProviderProcurementMonitor';
import {LocalProcurementReview} from '../LocalProcurementReview';
import {localWatches} from '../../services/localProcurementContract';
import {watchMatchesEvidence} from '../../services/localProcurementResolution';
import {ProcurementAuthorityLifecycle} from './ProcurementAuthorityLifecycle';
import {providerAuthorityLinks} from '../../services/procurementAuthorityInventory';
import {reconcilePurchasingLifecycle} from '../../services/purchasingLifecycleResolution';
import {CommercialOpportunitySummary} from './CommercialOpportunitySummary';
import {ProviderSourceLink} from './ProviderSourceLink';
import {retainedMunicipalPurchasingRows} from '../../services/retainedMunicipalPurchasing';
import {RetainedMunicipalPurchasingEvidence} from './RetainedMunicipalPurchasingEvidence';

export function ProviderCapitalPlanning({evidence,rows=evidence?.equipment??[],category='all',showEmpty=true,onNavigate}:{evidence?:ProviderEvidence;rows?:readonly ProviderEquipmentEvidence[];category?:string;showEmpty?:boolean;onNavigate?:(section:'equipment'|'purchasing'|'medicare'|'deal_story')=>void}){
 const {day,now}=useOpportunityClock(rows.map(row=>row.assetContext?.capitalProject?.noticeDeadlineAt));
 const authorityLinks=providerAuthorityLinks(evidence).filter(l=>category==='all'||l.categories.includes(category));
 const lifecycle=reconcilePurchasingLifecycle(evidence,day).filter(p=>category==='all'||p.scopes.some(s=>s.category===category)||p.authorities.some(l=>l.categories.includes(category)));
 const localStates=evidence?[...new Set(localWatches.filter(w=>watchMatchesEvidence(w,evidence)).map(w=>w.state))]:[];
 const originalMunicipal=retainedMunicipalPurchasingRows(evidence);
 const projects=buildCapitalProjects(rows,day,now).filter(p=>category==='all'||p.scopes.some(s=>s.category===category));
 const qualified=qualifyProviderOpportunities(rows,day,now).filter(q=>category==='all'||q.category===category);
 const dated = rows.filter(row=>category==='all'||row.category===category)
  .map(row=>({row,...replacementEvidence(row)}))
  .filter(item=>item.dates.length||item.signals.length||item.serviceTerm||item.row.approvedOn||item.row.paidOn);
 if(!dated.length&&!projects.length&&!qualified.length&&!lifecycle.length&&!authorityLinks.length&&!showEmpty)return null;
 return <section className="pr-panel min-w-0 space-y-2 break-words" aria-label="Capital planning and purchase verification" data-testid="provider-capital-planning">
  <h2>Capital planning &amp; replacement verification</h2>
  <p className="pr-muted">Exact provider-linked project evidence. A proposal, approved package, grant or inventory is not a qualified opportunity. Package amounts and quantities are not summed across stages or equipment categories.</p>
  {dated.length>0&&<details>
   <summary>Purchase, service and replacement records ({dated.length})</summary>
   <p>Check the original event and equipment scope before estimating replacement timing. A warranty end date alone does not establish a replacement date.</p>
   {dated.map(({row,dates,signals,serviceTerm},i)=><article key={i} className="space-y-1 py-2">
    <h3>{row.model??row.category.toUpperCase()} · {assetScopeLabels[equipmentAssetScope(row)]}</h3>
    <p>{row.status} · {row.source.date}</p>
    {row.approvedOn&&<p>Approval · {row.approvedOn}</p>}
    {dates.map(d=><p key={d.label}>{d.label} · {d.date}</p>)}
    {row.paidOn&&<p>Payment · {row.paidOn}</p>}
    {serviceTerm&&<p>{serviceTerm}</p>}
    {signals.map((signal,j)=><p key={j}>{signal.label} · {signal.date} · {signal.note}</p>)}
    <ProviderSourceLink source={row.source}/>
   </article>)}
  </details>}
  {onNavigate && <div className="flex flex-wrap gap-3">
   {([['equipment','Equipment'],['purchasing','Purchasing & funding'],['medicare','Financial intelligence'],['deal_story','Opportunity review']] as const).map(([section,label])=>
    <button type="button" key={section} className="pr-source-link min-h-11" onClick={()=>onNavigate(section)}>{label}</button>)}
  </div>}
  <CommercialOpportunitySummary items={qualified} showEmpty={showEmpty} projectRecords={rows}/>
  <ProcurementAuthorityLifecycle links={authorityLinks} projects={lifecycle}/>
  {evidence&&localStates.map(state=><details key={state}><summary>Direct local purchasing source verification</summary><LocalProcurementReview state={state} evidence={evidence}/></details>)}
  {evidence&&<details><summary>Recurring source monitoring</summary>{monitoredProcurements.some(b=>b.providerKey===evidence.registryKey)?<ProviderProcurementMonitor providerKey={evidence.registryKey}/>:<p>No exact recurring source reference is registered for this provider. Monitoring coverage is incomplete.</p>}</details>}
  {!projects.length&&<p>No linked capital project established. Current replacement need, purchasing window and authority require discovery; missing records do not prove no opportunity.</p>}
  {projects.map(p=><article className="pr-source-tile space-y-2" key={p.projectId} data-project-id={p.projectId} data-project-state={p.state}>
   <h3>{p.label}</h3><p>{p.projectId} · Status evaluated {p.asOf} UTC</p>
   <p>{p.replacementDocumented?'Documented replacement scope':'Equipment acquisition / replacement intent not established'}</p>
   <ul>{p.scopes.map(s=><li key={s.category}>{s.category} · {s.label}</li>)}</ul>
   <p><strong>Next action:</strong> {p.nextAction}</p>
   <details><summary>Source timeline and purchasing evidence ({p.observations.length})</summary>
   <ol>{p.observations.map((o,i)=><li key={o.project.sourceRecordId+':'+o.equipment.category+':'+i} className="space-y-1 border-t py-2">
    <strong>{o.project.eventOn} · {o.project.stage} · {o.project.relationship}</strong><p>{o.equipment.details}</p>
    <dl className="pr-evidence-fields">{capitalObservationFields(o).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <p className="pr-muted">Source record: {o.project.sourceRecordId}</p><ProviderSourceLink source={o.equipment.source}/>
   </li>)}</ol></details>
   {exactProjectTransactions(evidence,p.projectId).length>0&&<details><summary>Exact transaction-linked funding and procurement records</summary><p className="pr-muted">Amounts are individual reported stages, not additive totals or available balances. Payment is not receipt.</p><ul>{exactProjectTransactions(evidence,p.projectId).map((r,i)=><li key={i}><strong>{r.title} · {r.status}</strong><p>{r.amount===undefined?'Amount not stated':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(r.amount)} · {r.source.date}</p><ProviderSourceLink source={r.source}/></li>)}</ul></details>}
   <RetainedMunicipalPurchasingEvidence rows={originalMunicipal.filter(row=>row.linkedProjectId===p.projectId)}/>
   <details><summary>Unresolved purchasing questions</summary><ul>{capitalProjectGaps(p).map(g=><li key={g}>{g}</li>)}</ul></details>
  </article>)}
 </section>;
}
