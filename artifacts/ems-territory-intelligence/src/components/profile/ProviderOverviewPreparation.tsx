import {ProviderCallPrep} from './ProviderCallPrep';
import {ReviewBasis} from "./ProviderFieldChecks";
import {AdditionalSourceObservations} from './AdditionalSourceObservations';
import {PublishedClassification} from './ProviderServiceClassificationView';
import {ProcurementAuthorityLifecycle} from './ProcurementAuthorityLifecycle';
import {CommercialPartyEvidence} from './CommercialPartyEvidence';
import {ProductAccountQualificationPanel} from './ProductAccountQualificationPanel';
import React from 'react';
import {ProviderResearchCandidates} from './ProviderResearchCandidates';
import {ClipboardList} from 'lucide-react';
import type {ProviderProfileRef} from '../../navigation/providerProfileUrl';
import {publicSourceUrl,type SourceContext,type SourceObservation} from '../../services/providerSourceContextCore';
import {useProviderSourceContext} from './useProviderSourceContext';
import {selectCommercialPreparation} from '../../services/providerSourceContextCore';
import {CommercialOpportunitySummary} from './CommercialOpportunitySummary';
import {useOpportunityClock} from '../../hooks/useOpportunityDay';

const labels:Record<string,string>={operations:'Operations',staff:'Staffing',service:'Service capabilities',quality:'Clinical evidence',people:'Stakeholders',claims:'Billing evidence',identity:'Organization and location',stations:'Stations',equipment:'Equipment',funding:'Funding',procurement:'Purchasing',license:'Credentials'};

function PreparationItem({item:o}:{item:SourceObservation}){
 const url=publicSourceUrl(o.source.url);
 const field=(name:string)=>o.fields.find(f=>f.field===name)?.value;
 const subject=field('label')??field('title')??field('name')??field('model')??field('matchedText')??o.subject;
 const value=field('value');
 const period=field('reportingPeriod');
 return <article className="pr-source-tile min-w-0 break-words" data-overview-observation={o.observationId} data-revision-id={o.revisionId} data-source-record-id={o.sourceRecordId}>
   <p className="pr-muted">{labels[o.category]??o.category} · {o.scope}</p>
   <h3 className="break-words">{String(subject)}{value!==undefined?' · '+String(value):''}</h3>
   {period!==undefined&&<p>Reporting period: {String(period)}</p>}
   <p><strong>Ask:</strong> {o.question}</p>
   <p className="pr-muted">{o.limitation}</p>
   <p className="break-words">{o.source.label} · {o.source.date}{url&&<> · <a className="pr-source-link" href={url} target="_blank" rel="noreferrer">Original source</a></>}</p>
   <details className="min-w-0"><summary>Supporting recorded values</summary><p className="break-all">{o.detail}</p></details>
 </article>;
}
/** Uses the existing canonical shared context, not a second provider matcher or data source. */
export function ProviderOverviewPreparationView({context,loading,error,onRetry}:{context?:SourceContext;loading?:boolean;error?:boolean;onRetry?:()=>void}){
 const {now}=useOpportunityClock(context?.commercialQualification?.map(q=>q.noticeEvidence?.deadlineAt)??[]);
 const commercial=context?selectCommercialPreparation(context,now):undefined;
 const items=context?.preparation??[];
 const total=context?.observations.filter(o=>o.kind==='observation').length??0;
 return <section className="pr-panel min-w-0 break-words" aria-label="Account preparation from retained intelligence" data-testid="provider-overview-preparation">
   <h2 className="pr-icon-heading"><ClipboardList size={20} aria-hidden="true"/> Account preparation</h2>
   <p className="pr-muted">Start with the documented account evidence and confirm the remaining gaps with the customer. These research questions are not claims of buying intent, current device inventory or agency outcomes.</p>
   {loading&&<p role="status">Loading account evidence…</p>}
   {error&&<p role="alert">Account evidence could not be loaded. {onRetry&&<button type="button" onClick={onRetry}>Retry</button>}</p>}
   {context&&<div data-testid="overview-preparation-ready">
     {!!context.unavailable.length&&<p role="status">Some sources could not be loaded: {context.unavailable.join('; ')}. Other available evidence is shown independently. {onRetry&&<button type="button" onClick={onRetry}>Retry</button>}</p>}
     {context.callPrep&&<ProviderCallPrep key={context.provider.key} plan={context.callPrep}/>}
     {commercial&&commercial.actions.length>0&&<div data-testid="overview-commercial-preparation" className="min-w-0">
       <p>Showing {Math.min(3,commercial.actions.length)} prioritized purchasing classifications from {commercial.total.actions} linked qualifications. Review full evidence for other projects.</p>
       <CommercialOpportunitySummary items={commercial.actions.slice(0,3).map(a=>a.q)} showEmpty={false}/>
     </div>}
     {context.serviceClassification&&<PublishedClassification record={context.provider.ref} service={context.serviceClassification}/>}
     <ReviewBasis review={context.directoryChecks?.review}/>
     {commercial&&(commercial.total.authorities>0||commercial.total.lifecycle>0||commercial.total.parties>0)&&<details className="min-w-0">
       <summary>Purchasing authorities, lifecycle and commercial parties</summary>
       <p className="pr-muted">Showing {commercial.authorities.length}/{commercial.total.authorities} authority links, {commercial.lifecycle.length}/{commercial.total.lifecycle} projects and {commercial.parties.length}/{commercial.total.parties} party relationships.</p>
       <ProcurementAuthorityLifecycle links={commercial.authorities} projects={commercial.lifecycle}/>
       <CommercialPartyEvidence key={context.provider.key} parties={commercial.parties}/>
     </details>}
     <ProviderResearchCandidates key={context.provider.key} records={context.researchCandidates??[]}/>
     <ProductAccountQualificationPanel key={context.provider.key} context={context}/>
     <p>{items.length} selected preparation observations from {total} projected source records. Additional evidence is available in Sources.</p>
     {!items.length&&<p>No eligible preparation observations are currently available. Confirm service capabilities, equipment, decision roles and purchasing process; missing evidence is not evidence of absence.</p>}
     <div className="pr-source-grid">{items.slice(0,3).map(o=><PreparationItem key={o.observationId} item={o}/>)}</div>
     {items.length>3&&<details className="min-w-0"><summary>More account-specific questions ({items.length-3})</summary><div className="pr-source-grid">{items.slice(3).map(o=><PreparationItem key={o.observationId} item={o}/>)}</div></details>}
     <AdditionalSourceObservations key={context.provider.key} observations={context.observations} shown={items}/>
     <a className="pr-source-link" href={context.provider.route+'#sources'}>Open complete provider evidence</a>
   </div>}
 </section>;
}
export function ProviderOverviewPreparation({record}:{record:ProviderProfileRef}){
 const q=useProviderSourceContext(record);
 return <ProviderOverviewPreparationView context={q.data} loading={q.isPending} error={q.isError} onRetry={()=>void q.refetch()}/>;
}
