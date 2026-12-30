import {HeldSourceReview} from './HeldSourceReview';
import {heldSourceReview} from '../services/heldSourceReview';
import {stationGapLabels,type StationReviewGap} from '../services/stationHistory';
import {SourceAccountComparison} from './SourceAccountComparison';
import {unmatchedResearch,profileReviewRows,singleProfileCandidates,stationReview,stationReviewLabels,type StationReview,candidateGroup,candidateLabels,type CandidateGroup,equipmentFollowUp,resolutionLabels,resolutionFor,resolutionQuestion,type Resolution} from '../services/relationshipResolution';
import {texasGrantAwardedOn} from '../services/retainedFundingSource';
import {RetainedFederalAwardById} from './RetainedFederalAwardDetail';
import {FederalGrantArchiveFields} from './RetainedFederalGrantArchive';
import {FederalGrantDetailFields} from './RetainedFederalGrantDetail';
import {FederalAwardEvidenceLookup} from './FederalAwardEvidence';
import {RecoveredEquipmentReferences} from './RecoveredEquipmentReferences';
import {FederalEquipmentNarratives} from './FederalEquipmentNarratives';
import {WA_RATE_CODES,type WaRateObservation} from '../services/waAmbulanceRates';
import type {RetainedEquipmentReferences,ProviderEquipmentReferenceEntry} from '../services/equipmentSourceRecovery';
import {HistoricalStationSourceFields} from './HistoricalStationSourceRecords';
import type {PracticeSourceObservation} from '../services/nppesMonthlySecondary';
import type {StationSourceObservation} from '../services/stationHistory';
import type {PaSourceObservation} from '../services/femaPublicAssistance';
import type {OtherFundingObservation,StateEmsSourceObservation} from '../services/retainedFundingSource';
import type {ClinicalFactObservation} from '../services/clinicalGeographyEvidence';
import {ClinicalObservationValue} from './ClinicalEvidenceDirectory';
import {ProviderSourceLink} from './profile/ProviderSourceLink';
import type {OperationalObservation} from '../services/retainedOperationalEvidence';
import {OperationalOriginalSourceFields} from './OperationalOriginalSourceFields';
import type {ArchivedContactObservation} from '../services/departmentBrief';
import type {OfficialEligibilityObservation} from '../services/officialEligibilityEvidence';
import type {OrganizationBillingReference} from '../services/retainedOrganizationBilling';
import {RetainedOrganizationBilling} from './RetainedOrganizationBilling';
import type {PhysicianSourceRow} from '../services/providerPhysicianRelationships';
import type {AfgSourceObservation} from '../services/openFemaAfgAwards';
import {FieldLineageSummary} from './FieldLineageSummary';
import React,{useMemo,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {providerProfileHref,type ProviderProfileRef} from '../navigation/providerProfileUrl';
import {loadReconciliationSourceLedger,reconciliationSourceLedgerHref} from '../services/providerCatalogAssets';

const base=()=> (import.meta.env?.BASE_URL??'/')+'data/providers/';
async function get<T>(file:string):Promise<T>{
  const response=await fetch(base()+file,{cache:'no-cache'});
  if(!response.ok)throw Error('Reconciliation asset unavailable');
  const data=await response.json();
  if(data.schemaVersion!==1)throw Error('Unexpected reconciliation schema');
  return data as T;
}
const labels={linked:'Linked',geography_unresolved:'Geography unresolved',identity_unresolved:'Identity unresolved',ambiguous:'Ambiguous',identity_conflict:'Identity conflict',duplicate:'Duplicate',excluded:'Excluded',review_required:'Review required'} as const;
type Status=keyof typeof labels;
const scopeLabels={sourceOnly:'Source geography only',routeOnly:'Verified provider association only',both:'Both independently supported',neither:'Neither established nationally'} as const;
export type ScopeKind=keyof typeof scopeLabels;
type ScopeCounts=Record<ScopeKind,number>;
const scopeKeys=Object.keys(scopeLabels) as ScopeKind[];
const zeroScope:ScopeCounts={sourceOnly:0,routeOnly:0,both:0,neither:0};
type Counts=Record<Status,number>&{records:number;observations:number};
type Meta={label:string;grain:string;source:string;destination?:{section:string;label:string;scope:string}};
type Route={state:string;route:string};
type Row={id:string;status:Status;reason:string;sourceState?:string;routes?:Route[];candidates?:Route[];sourceCounty?:string;sourceCounties?:string[];sourceCountyReported?:string;sourceCountyBasis?:string;equipmentReferences?:RetainedEquipmentReferences;equipmentNarratives?:ProviderEquipmentReferenceEntry[];fundingObservation?:AfgSourceObservation;paObservation?:PaSourceObservation;physicianObservation?:PhysicianSourceRow;billingReference?:OrganizationBillingReference;eligibilityObservation?:OfficialEligibilityObservation;contactObservation?:ArchivedContactObservation;operationalObservation?:OperationalObservation;clinicalFact?:ClinicalFactObservation;otherFundingObservation?:OtherFundingObservation;stateEmsObservation?:StateEmsSourceObservation;stationReviewGap?:StationReviewGap;stationObservation?:StationSourceObservation;stationIdentity?:import('../services/stationHistory').StationSourceIdentity;practiceObservation?:PracticeSourceObservation;waRateObservation?:WaRateObservation;observations?:number;label?:string;counties?:string[];sourceScopeStates?:string[];verifiedRouteCounties?:string[]};
type National={datasets:Record<string,Meta>;national:Record<string,Counts>;states:Record<string,Record<string,Counts>>;profiles:number;countyCount:number;limitations:string[];geographyScope?:{national:Record<string,ScopeCounts>;states:Record<string,Record<string,ScopeCounts>>}};
type State={counts:Record<string,Counts>;counties:Record<string,Record<string,Counts>>;providers:Record<string,Record<string,number>>;geographyScope?:{state:Record<string,ScopeCounts>;counties:Record<string,Record<string,ScopeCounts>>}};
const fmt=(n:number)=>n.toLocaleString('en-US');
const statusKeys=Object.keys(labels) as Status[];
const href=(target:Route)=>{const [source,...id]=target.route.split('/');return providerProfileHref({state:target.state,source:source as ProviderProfileRef['source'],id:id.join('/')});};
// Scope is explicit in the new ledger edition; never classify an older or incomplete payload as unsupported geography.
export function independentRowScope(row:Pick<Row,'sourceScopeStates'|'verifiedRouteCounties'|'sourceCounty'|'sourceCounties'|'routes'>,region='all',county?:string):ScopeKind|undefined{
 if(!Array.isArray(row.sourceScopeStates)||!Array.isArray(row.verifiedRouteCounties))return undefined;
 const source=county?(row.sourceCounty===county||Boolean(row.sourceCounties?.includes(county))):region==='all'?row.sourceScopeStates.length>0:row.sourceScopeStates.includes(region);
 const route=county?row.verifiedRouteCounties.includes(county):region==='all'?Boolean(row.routes?.length):Boolean(row.routes?.some(r=>r.state===region));
 return source?(route?'both':'sourceOnly'):(route?'routeOnly':'neither');
}
/** The same explicit source/route scope that controls the built state indexes. Candidate routes never establish scope. */
export function retainedRowInDestination(row:Pick<Row,'sourceScopeStates'|'verifiedRouteCounties'|'counties'|'sourceCounty'|'sourceCounties'|'routes'>,region:string,county?:string,route?:string){
 if(route&&!row.routes?.some(r=>r.state===region&&r.route===route))return false;
 if(county&&!row.counties?.includes(county))return false;
 if(region==='all')return !route;
 return Boolean(row.sourceScopeStates?.includes(region)||row.routes?.some(r=>r.state===region));
}
export function IndependentGeographyCounts({datasets,counts}:{datasets:Record<string,Meta>;counts:Record<string,ScopeCounts>}){
 return <details className="min-w-0"><summary>Independent geographic evidence delivery</summary>
 <p>Source geography and verified provider-associated geography are separate. A source-only record may be usable at this geographic level even when its provider identity is unresolved. These are source record counts, not unique providers, equipment totals, verified service areas or additive totals across geographies.</p>
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Dataset</th>{scopeKeys.map(k=><th key={k}>{scopeLabels[k]}</th>)}</tr></thead><tbody>{Object.entries(datasets).map(([id,m])=><tr key={id}><th scope="row">{m.label}</th>{scopeKeys.map(k=><td key={k}>{fmt((counts[id]??zeroScope)[k])}</td>)}</tr>)}</tbody></table></div></details>;
}
export function WaRateOriginalSourceFields({observation:o}:{observation:WaRateObservation}){
 const r=o.row;
 const fields:[string,string|number|undefined][]=[['Source row',r.sourceRow],['Rate-setting organization as reported',r.gaso_name],['Rate-setting NPI as reported',r.gaso_npi],['Rate type as reported',r.rate_type],['Effective date as reported',r.effective_date],['Recorded date as reported',r.recorded_date],['Reported service counties',r.service_counties],['Reported service ZIPs',r.service_zips],['Contracted ambulance provider NPI as reported',r.contracted_ambulance_provider],['Contracted ambulance provider name as reported',r.contracted_ambulance_provider_name],...Object.entries(WA_RATE_CODES).map(([key,label]):[string,string|undefined]=>[label,r[key as keyof typeof WA_RATE_CODES]]),['Retained edition',o.observedOn]];
 return <dl data-source-grain="wa-ambulance-rate"><dt>Source relationship</dt><dd>{o.role==='contractor'?'Reported contractor relationship (not own rates)':'Rate-setting organization'}</dd>{fields.map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{value===undefined||value===''?'Not reported':value}</dd></React.Fragment>)}<dd><a href="https://data.wa.gov/d/r9b2-b8ff" target="_blank" rel="noreferrer">Original Washington public rate source</a></dd><dd className="pr-muted">Published rate observations, not actual paid claims, current reimbursement, confirmed operating territory or current contract eligibility. Do not sum rates or double count the separate contractor role.</dd></dl>;
}
export function PracticeSourceFields({observation:o}:{observation:PracticeSourceObservation}){
 const nativeAddress=[['Address line 1 as reported',o.addressLine1AsReported],['Address line 2 as reported',o.addressLine2AsReported],['Postal code as reported',o.postalCodeAsReported],['Country code as reported',o.countryCodeAsReported]] as const;
 return <dl data-source-grain="nppes-secondary-practice"><dt>Parent NPI</dt><dd>{o.parentNpi}</dd><dt>Parent registry name / state</dt><dd>{o.parentName} · {o.parentState}</dd><dt>Registry practice address</dt><dd>{o.address.street}, {o.address.city}, {o.address.state} {o.address.zip}</dd>{nativeAddress.map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{value===undefined?'Not retained':value===null||value===''?'Not reported':value}</dd></React.Fragment>)}<dt>Source edition / row</dt><dd>{o.parentSourceDate} · {o.sourceRow}</dd><dt>Parent mapping status as retained</dt><dd>{o.parentMappingStatus}</dd><dt>Cross-state address</dt><dd>{o.crossState?'Yes':'No'}</dd><dt>Shared address across NPIs</dt><dd>{o.sharedAddressAcrossNpis?'Yes':'No'}</dd><dd><a href="https://download.cms.gov/nppes/NPI_Files.html" target="_blank" rel="noreferrer">Official CMS registry source</a></dd><dd className="pr-muted">Review-only source address. Station identity not established; not eligible for verified location publication. End user validation required. Not evidence of current operations, provider headquarters or service territory.</dd></dl>;
}
export function PaSourceFields({observation:o}:{observation:PaSourceObservation}){
 const money=o.federalShareObligated==null?'Not reported':o.federalShareObligated.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2});
 const fields:[string,string|number|null|undefined][]=[
  ['Applicant ID',o.applicantId],['Applicant name',o.applicantName],['Applicant state',o.stateAbbreviation],['Applicant county as reported',o.county],
  ['Project title as reported',o.projectTitle],['Damage category',o.damageCategoryCode],['Disaster number',o.disasterNumber],
  ['Project worksheet',o.pwNumber],['Project version as reported',o.versionNumber],['Obligation date as reported',o.dateObligated],
  ['Federal share obligated for this version',money],['Funding status code',o.fundingStatus],['Eligibility status code',o.eligibilityStatus],
  ['Closeout status code',o.paCloseoutStatus],['Source edition record ID',o.id],['Source retrieved',o.retrievedAt],['Source field refresh',o.datasetFieldsLastRefresh]
 ];
 return <dl data-source-grain="fema-pa-project-version">{fields.map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{value==null||value===''?'Not reported':value}</dd></React.Fragment>)}
 <dd><a href="https://www.fema.gov/openfema-data-page/public-assistance-grant-award-activities-v2" target="_blank" rel="noreferrer">Official FEMA project data</a></dd>
 <dd className="pr-muted">Retained source project version, including unresolved or excluded observations. Negative values are de-obligations; versions are not cumulative totals. Source applicant geography is not a provider service area. This is not evidence of payment, equipment purchase, delivery, installed inventory or a verified provider association.</dd></dl>;
}
const amountText=(v:number|null|undefined)=>v==null?'Not reported':v.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2});
function OriginalFundingFields({fields}:{fields:readonly (readonly [string,string|number|null|undefined])[]}){
 return <>{fields.map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{value==null||value===''?'Not reported':value}</dd></React.Fragment>)}</>;
}
export function StateEmsSourceFields({observation:o}:{observation:StateEmsSourceObservation}){
 return <dl data-source-grain="state-ems-award" className="break-words"><OriginalFundingFields fields={[
 ['Source record ID',o.recordId],['Source document ID',o.documentId],['Source row',o.rowId],['Source page',o.page],['State',o.state],['Program',o.program],['Award cycle',o.cycle],['Recipient as reported',o.recipient],['Award-table county as reported',o.reportedCounty],['Award code',o.awardCode],['Purpose as reported',o.purpose],['Award status',o.status],['Funding status',o.fundingStatus],
 ['Reported award',amountText(o.reportedAward)],['State award',amountText(o.stateAward)],['Local match',amountText(o.localMatch)],['Project total',amountText(o.projectTotal)],['Match text as reported',o.matchText],['Amount basis',o.amountBasis],['Publication date',o.publishedOn],['Award date',o.awardedOn],['Observed on',o.observedOn],['Source excerpt',o.excerpt],['Duplicate of',o.duplicateOf],['Supersedes',o.supersedes]]}/>
 <dd>{o.sourceUrl.startsWith('https://')&&<a href={o.sourceUrl+'#page='+o.page} target="_blank" rel="noreferrer">Original state EMS award document</a>}</dd>
 <dd className="pr-muted">Retained award-table observation, not a confirmed payment, delivered asset, purchase price, supplier or installed inventory. Reported award county is not a verified service territory. Revisions and duplicates are not additive. Unresolved identities remain unattached.</dd></dl>;
}
export function OtherFundingSourceFields({observation:o}:{observation:OtherFundingObservation}){
 if(o.kind==='federal-contract'){
 const r=o.record;
 return <dl data-source-grain="federal-contract-recipient" className="break-words"><OriginalFundingFields fields={[
 ['Federal award identifier',r.id],['Award recipient / contractor',r.recipient],['Federal award description',r.description],['Contract start date',r.startDate],['Federal award amount',amountText(r.awardAmount)],['Recipient-address state',o.state],['Recipient-address county FIPS',r.county],['Snapshot through date',o.snapshotThroughDate],['Snapshot search from year',o.snapshotFromYear],['Search coverage status',o.coverageStatus]]}/>
 <dd><a href={'https://www.usaspending.gov/award/'+encodeURIComponent(r.id)} target="_blank" rel="noreferrer">Original USAspending award</a></dd>
 <dd className="pr-muted">One retained federal search page per state. Recipient may be a vendor or contractor. Recipient address is not the purchasing agency, equipment destination or service territory. Award amount is not verified expenditure, payment, delivery or installed inventory.</dd></dl>;
 }
 const r=o.record;
 return <dl data-source-grain="texas-fire-grant" className="break-words"><OriginalFundingFields fields={[
 ['State',o.state],['Edition date',o.editionDate],['Award date (final approvals)',texasGrantAwardedOn({date:o.editionDate,url:o.editionUrl})],['Source row index',r.index],['Source page',r.page],['Recipient',r.recipient],['Grant-table county as reported',r.county],['Grant purpose',r.purpose],['Grant award amount',amountText(r.amount)]]}/>
 <dd>{o.editionUrl.startsWith('https://')&&<a href={o.editionUrl+'#page='+r.page} target="_blank" rel="noreferrer">Original Texas fire grant document</a>}</dd>
 <dd className="pr-muted">Retained grant authorization only; not verified payment, delivery, equipment ownership or provider service territory.</dd></dl>;
}
export function PhysicianOriginalSourceFields({observation:o}:{observation:PhysicianSourceRow}){
 const context=o.kind==='scores'||o.kind==='measures'?'Reported clinician, group or APM measure context; not an EMS provider outcome.':'Individual rendering NPI Medicare utilization; not agency claims.';
 return <dl data-source-grain="physician-cms-source-row" className="break-words">
 <OriginalFundingFields fields={[
 ['Physician NPI',o.npi],['Source record ID',o.sourceId],['Observation kind',o.kind],['Retained row ordinal',o.sourceRow],['Reporting year',o.reportingYear],['Dataset identifier',o.dataset],['Pinned bulk edition SHA-256',o.sourceSha256],['Native record ID',o.nativeRecordId],['Acquisition',o.sourceAcquisition??'Pinned bulk extract'],['Reporting period',o.reportingPeriod],['Publication date',o.publicationDate]]}/>
 {Object.entries(o.values).map(([key,value])=><React.Fragment key={key}><dt>{key}</dt><dd data-physician-native-field={key}>{value==null||value===''?'Not reported':value}</dd></React.Fragment>)}
 <dd>{o.sourceUrl.startsWith('https://data.cms.gov/')&&<a href={o.sourceUrl} target="_blank" rel="noreferrer">Original CMS source</a>}</dd>
 <dd className="pr-muted">{context} Values retain their native units and reporting period. Missing or suppressed values are not zero. A rendering clinician address is not provider headquarters or service territory. Oversight relationships do not establish appointment tenure, causal responsibility or shared agency outcomes. Do not sum clinician observations across agencies.</dd></dl>;
}
export function ClinicalFactSourceFields({observation:o}:{observation:ClinicalFactObservation}){
 return o.kind==='quality'?<div data-source-grain="provider-clinical-facts"><p>Provider-associated clinical observations, separate from physician CMS performance.</p>{o.metrics.map((metric,i)=><div key={metric.label+':'+i}><ClinicalObservationValue metric={metric}/><p>Original numeric value: {metric.value} · Format: {metric.format??'Number'}{metric.reportedComparison?' · Reported bound '+metric.reportedComparison:''}</p></div>)}</div>:
 <div data-source-grain="provider-medical-oversight-facts"><p>Source-reported medical oversight; appointment tenure and causal responsibility are not inferred.</p>{o.roles.map(role=><div key={role.id} className="pr-source-tile"><h4>{role.person.name} · {role.role}</h4><p>Source role ID: {role.id}</p><p>{role.scope}</p><p>License: {role.person.license} · NPI: {role.person.npi??'Not independently resolved'}</p><p>Observed: {role.observedOn}{role.reportedEffectiveOn&&' · Reported effective '+role.reportedEffectiveOn}</p><ProviderSourceLink source={role.source}/>{role.corroboration.map((source,i)=><ProviderSourceLink key={source.url+':'+i} source={source}/>)}</div>)}</div>;
}
export function AfgSourceFields({observation}:{observation:AfgSourceObservation}){
 const url=observation.sourceUrl.startsWith('https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/')?observation.sourceUrl:undefined;
 return <dl data-source-grain="fema-afg-award"><dt>Award number</dt><dd>{observation.awardNumber}</dd><dt>Fiscal year</dt><dd>{observation.fiscalYear}</dd><dt>FEMA reported award amount</dt><dd>{observation.awardAmount===null?'Not reported':observation.awardAmount.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2})}</dd><dt>Program</dt><dd>{observation.programName}</dd><dt>Source checked</dt><dd>{observation.observedOn}</dd><dd>{url&&<a href={url} target="_blank" rel="noreferrer">Original FEMA source record</a>}</dd><dd className="pr-muted">Award amount as reported, not confirmed net expenditure, equipment purchase or provider ownership.</dd></dl>;
}
export function OfficialEligibilitySourceFields({observation:o}:{observation:OfficialEligibilityObservation}){
 const keys=o.kind==='enrollment'?['NPI','ENRLMT_ID','PECOS_ASCT_CNTL_ID','ORG_NAME','MULTIPLE_NPI_FLAG']:[o.identifierField,'service_classification','service_name','service_street_1','service_city','service_state','service_postal_code','service_county'];
 const values:Record<string,string|undefined>=o.values;
 const sourceUrl=o.kind==='enrollment'?o.sourceUrl.startsWith('https://data.cms.gov/'):o.sourceUrl.startsWith('https://data.mo.gov/');
 return <dl data-source-grain="official-eligibility-source-row">
  {o.kind==='enrollment'?<><dt>Enrollment state</dt><dd>{o.state}</dd><dt>CMS extract date</dt><dd>{o.extractDate}</dd></>:<><dt>Credential directory scope</dt><dd>{o.scope}</dd><dt>Directory observation date</dt><dd>{o.observedOn}</dd></>}
  {keys.map(k=><React.Fragment key={k}><dt>{k}</dt><dd>{values[k]===undefined?'Not retained':values[k]===''?'Not reported':values[k]}</dd></React.Fragment>)}
  <dd>{sourceUrl&&<a href={o.sourceUrl} target="_blank" rel="noreferrer">Original official source</a>}</dd>
  <dd className="pr-muted">{o.kind==='enrollment'?'Primary CMS ambulance supplier enrollment snapshot, not a state operating license, payment, practice address or proof of current operations. Additional NPI subfile is not reconciled.':'Source-reported credential and address; active status and expiration are not reported. County is source-address geography, not a provider service area or verified station. Air operator/base identity remains held. A credential alone does not establish present operating authority.'}</dd>
 </dl>;
}
export function ArchivedContactSourceFields({observation:o}:{observation:ArchivedContactObservation}){
 const c=o.contact;
 const fields=[['Directory identity',o.sourceKey],['Reported organization',c.agency],['Source address state',c.state],['Source edition',c.date],['Public directory phone',c.phone],['Public directory fax',c.fax],['Website as reported',c.website],['Organization type',c.organization],['Emergency management designation',c.emergencyManagement],['Mailing address as reported',c.mailing],['Registry-reported license identifiers',c.licenses?.join('; ')],...(o.sourceKind==='nppes'?[['Other organization name as reported',c.reportedOtherName],['Other-name type code',c.reportedOtherNameTypeCode],['Registered taxonomy codes',c.reportedTaxonomyCodes?.join('; ')],['Registry last-update date as reported',c.registryLastUpdated]]:[])];
 const safeUrl=o.sourceKind==='usfa'?o.sourceUrl==='https://apps.usfa.fema.gov/registry/api/download/national':/^https:\/\/npiregistry\.cms\.hhs\.gov\/provider-view\/\d{10}$/.test(o.sourceUrl);
 return <dl data-source-grain="archived-organization-contact">
  <dt>Source directory</dt><dd>{c.label}</dd>
  {fields.map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{value||'Not reported'}</dd></React.Fragment>)}
  {safeUrl&&<dd><a href={o.sourceUrl} target="_blank" rel="noreferrer">Official public directory</a></dd>}
  <dd className="pr-muted">Archived public organization directory observation. NPPES business contact may belong to a billing organization rather than an operating department. This record does not establish current phone availability, active licensing, provider ownership, station identity or purchasing authority. Independently verify before use.</dd>
 </dl>;
}

