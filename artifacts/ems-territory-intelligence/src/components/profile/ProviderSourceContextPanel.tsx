import {ProviderFieldChecks} from './ProviderFieldChecks';
import {AdditionalSourceObservations} from './AdditionalSourceObservations';
import {PublishedClassification} from './ProviderServiceClassificationView';
import {ProductAccountQualificationPanel} from './ProductAccountQualificationPanel';
import React from 'react';
import {ProviderResearchCandidates} from './ProviderResearchCandidates';
import {CommercialPartyEvidence} from './CommercialPartyEvidence';
import type {SourceContext} from '../../services/providerSourceContextCore';
import {publicSourceUrl} from '../../services/providerSourceContextCore';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import {monitoredProviderKey} from '../../services/procurementLifecycleMonitoring';
import {ProviderProcurementMonitor} from './ProviderProcurementMonitor';
import {NationalProcurementResearch} from '../NationalProcurementResearch';
import {ProcurementAuthorityLifecycle} from './ProcurementAuthorityLifecycle';
import {CommercialOpportunitySummary} from './CommercialOpportunitySummary';
import {useProviderSourceContext} from './useProviderSourceContext';

type Props={context?:SourceContext;loading?:boolean;error?:boolean;onRetry?:()=>void};
export function ProviderSourceContextPanel({context,loading,error,onRetry}:Props){
 const shown=context?[...context.preparation,...context.observations.filter(o=>o.groupId==='reviewed-provider-geography'&&!context.preparation.some(p=>p.observationId===o.observationId))]:[];
 return <section aria-label="Provider source context" className="min-w-0 space-y-3 break-words">
  <h3>Published provider context</h3>
  <p className="text-xs">Source-reported research for internal preparation. No inferred installed inventory, buying intent, agency outcomes or purchasing authority.</p>
  {loading&&<p role="status">Loading retained provider observations...</p>}
  {error&&<p role="alert">Provider evidence unavailable. {onRetry&&<button type="button" onClick={onRetry}>Retry</button>}</p>}
  {context&&<>
   {context.serviceClassification&&<PublishedClassification record={context.provider.ref} service={context.serviceClassification}/>}
   <ProviderFieldChecks record={context.provider.ref} context={context}/>
   <ProviderResearchCandidates key={context.provider.key} records={context.researchCandidates??[]}/>
   {context.commercialQualification&&<CommercialOpportunitySummary items={context.commercialQualification}/>}
   <ProductAccountQualificationPanel key={context.provider.key} context={context}/>
   <CommercialPartyEvidence parties={context.commercialParties??[]}/>
   <ProcurementAuthorityLifecycle links={context.procurementAuthorities??[]} projects={context.purchasingLifecycle??[]}/>
   {monitoredProviderKey(context.provider.ref)&&<details><summary>Recurring procurement source checks</summary><ProviderProcurementMonitor providerKey={monitoredProviderKey(context.provider.ref)!}/></details>}
   <NationalProcurementResearch key={context.provider.key} state={context.provider.ref.state} context={context}/>
   {!!context.unavailable.length&&<p role="status">Some sources are unavailable: {context.unavailable.join('; ')}. Other available evidence remains visible. {onRetry&&<button type="button" onClick={onRetry}>Retry</button>}</p>}
   <p className="text-xs">{context.preparation.length} preparation records from {context.observations.filter(o=>o.kind==='observation').length.toLocaleString()} projected source rows. Repeated source relationships are not additive. Unknown fields are withheld.</p>
   {!context.preparation.length&&<p>No eligible source observation is available for preparation. Continue identity and evidence discovery.</p>}
   {context.observations.some(o=>o.groupId==='reviewed-provider-geography'&&!context.preparation.some(p=>p.observationId===o.observationId))&&<p className="text-xs">Additional geography review evidence is shown beyond the preparation limit; no confirmed placement is implied.</p>}
   {shown.map(o=>{const link=publicSourceUrl(o.source.url);return <article key={o.observationId} className="rounded border p-2 min-w-0 break-words" data-geography-review={o.groupId==='reviewed-provider-geography'?'candidate':undefined} data-source-context-item={o.associationId} data-source-record-id={o.sourceRecordId} data-observation-id={o.observationId} data-revision-id={o.revisionId}>
    <p><strong>{o.category} · {o.scope}</strong></p><p className="break-all">{o.detail}</p><p className="text-xs break-all">{o.source.label} · {o.source.date}{link&&<> · <a href={link} target="_blank" rel="noopener noreferrer">Original source</a></>}</p><p className="text-xs">{o.limitation}</p><p><strong>Discovery question:</strong> {o.question}</p>
   </article>;})}
   <AdditionalSourceObservations key={context.provider.key} observations={context.observations} shown={shown}/>
   <a className="underline break-all" href={context.provider.route+'#sources'}>Open all provider source observations</a>
  </>}
 </section>;
}
export function LinkedProviderSourceContext({record}:{record:ProviderProfileRef}){
 const q=useProviderSourceContext(record);
 return <ProviderSourceContextPanel context={q.data} loading={q.isPending} error={q.isError} onRetry={()=>void q.refetch()}/>;
}
