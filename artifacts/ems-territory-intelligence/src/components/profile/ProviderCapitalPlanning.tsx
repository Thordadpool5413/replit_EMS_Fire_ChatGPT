import type {ProviderEquipmentEvidence} from '../../data/providerProfileEvidence';
import {buildCapitalProjects,capitalObservationFields,capitalProjectGaps} from '../../services/equipmentCapitalPlanning';
import {qualifyProviderOpportunities} from '../../services/opportunityQualification';
import {CommercialOpportunitySummary} from './CommercialOpportunitySummary';
import {ProviderSourceLink} from './ProviderSourceLink';

export function ProviderCapitalPlanning({rows=[],category='all',showEmpty=true}:{rows?:readonly ProviderEquipmentEvidence[];category?:string;showEmpty?:boolean}){
 const projects=buildCapitalProjects(rows).filter(p=>category==='all'||p.scopes.some(s=>s.category===category));
 const qualified=qualifyProviderOpportunities(rows).filter(q=>category==='all'||q.category===category);
 if(!projects.length&&!qualified.length&&!showEmpty)return null;
 return <section className="pr-panel min-w-0 space-y-2 break-words" aria-label="Capital planning and purchase verification" data-testid="provider-capital-planning">
  <h2>Capital planning &amp; replacement verification</h2>
  <p className="pr-muted">Exact provider-linked project evidence. A proposal, approved package, grant or inventory is not a qualified opportunity. Package amounts and quantities are not summed across stages or equipment categories.</p>
  <CommercialOpportunitySummary items={qualified} showEmpty={showEmpty}/>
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
   <details><summary>Unresolved purchasing questions</summary><ul>{capitalProjectGaps(p).map(g=><li key={g}>{g}</li>)}</ul></details>
  </article>)}
 </section>;
}