const equipmentGapDatasets=['funding-pa','funding-other','funding-state-ems'] as const;
type EquipmentGapDataset=typeof equipmentGapDatasets[number];
type EquipmentGapRow=Pick<Row,'id'|'status'|'reason'|'sourceState'|'sourceScopeStates'|'sourceCounty'|'sourceCounties'|'verifiedRouteCounties'|'counties'|'routes'|'candidates'|'equipmentReferences'|'equipmentNarratives'|'label'|'otherFundingObservation'>;
export function equipmentGapMentions(row:EquipmentGapRow){
 return [...(row.equipmentReferences?.mentions??[]),...(row.equipmentNarratives??[]).flatMap(n=>n.reference.mentions)];
}
export function equipmentDocumentDisposition(row:EquipmentGapRow){
 if(row.status==='excluded'||row.status==='duplicate')return 'excluded';
 if(row.otherFundingObservation?.kind==='federal-contract')return 'contract-recipient';
 return 'identity-review';
}
/** Count each native row once in its original ledger. Source geography is
 * independent of provider geography. Candidates never become linked providers. */
export function selectEquipmentDocumentGaps<T extends EquipmentGapRow>(rows:readonly T[],region='all',county?:string,category='all',search=''){
 const terms=search.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const order={'identity-review':0,'contract-recipient':1,excluded:2};
 return rows.filter(row=>{
  const mentions=equipmentGapMentions(row);
  if(row.routes?.length||!mentions.length||!retainedRowInDestination(row,region,county))return false;
  if(category!=='all'&&!mentions.some(m=>m.family===category))return false;
  const text=[row.id,row.label,row.reason,row.sourceState,row.sourceCounty,...(row.sourceCounties??[]),...mentions.flatMap(m=>[m.family,m.model,m.manufacturer,m.matchedText]),...(row.equipmentNarratives??[]).flatMap(n=>[n.recordId,n.originalText])].join(' ').toLowerCase();
  const numbers=new Set(text.match(/\d+/g)??[]);
  return terms.every(term=>/^\d+$/.test(term)?numbers.has(term):text.includes(term));
 }).sort((a,b)=>order[equipmentDocumentDisposition(a)]-order[equipmentDocumentDisposition(b)]||Number(!!b.candidates?.length)-Number(!!a.candidates?.length)||a.id.localeCompare(b.id));
}
type EquipmentGapLoad={available:{dataset:EquipmentGapDataset;rows:Row[]}[];unavailable:EquipmentGapDataset[]};
async function loadEquipmentDocumentGaps(region:string,county:string|undefined,signal:AbortSignal):Promise<EquipmentGapLoad>{
 const national=await get<National>('reconciliation-national.json');
 const local=region==='all'?undefined:await get<State>('reconciliation-'+region+'.json');
 if(county&&(!local||!Object.hasOwn(local.counties,county)))throw Error('Unknown county scope');
 const counts=county?local!.counties[county]:region==='all'?national.national:local!.counts;
 const results=await Promise.allSettled(equipmentGapDatasets.map(async dataset=>{
  if(!national.datasets[dataset]||(!county&&!counts[dataset]))throw Error('Missing source family count');
  const rows=await loadReconciliationSourceLedger<Row>(dataset,{cache:'no-cache',signal},region==='all'?undefined:region);
  if(new Set(rows.map(row=>row.id)).size!==rows.length)throw Error('Duplicate native source row');
  const scoped=rows.filter(row=>retainedRowInDestination(row,region,county));
  if(scoped.length!==(counts[dataset]?.records??0))throw Error('Source ledger and geographic count disagree');
  return {dataset,rows:scoped};
 }));
 return {available:results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]),unavailable:equipmentGapDatasets.filter((_,i)=>results[i].status==='rejected')};
}
const equipmentGapLabels:Record<EquipmentGapDataset,string>={'funding-pa':'FEMA public assistance','funding-other':'Retained federal and state funding','funding-state-ems':'State EMS awards'};
export function CommercialEquipmentGapQueue({state='all',county,category='all',search=''}:{state?:string;county?:string;category?:string;search?:string}){
 const [open,setOpen]=useState(false);
 return <details className="min-w-0 rounded border p-2" data-testid="commercial-equipment-gap-queue" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary><strong>Unlinked equipment document research</strong></summary>
  {open&&<EquipmentGapRecords key={[state,county,category,search].join('|')} region={state} county={county} category={category} search={search}/>}
 </details>;
}
function CandidateFilter({value,onChange,rows}:{value:CandidateGroup|'all';onChange:(v:CandidateGroup|'all')=>void;rows:Pick<Row,'candidates'>[]}){
 const totals={none:0,one:0,many:0};
 for(const row of rows)totals[candidateGroup(row)]++;
 return <label className="block">Provider candidates
   <select className="block min-h-11 max-w-full" value={value} onChange={e=>onChange(e.target.value as CandidateGroup|'all')}>
    <option value="all">All candidate counts ({rows.length})</option>
    {(Object.keys(candidateLabels) as CandidateGroup[]).map(k=><option value={k} key={k}>{candidateLabels[k]} ({totals[k]})</option>)}
   </select>
  </label>;
}
function EquipmentGapRecords({region,county,category,search}:{region:string;county?:string;category:string;search:string}){
 const q=useQuery({queryKey:['commercial-equipment-document-gaps',region,county],queryFn:({signal})=>loadEquipmentDocumentGaps(region,county,signal),staleTime:Infinity});
 const [filter,setFilter]=useState(category),[text,setText]=useState(search),[limit,setLimit]=useState(20);
 const available=q.data?.available??[];
 const all=available.flatMap(({dataset,rows})=>selectEquipmentDocumentGaps(rows,region,county).map(row=>({dataset,row})));
 const [role,setRole]=useState('all');
 const matched=available.flatMap(({dataset,rows})=>selectEquipmentDocumentGaps(rows,region,county,filter,text).map(row=>({dataset,row})));
 const [group,setGroup]=useState<CandidateGroup|'all'>('all');
 const byRole=matched.filter(({row})=>role==='all'||equipmentDocumentDisposition(row)===role);
 const selected=byRole.filter(({row})=>group==='all'||candidateGroup(row)===group);
 return <section className="space-y-2 break-words min-w-0" aria-label="Unlinked equipment document research">
  <p className="text-xs">Original retained records without a verified provider route. Review the recipient, purchaser, operating end user and exact source document independently. Contract recipients may be suppliers; excluded and duplicate rows are not pursuit targets. Source geography is not service territory. Clinical and transport filters do not apply until identity is verified.</p>
  <p className="text-xs">Scope: {region==='all'?'National':region}{county?' · source county '+county:''} · three retained funding ledgers including native contract actions, not a complete equipment market or current opportunity census.</p>
  {q.isPending?<p role="status">Loading retained equipment document gaps...</p>:q.isError?<p role="alert">Evidence unavailable. <button type="button" onClick={()=>void q.refetch()}>Retry</button></p>:<>
   {!!q.data?.unavailable.length&&<p role="alert">Incomplete source coverage: {q.data.unavailable.map(d=>equipmentGapLabels[d]).join(', ')} unavailable. <button type="button" onClick={()=>void q.refetch()}>Retry</button></p>}
   <p data-testid="unlinked-equipment-document-count" data-unlinked-count={all.length} data-matching-count={selected.length} data-coverage={q.data?.unavailable.length?'partial':'complete'}>{all.length.toLocaleString()} retained unlinked records in available ledgers · {selected.length.toLocaleString()} matching records.</p>
   <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">{equipmentGapDatasets.map(d=><div key={d}><dt>{equipmentGapLabels[d]}</dt><dd>{q.data?.unavailable.includes(d)?'Unavailable':all.filter(r=>r.dataset===d).length.toLocaleString()}</dd></div>)}</dl>
   <CandidateFilter value={group} onChange={v=>{setGroup(v);setLimit(20);}} rows={byRole.map(x=>x.row)}/>
   <label>Relationship to verify
    <select className="block max-w-full min-h-11" value={role} onChange={e=>{setRole(e.target.value);setLimit(20)}}>
     <option value="all">All records ({matched.length})</option>
     {([['identity-review','Recipient identity'],['contract-recipient','Contract recipient and buyer'],['excluded','Excluded or duplicate']] as const).map(([value,title])=>
      <option key={value} value={value}>{title} ({matched.filter(({row})=>equipmentDocumentDisposition(row)===value).length})</option>)}
    </select>
   </label>
   <label>Equipment family <select aria-label="Unlinked equipment family"  value={filter} onChange={e=>{setFilter(e.target.value);setLimit(20);}}><option value="all">All four families</option><option value="aed">AEDs</option><option value="monitor">Monitors</option><option value="cpr">Mechanical CPR</option><option value="ventilator">Ventilators</option></select></label>
   <label className="block">Find original recipient, source record or model <input className="block w-full min-w-0 border rounded p-2" value={text} onChange={e=>{setText(e.target.value);setLimit(20);}}/></label>
   {!selected.length&&<p>No matching unlinked equipment records in available ledgers. This is not proof of equipment absence.</p>}
   {selected.slice(0,limit).map(({dataset,row})=><details className="border-t py-2 min-w-0" key={dataset+'|'+row.id} data-equipment-gap-record={row.id} data-gap-disposition={equipmentDocumentDisposition(row)}>
    <summary>{row.label??row.id} · {labels[row.status]} · {[...new Set(equipmentGapMentions(row).map(m=>m.model??m.matchedText))].join(', ')}</summary>
    <p>Native record: {row.id} · {equipmentGapLabels[dataset]}</p><p>Source geography: {row.sourceScopeStates?.join(', ')||'Not established'}{row.sourceCounty?' · '+row.sourceCounty:''} · {row.reason}</p>
    <p>{equipmentDocumentDisposition(row)==='excluded'?'Excluded or duplicate: preserve the original record; do not pursue as a buying signal.':equipmentDocumentDisposition(row)==='contract-recipient'?'Verify the actual purchasing agency and operating end user; the named contract recipient is not an installed-equipment owner.':'Verify the original recipient identity, then acquisition, delivery, current ownership and purchasing scope.'}</p>
    {equipmentDocumentDisposition(row)!=="excluded"&&<SourceAccountComparison row={row}/>}
    <ul className="list-disc pl-5">{equipmentFollowUp(equipmentDocumentDisposition(row),equipmentGapMentions(row).map(m=>m.family)).map(q=><li key={q}>{q}</li>)}</ul>
    {row.equipmentReferences&&<RecoveredEquipmentReferences reference={row.equipmentReferences}/>}
    <FederalEquipmentNarratives entries={row.equipmentNarratives??[]}/>
    {row.stateEmsObservation&&<StateEmsSourceFields observation={row.stateEmsObservation}/>}
    {row.otherFundingObservation&&<OtherFundingSourceFields observation={row.otherFundingObservation}/>}
    {row.paObservation&&<PaSourceFields observation={row.paObservation}/>}
    {!!row.candidates?.length&&<p>Candidate routes for identity research only: {row.candidates.map(c=>c.state+'/'+c.route).join('; ')}. No assignment is authorized.</p>}
   </details>)}
   {selected.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+20)}>Show 20 more records</button>}
  </>}
 </section>;
}
function ResolutionStep({dataset,row}:{dataset:string;row:Row}){
 const step=resolutionQuestion(dataset,row);
 if(!step)return null;
 return <details className="text-sm py-2 min-w-0 break-words" data-review-step={step.step}>
  <summary>{step.title}</summary>
  <p>{step.question}</p>
  {dataset==='organization-billing'&&row.candidates?.length===1&&<p data-testid="billing-role-check">
   Check whether NPI {row.id} billed on behalf of this department. Ask for a dated agreement that names both the billing entity and the service operator before using the claims in account planning.
  </p>}
  <SourceAccountComparison row={row}/>
 </details>;
}
function OtherProfileLeads({region,route,datasets}:{region:string;route:string;datasets:National['datasets']}){
 const [selected,setSelected]=useState('');
 const [limit,setLimit]=useState(20);
 const query=useQuery({
  queryKey:['national-reconciliation-source',region,selected],
  queryFn:({signal})=>loadReconciliationSourceLedger<Row>(selected,{cache:'no-cache',signal},region),
  enabled:!!selected,staleTime:Infinity
 });
 const [research,setResearch]=useState('');
 const searching=research.trim().length>0;
 const rows=useMemo(()=>searching?unmatchedResearch(query.data??[],region,research,row=>[
  row.stationObservation?.reportedFdid??'',
  ...equipmentGapMentions(row).flatMap(m=>[m.matchedText??'',m.model??'',m.manufacturer??''])
 ]):profileReviewRows(query.data??[],region,route),[query.data,region,route,searching,research]);
 return <div className="min-w-0 break-words">
  <label className="block font-semibold">Compare possible matches across sources
   <select className="block w-full min-h-11 max-w-full" value={selected} onChange={event=>{setSelected(event.target.value);setResearch("");setLimit(20);}}>
    <option value="">Choose a source to check</option>
    {Object.entries(datasets).map(([id,m])=><option key={id} value={id}>{m.label}</option>)}
   </select>
  </label>
  {selected&&<label className="block py-2">Search unassigned records in {region}
   <input type="search" className="block min-h-11 w-full rounded border px-2" value={research} placeholder="Agency, county code, identifier or equipment model" onChange={e=>{setResearch(e.target.value);setLimit(20);}}/>
   <span className="text-xs">Enter at least three characters. Clear to return to this department’s candidates.</span>
  </label>}
  {selected&&(query.isError?<p role="alert">Records unavailable. <button type="button" onClick={()=>void query.refetch()}>Retry</button></p>
    :query.isPending?<p role="status">Checking source records…</p>
    :<><p role="status">{searching?research.trim().length<3?'Keep typing to search.':rows.length+' state records with no candidate. No relationship to this department has been established.':rows.length+' unassigned records listing this department. Shared candidates may appear on several profiles.'}</p>
     {rows.slice(0,limit).map(row=><details key={selected+row.id} className="border-t py-2">
      <summary className="cursor-pointer min-h-11">{row.label||row.id} · {searching?'Unassigned state record':row.candidates?.length+' possible providers'}</summary>
      <p>{row.id} · {labels[row.status]} · {row.reason}</p>
      <ResolutionStep dataset={selected} row={row}/>
      <RetainedSourceRowFields row={row}/>
     </details>)}
     {rows.length>limit&&<button type="button" className="min-h-11" onClick={()=>setLimit(limit+20)}>Show more records</button>}
    </>)}
 </div>;
}

function ProfileCandidateReview({region,route,dataset}:{region:string;route:string;dataset:'historical-stations'|'organization-billing'}){
 const [expanded,setExpanded]=useState(false);
 const query=useQuery({
  queryKey:['national-reconciliation-source',region,dataset],
  queryFn:({signal})=>loadReconciliationSourceLedger<Row>(dataset,{cache:'no-cache',signal},region),
  enabled:expanded,staleTime:Infinity
 });
 const rows=useMemo(()=>singleProfileCandidates(query.data??[],region,route),[query.data,region,route]);
 const stations=dataset==='historical-stations';
 return <details onToggle={event=>setExpanded(event.currentTarget.open)} className="min-w-0 break-words">
  <summary className="min-h-11 py-2 cursor-pointer">{stations?'Historical station operators':'Municipal billing organizations'}{query.isSuccess?' ('+rows.length+')':''}</summary>
  {expanded&&(query.isError?<p role="alert">Review records unavailable. <button type="button" onClick={()=>void query.refetch()}>Retry</button></p>
   :query.isPending?<p role="status">Checking retained records…</p>
   :!rows.length?<p>No single-candidate records for this department in this source.</p>
   :rows.map(row=>{
    const comparison=stations?stationReview(row):undefined;
    return <article className="py-2 border-t" key={row.id}>
     <h4 className="font-semibold">{row.label} · {stations?'Archive ID':'NPI'} {row.id}</h4>
     <p>{labels[row.status]} · {row.reason}</p>
     {comparison&&<p>{stationReviewLabels[comparison]}</p>}
     {stations&&row.stationObservation&&<HistoricalStationSourceFields row={row}/>}
     {!stations&&<p>{row.reason.includes('county-unconfirmed')?'Which county and operating address does this billing agreement cover?':'Does the municipality bill for this department or another operator?'}</p>}
     <ResolutionStep dataset={dataset} row={row}/>
    </article>;
   }))}
 </details>;
}

export function NationalReconciliationPanel({state='all',county,record}:{state?:string;county?:string;record?:ProviderProfileRef}){
  const [open,setOpen]=useState(false);
  const [selected,setSelected]=useState('');
  const [status,setStatus]=useState('all');
  const [scope,setScope]=useState<ScopeKind|'all'>('all');
  const [search,setSearch]=useState('');
  const [gap,setGap]=useState<StationReviewGap|'all'>('all');
  const [fdid,setFdid]=useState<StationReview|'all'>('all');
  const [candidate,setCandidate]=useState<CandidateGroup|'all'>('all');
  const [step,setStep]=useState<Resolution|'all'>('all');
  const [equipmentFilter,setEquipmentFilter]=useState('all');
  const [limit,setLimit]=useState(50);
  const nation=useQuery({queryKey:['national-intelligence-reconciliation'],queryFn:()=>get<National>('reconciliation-national.json'),enabled:open,staleTime:Infinity});
  const region=record?.state??state;
  const local=useQuery({queryKey:['national-intelligence-reconciliation',region],queryFn:()=>get<State>('reconciliation-'+region+'.json'),enabled:open&&region!=='all',staleTime:Infinity});
  const data=nation.data;
  const route=record?record.source+'/'+record.id:undefined;
  const counts=county?local.data?.counties[county]:region==='all'?data?.national:data?.states[region];
  const profileCounts=route?local.data?.providers[route]:undefined;
  const geographicCounts=county?local.data?.geographyScope?.counties[county]:region==='all'?data?.geographyScope?.national:data?.geographyScope?.states[region];
  const source=useQuery({queryKey:['national-reconciliation-source',region,selected],queryFn:({signal})=>loadReconciliationSourceLedger<Row>(selected,{cache:'no-cache',signal},region==='all'?undefined:region),enabled:open&&!!selected&&!!data?.datasets[selected],staleTime:Infinity});
  const validCounty=!county||!!local.data&&Object.hasOwn(local.data.counties,county);
  const scopedRows=useMemo(()=>validCounty?(source.data??[]).filter(row=>retainedRowInDestination(row,region,county,route)):[],[source.data,region,county,route,validCounty]);
  const held=Object.entries(counts??{}).map(([id,c])=>({id,count:c.identity_unresolved+c.geography_unresolved+c.ambiguous+c.identity_conflict+c.review_required})).filter(x=>x.count>0).sort((a,b)=>b.count-a.count);
  const expected=route?profileCounts?.[selected]??0:counts?.[selected]?.records??0;
  const scopeMismatch=!!source.data&&!!data&&(region==='all'||!!local.data)&&(!validCounty||scopedRows.length!==expected);
  const matches=scopedRows.filter(row=>{
    if(!route&&geographicCounts&&scope!=='all'&&independentRowScope(row,region,county)!==scope)return false;
    if(status==='unresolved'&&!['identity_unresolved','geography_unresolved','ambiguous','identity_conflict','review_required'].includes(row.status))return false;
    if(status!=='all'&&status!=='unresolved'&&row.status!==status)return false;
    if(equipmentFilter!=='all'&&!equipmentGapMentions(row).some(m=>m.family===equipmentFilter))return false;
    return !search||[row.id,row.label,row.reason,row.fundingObservation?.awardNumber,heldSourceReview(row)?.uei,row.stationObservation?.reportedFdid,row.stationIdentity?.basis,row.stationIdentity?.providerKey,...equipmentGapMentions(row).flatMap(m=>[m.matchedText,m.model,m.manufacturer]),...(row.equipmentNarratives??[]).flatMap(n=>[n.recordId,n.originalText]),row.sourceState,row.sourceCountyReported,row.sourceCounty,...(row.sourceCounties??[]),row.waRateObservation?.row.gaso_name,row.waRateObservation?.row.gaso_npi,row.waRateObservation?.row.contracted_ambulance_provider_name,row.waRateObservation?.row.contracted_ambulance_provider,row.waRateObservation?.row.service_counties,row.waRateObservation?.row.service_zips,row.physicianObservation?.npi,row.clinicalFact?.kind==='medical-oversight'?row.clinicalFact.roles.map(r=>[r.person.name,r.person.npi,r.person.license].join(' ')).join(' '):undefined,...(row.routes??[]).map(r=>r.route),...(row.candidates??[]).map(r=>r.route)].join(' ').toLowerCase().includes(search.toLowerCase());
  });
  const steps=matches.reduce((counts,row)=>{
    const key=resolutionFor(row);
    if(key)counts.set(key,(counts.get(key)??0)+1);
    return counts;
  },new Map<Resolution,number>());
  const byStep=step==='all'?matches:matches.filter(row=>resolutionFor(row)===step);
  const filtered=candidate==='all'?byStep:byStep.filter(row=>candidateGroup(row)===candidate);
  const showFdid=selected==='historical-stations'&&candidate==='one'&&!route;
  const byFdid=showFdid&&fdid!=='all'?filtered.filter(r=>stationReview(r)===fdid):filtered;
  const showGap=showFdid&&fdid==='sameId';
  const rows=showGap&&gap!=='all'?byFdid.filter(row=>row.stationReviewGap===gap):byFdid;
  return <details data-testid="national-reconciliation"  data-reconciliation-state={region} data-reconciliation-county={county??''} data-reconciliation-route={route??''} className="pr-panel min-w-0" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary><strong>National Intelligence Reconciliation Engine</strong></summary>
    <p className="pr-muted">Retained public evidence, classified at its original reporting grain. A linked record has a verified directory route, not necessarily a confirmed current operating relationship. Geography unresolved can retain a verified provider route. Source-reported geography is not proof of service area. Unresolved is not unavailable.</p>
    {nation.isError||local.isError?<p role="alert">Reconciliation data unavailable. <button type="button" onClick={()=>{void nation.refetch();if(region!=='all')void local.refetch();}}>Retry</button></p>:open&&(!data||(region!=='all'&&!local.data))?<p role="status">Loading reconciliation…</p>:data&&<div>
      <p>{fmt(data.profiles)} canonical directory profiles · {fmt(data.countyCount)} county equivalents · {Object.keys(data.datasets).length} retained data adapters nationally</p>
      {record&&route&&<section className="my-3 min-w-0" aria-label="Unverified account leads">
       <h3 className="font-semibold">Questions for the department</h3>
       <p>The first two lists show records with one possible match. Verify the operator and dates before using them in account planning. They do not count toward station totals or billing.</p>
       <ProfileCandidateReview key={region+route+'stations'} region={region} route={route} dataset="historical-stations"/>
       <ProfileCandidateReview key={region+route+'billing'} region={region} route={route} dataset="organization-billing"/>
       <OtherProfileLeads key={region+route} region={region} route={route} datasets={data.datasets}/>
      </section>}
      {record?<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Source</th><th>Records with verified provider routes</th></tr></thead><tbody>{Object.entries(data.datasets).map(([id,m])=><tr key={id}><th scope="row">{m.label}{m.destination&&<small className="block font-normal">{m.destination.scope}</small>}</th><td>{fmt(profileCounts?.[id]??0)}{!!profileCounts?.[id]&&m.destination&&<p><a href={providerProfileHref(record)+'#'+m.destination.section}>Open {m.destination.label}</a></p>}</td></tr>)}</tbody></table></div>:<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Dataset / grain</th><th>Accounted</th>{statusKeys.map(k=><th key={k}>{labels[k]}</th>)}</tr></thead><tbody>{Object.entries(data.datasets).map(([id,m])=>{const c=counts?.[id];return <tr key={id}><th scope="row">{m.label}<br/><small>{m.grain}</small>{m.destination&&<p className="font-normal text-xs">{m.destination.label} · {m.destination.scope}</p>}</th><td>{fmt(c?.records??0)}</td>{statusKeys.map(k=><td key={k}>{fmt(c?.[k]??0)}</td>)}</tr>})}</tbody></table></div>}
      {!record&& (geographicCounts?<IndependentGeographyCounts datasets={data.datasets} counts={geographicCounts}/>:<p className="pr-muted">Independent geographic evidence breakdown is not available in this data edition.</p>)}
      {!record&&<FieldLineageSummary state={region} county={county}/>}
      {!record&&<CommercialEquipmentGapQueue key={region+'/'+(county??'')} state={region} county={county}/>}
      <details><summary>Coverage and scope limitations</summary>{data.limitations.map(t=><p key={t}>{t}</p>)}</details>
      {<div>
        {!record&&held.length>0&&<details data-testid="held-source-work">
         <summary>{fmt(held.reduce((n,h)=>n+h.count,0))} source relationships awaiting resolution</summary>
         <p>Select a source to inspect the original records below. Geography can identify a source area without identifying the operator or equipment owner.</p>
         <div className="flex flex-wrap gap-2">{held.map(({id,count})=><button type="button" key={id} className="workspace-button min-h-11" onClick={()=>{
          setSelected(id);setStep('all');setCandidate('all');setGap('all');setFdid('all');setStatus('unresolved');setSearch('');setEquipmentFilter('all');setScope('all');setLimit(50);
         }}>{data.datasets[id]?.label??id} · {fmt(count)}</button>)}</div>
        </details>}
        <label>Inspect retained source records <select aria-label="Retained source dataset" value={selected} onChange={e=>{setSelected(e.target.value);setStep('all');setCandidate('all');setGap('all');setFdid('all');setSearch('');setEquipmentFilter('all');setLimit(50);setStatus('all');setScope('all');}}><option value="">Select dataset</option>{Object.entries(data.datasets).map(([id,m])=><option key={id} value={id}>{m.label}</option>)}</select></label>
        {selected&&<><label>Status <select aria-label="Retained source status" value={status} onChange={e=>{setStatus(e.target.value);setStep('all');setCandidate('all');setGap('all');setFdid('all');setLimit(50);}}><option value="unresolved">Unresolved / review</option><option value="all">All statuses</option>{statusKeys.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></label>
          {!record&&geographicCounts&&<label>Geographic relationship <select value={scope} onChange={e=>{setScope(e.target.value as ScopeKind|'all');setLimit(50);}}><option value="all">All supported scopes</option>{scopeKeys.filter(k=>k!=='neither'||region==='all'&&!county).map(k=><option key={k} value={k}>{scopeLabels[k]}</option>)}</select></label>}
          {['funding-pa','funding-other','funding-state-ems'].includes(selected)&&<label>Equipment references <select aria-label="Retained equipment category" value={equipmentFilter} onChange={e=>{setEquipmentFilter(e.target.value);setLimit(50);}}><option value="all">All records</option><option value="aed">AEDs</option><option value="monitor">Cardiac monitors</option><option value="cpr">Mechanical CPR</option><option value="ventilator">Ventilators</option></select></label>}
          {!scopeMismatch&&source.data&&(steps.size>0||step!=='all')&&<label className="block">Next verification step
           <select className="block min-h-11 max-w-full" value={step} onChange={e=>{setStep(e.target.value as Resolution|'all');setLimit(50)}}>
            <option value="all">All matching records ({matches.length})</option>
            {(Object.keys(resolutionLabels) as Resolution[]).map(id=><option key={id} value={id}>{resolutionLabels[id]} ({steps.get(id)??0})</option>)}
           </select>
          </label>}
          {!scopeMismatch&&source.data&&<CandidateFilter value={candidate} onChange={v=>{setCandidate(v);setGap('all');setFdid('all');setLimit(50);}} rows={byStep}/>}
          {showFdid&&!scopeMismatch&&source.data&&<label className="block">Historical department ID
           <select className="block min-h-11 max-w-full" value={fdid}
            onChange={e=>{setGap('all');setFdid(e.target.value as StationReview|'all');setLimit(50);}}>
            <option value="all">All single candidates ({filtered.length})</option>
            {(Object.keys(stationReviewLabels) as StationReview[]).map(id=>
             <option key={id} value={id}>{stationReviewLabels[id]} ({filtered.filter(r=>stationReview(r)===id).length})</option>)}
           </select>
          </label>}
          {showGap&&!scopeMismatch&&source.data&&<label className="block">First item to check
           <select aria-label="First item to check" className="block min-h-11 max-w-full" value={gap}
            onChange={e=>{setGap(e.target.value as StationReviewGap|'all');setLimit(50);}}>
            <option value="all">All matching IDs ({byFdid.length})</option>
            {(Object.keys(stationGapLabels) as StationReviewGap[]).map(id=>{
             const count=byFdid.filter(r=>r.stationReviewGap===id).length;
             return <option key={id} value={id} disabled={!count}>{stationGapLabels[id]} ({count})</option>;
            })}
           </select>
          </label>}
          <label>Search records <input aria-label="Search retained source records" value={search} onChange={e=>{setSearch(e.target.value);setLimit(50);}} placeholder="Source, award, UEI, FDID, route or model"/></label>
          {!route&&source.data&&!scopeMismatch&&!source.isError&&(selected==='funding-afg'||selected==='historical-stations')&&
           <HeldSourceReview key={selected+region+county} rows={rows} dataset={selected}/>}
          <p><a href={reconciliationSourceLedgerHref(selected,region==='all'?undefined:region)} download>Download {region==='all'?'complete national':region+' state'} source ledger (compressed JSON)</a></p>
          {source.isError?<p role="alert">Source ledger unavailable. <button type="button" onClick={()=>void source.refetch()}>Retry</button></p>:source.isPending?<p role="status">Loading source ledger…</p>:scopeMismatch?<p role="alert">Source ledger and destination index disagree. Evidence cannot be certified for this view. <button type="button" onClick={()=>{void source.refetch();void nation.refetch();if(region!=='all')void local.refetch();}}>Retry</button></p>:<><p data-testid="scoped-source-count" data-source-scope={region}>{fmt(rows.length)} matching source records · {fmt(scopedRows.length)} retained at this destination</p><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Source record</th><th>Status and reason</th><th>Provider relationship</th></tr></thead><tbody>{rows.slice(0,limit).map(row=><tr key={row.id} data-reconciliation-record={row.id}><td className="break-words">{row.id}{row.label&&<p>{row.label}</p>}{row.sourceScopeStates&&row.verifiedRouteCounties&&<div className="text-xs"><p>Source geography: {row.sourceScopeStates.join(', ')||'Not established'}{row.sourceCounty?' · county '+row.sourceCounty:''}</p><p>Verified provider-associated counties: {row.verifiedRouteCounties.join(', ')||'None established'}</p>{!record&&<p>{scopeLabels[independentRowScope(row,region,county)!]}</p>}</div>}<RetainedSourceRowFields row={row}/>{row.sourceCounties&&<p>Source-reported rate service counties (FIPS): {row.sourceCounties.join(', ')||'No exact match'}<small className="block">{row.sourceCountyBasis}</small></p>}{row.sourceCountyReported&&<p>Reported source jurisdiction: {row.sourceCountyReported}{row.sourceCounty?' · FIPS '+row.sourceCounty:' · county match unresolved'}{row.sourceCountyBasis&&<small className="block">{row.sourceCountyBasis}</small>}</p>}{!row.sourceCountyReported&&row.sourceCounty&&row.sourceCountyBasis&&<p>Source-address county: {row.sourceCounty}<small className="block">{row.sourceCountyBasis} · Not proof of provider identity, station or service area.</small></p>}{!!row.counties?.length&&<small>Associated county FIPS: {row.counties.join(', ')}</small>}</td><td>{labels[row.status]}<br/><small>{row.reason}</small><ResolutionStep dataset={selected} row={row}/></td><td>{row.routes?.map(r=><p key={r.state+'/'+r.route}><a href={href(r)+(data.datasets[selected]?.destination?'#'+data.datasets[selected].destination.section:'')}>{r.state}/{r.route}</a></p>)}{row.candidates?.map(r=><p key={r.state+'/'+r.route}><a href={href(r)}>Research candidate: {r.state}/{r.route}</a></p>)}</td></tr>)}</tbody></table></div>{rows.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+50)}>Show more records</button>}</>}
        </>}
      </div>}
    </div>}
  </details>;
}

export function RetainedSourceRowFields({row}:{row:Row}){return <>{row.equipmentReferences&&<RecoveredEquipmentReferences reference={row.equipmentReferences}/>} {row.fundingObservation&&<><AfgSourceFields observation={row.fundingObservation}/>{row.fundingObservation.federalGrantDetail&&<FederalGrantDetailFields record={row.fundingObservation.federalGrantDetail}/>} {row.fundingObservation.federalGrantArchive&&<FederalGrantArchiveFields record={row.fundingObservation.federalGrantArchive}/>}<FederalAwardEvidenceLookup awardNumber={row.fundingObservation.awardNumber} sourceState={row.sourceState} sourceRecipient={row.label}/></>} {row.paObservation&&<PaSourceFields observation={row.paObservation}/>} {row.physicianObservation&&<PhysicianOriginalSourceFields observation={row.physicianObservation}/>} {row.billingReference&&<RetainedOrganizationBilling key={row.id} reference={row.billingReference}/>} {row.eligibilityObservation&&<OfficialEligibilitySourceFields observation={row.eligibilityObservation}/>} {row.contactObservation&&<ArchivedContactSourceFields observation={row.contactObservation}/>} {row.operationalObservation&&<OperationalOriginalSourceFields observation={row.operationalObservation}/>} {row.clinicalFact&&<ClinicalFactSourceFields observation={row.clinicalFact}/>} {row.otherFundingObservation&&<><OtherFundingSourceFields observation={row.otherFundingObservation}/>{row.otherFundingObservation.kind==='federal-contract'&&<RetainedFederalAwardById id={row.otherFundingObservation.record.id}/>}</>} {row.stateEmsObservation&&<StateEmsSourceFields observation={row.stateEmsObservation}/>}{row.stationObservation&&<HistoricalStationSourceFields row={row}/>} {row.practiceObservation&&<PracticeSourceFields observation={row.practiceObservation}/>} {row.waRateObservation&&<WaRateOriginalSourceFields observation={row.waRateObservation}/>} </>;}
