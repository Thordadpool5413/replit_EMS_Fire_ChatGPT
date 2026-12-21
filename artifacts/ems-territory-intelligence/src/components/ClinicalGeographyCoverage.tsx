import {DepartmentFieldReview} from './DepartmentFieldReview';
import {DirectoryEvidenceFilter} from './DirectoryEvidenceFilter';
import React,{useState} from 'react';
import {DepartmentResults} from './DepartmentDirectory';
import {stateFips} from '../services/retainedGeographicScope';
import {ProviderServiceGeography} from './ProviderServiceGeography';
import {UsfaGeographicOperations} from './UsfaGeographicOperations';
import './ClinicalGeographyCoverage.css';
import {ClinicalEvidenceDirectory} from './ClinicalEvidenceDirectory';
import {physicianCandidateCount,physicianCandidateRows} from '../services/physicianCandidateCoverage';
import {HeldClinicalRosterDirectory} from './HeldClinicalRosterDirectory';
import { HistoricalStationSourceRecords } from './HistoricalStationSourceRecords';
import {FederalGrantArchiveGeography} from './RetainedFederalGrantArchive';
import {RetainedFederalGrantGeography} from './RetainedFederalGrantDetail';
import {RetainedFederalGeography} from './RetainedFederalAwardDetail';
import {FederalSpendingDiscovery} from './FederalSpendingDiscovery';
import { NationalReconciliationPanel } from './NationalReconciliationPanel';
import { useQuery } from '@tanstack/react-query';
import type {PhysicianApiReceipt} from '../services/physicianCmsEvidence';
import { HeartPulse } from 'lucide-react';
import { coverageLabels,loadDepartmentCoverage,loadNationalDepartmentCoverage,loadFundingReconciliation,loadOperationsReconciliation,fundingSources,type Coverage,type EvidenceCategory,type FundingSource } from '../services/departmentCoverage';

const fields=Object.keys(coverageLabels) as (keyof typeof coverageLabels)[];
const clinicalFields=['profiles','medicare','medicaid','directorNpi','agencyOutcomes'] as const;
function Counts({counts,keys=fields}:{counts:Coverage;keys?:readonly (keyof typeof coverageLabels)[]}){
  return <dl className="cg-coverage__metrics">{keys.map(key=><div key={key}><dt>{coverageLabels[key]}</dt><dd>{counts[key]?.toLocaleString('en-US')??'Not loaded'}</dd></div>)}</dl>;
}
export function PhysicianApiQueryReceipts({queries}:{queries:readonly PhysicianApiReceipt[]}){
 return <details className="min-w-0"><summary>Retained official physician CMS query receipts</summary><p>Exact retained national NPI queries. No published rows does not mean zero activity, zero billing or a quality score. These are query receipts, not additional physician records or provider outcomes.</p><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Individual NPI</th><th>Dataset</th><th>Reporting period</th><th>Published rows</th><th>Source</th></tr></thead><tbody>{queries.map(q=><tr key={q.npi+'/'+q.kind}><td>{q.npi}</td><td>{q.kind}</td><td>{q.reportingPeriod}</td><td>{q.matchedRows===0?'No published rows':q.matchedRows}</td><td>{q.queryUrl.startsWith('https://data.cms.gov/')&&<a href={q.queryUrl} target="_blank" rel="noreferrer">CMS query</a>}<small className="block">Observed {q.observedOn} · Published {q.publicationDate}</small></td></tr>)}</tbody></table></div></details>;
}
/** Reuse the canonical directory evidence filter at the existing geographic destination. */
function GeographicEvidenceProfiles({state,county,counts}:{state:string;county?:string;counts?:Coverage}){
  const [category,setCategory]=useState<EvidenceCategory|''>('');
  // The state & county catalog and the national aggregate use the same retained route memberships.
  const states=state==='all'?Object.keys(stateFips):[state];
  return <details><summary>Find individual providers by retained evidence</summary>
    <p>Choose an intelligence category to open the matching provider records. Territory managers confirm the underlying information; the results reflect retained source evidence, not current ownership or purchasing intent.</p>
    <DirectoryEvidenceFilter value={category} onChange={setCategory} counts={counts} selectOnly/>
    {category&&<DepartmentResults compact agencies={[]} evidenceCategory={category} states={states} scope={{state,countyFips:county??'',city:'',zip:'',category:'all',query:''}}/>}
  </details>;
}
export function ClinicalGeographyCoverage({state='all',county}:{state?:string;county?:string}){
  const query=useQuery({queryKey:['national-department-clinical-coverage'],queryFn:loadNationalDepartmentCoverage,staleTime:Infinity});
  const localQuery=useQuery({queryKey:['department-coverage',state],queryFn:()=>loadDepartmentCoverage(state),enabled:state!=='all',staleTime:Infinity});
  const funding=useQuery({queryKey:['retained-funding-reconciliation',state,county],queryFn:()=>loadFundingReconciliation(state,county),staleTime:Infinity});
  const fundingData=funding.data;
  const operations=useQuery({queryKey:['retained-operations-reconciliation',state,county],queryFn:()=>loadOperationsReconciliation(state,county),staleTime:Infinity});
  const operationsData=operations.data;
  const counts=state==='all'&&!county?query.data?.national:localQuery.data?.[county??state];
  const active=state==='all'&&!county?query:localQuery;
  const reconciliation=query.data?.physicianReconciliation;
  const candidates=query.data?.physicianCandidateCoverage;
  const candidateCount=candidates?physicianCandidateCount(candidates,state,county):undefined;
  const candidateRows=candidates?physicianCandidateRows(candidates,state,county):undefined;
  const localPhysicians=reconciliation?Object.values(reconciliation.byNpi).filter(entry=>entry.routes.some(route=>(state==='all'||route.state===state)&&(!county||route.counties.includes(county)))).length:undefined;
  return <section className="cg-coverage" aria-label="Clinical and billing evidence by geography">
    <h3 className="cg-coverage__title"><HeartPulse size={18} aria-hidden="true"/> Provider intelligence · {county?'County '+county:state==='all'?'United States':state}</h3>
    <ProviderServiceGeography state={state} county={county}/>
    <DepartmentFieldReview key={state+"/"+county} state={state} county={county}/>
    <details className="cg-coverage__scope"><summary>How to read this coverage</summary><p>Distinct provider profiles with retained evidence. A physician may oversee multiple agencies. Physician billing and MIPS figures are not aggregated as EMS agency outcomes or claims. Missing evidence is not a zero outcome or an eligibility determination.</p></details>
    {active.isPending?<p role="status">Loading source-linked coverage…</p>:active.isError?<p role="status">Provider evidence coverage unavailable. <button type="button" onClick={()=>void active.refetch()}>Retry</button></p>:counts?<><Counts counts={counts} keys={clinicalFields}/><p className="cg-coverage__claim-note">Medicare and Medicaid figures count provider profiles already in this geography that have a retained claim on a linked billing identity. The claim is not a denial rate, and it is not used to assign a county. Identities without a verified provider route stay unassigned. Medicaid years have no source county.</p><details><summary>All mapped evidence categories</summary><Counts counts={counts}/></details></>:<p>Coverage for this jurisdiction is unavailable.</p>}
    {(state==='all'&&!county||Object.hasOwn(stateFips,state))&&<GeographicEvidenceProfiles key={state+':'+(county??'')} state={state} county={county} counts={counts}/>}
    <details className="cg-coverage__evidence">
    <summary>Complete provider, station, funding &amp; source details</summary>
    <div className="cg-coverage__library">
    {query.isError&&<p role="status">National clinical detail temporarily unavailable. Local source-linked coverage remains independent. <button type="button" onClick={()=>void query.refetch()}>Retry clinical detail</button></p>}
    <ClinicalEvidenceDirectory profiles={query.data?.clinicalProfiles} state={state} county={county}/>
    {!county&&state==='all'&&query.data?.physicianApiQueries&&<PhysicianApiQueryReceipts queries={query.data.physicianApiQueries}/>}
    <HeldClinicalRosterDirectory rows={query.data?.heldClinicalRoster} resolved={query.data?.resolvedClinicalRoster} state={state} county={county}/>
    {candidates&&<details><summary>Retained physician identity candidate coverage</summary><p>Source observation {candidates.observedOn}. These are unconfirmed research rows, not distinct verified clinicians, medical directors or provider relationships.</p>{candidateCount===undefined?<p>Source geography is state-level only; no county or provider assignment is established.</p>:<dl className="cg-coverage__metrics"><div><dt>Candidate rows in this geography</dt><dd>{candidateCount.toLocaleString('en-US')}</dd></div></dl>}{candidateRows?.length?<ul>{candidateRows.map((row,index)=><li key={row.state+'/'+row.npi+'/'+index}><strong>{row.registryName}</strong> · NPI {row.npi} · {row.state} · Unconfirmed identity candidate</li>)}</ul>:candidateCount!==undefined&&candidateRows===undefined?<p>Professional identity details unavailable in this cached edition.</p>:null}<p>No license identifier, individual source URL, county, confirmed medical-director role, provider affiliation or contact details are included. Not eligible for confirmed clinical, provider or sales calculations.</p></details>}
    {reconciliation&&<details><summary>Retained physician CMS reconciliation</summary><dl className="cg-coverage__metrics">
      <div><dt>Distinct physicians linked in this geography</dt><dd>{localPhysicians?.toLocaleString('en-US')}</dd></div>
      {!county&&state==='all'&&<><div><dt>Retained physician identities nationally</dt><dd>{reconciliation.retainedNpis.toLocaleString('en-US')}</dd></div><div><dt>Retained identities without a verified provider route</dt><dd>{reconciliation.unlinkedNpis.toLocaleString('en-US')}</dd></div></>}
    </dl><p className="pr-muted">These are distinct physician identities in the retained CMS snapshot, not provider totals. Unlinked identities are acquired evidence awaiting a verified relationship, not unavailable records. County counts overlap.</p></details>}
    {!county&&state==='all'&&query.data?.organizationReconciliation&&<details><summary>Retained Medicare and Medicaid billing reconciliation</summary><dl className="cg-coverage__metrics">
      <div><dt>Retained billing identities</dt><dd>{query.data.organizationReconciliation.retainedNpis.toLocaleString('en-US')}</dd></div>
      <div><dt>Billing identities linked to provider routes</dt><dd>{query.data.organizationReconciliation.linkedNpis.toLocaleString('en-US')}</dd></div>
      <div><dt>Retained billing identities without a verified provider route</dt><dd>{query.data.organizationReconciliation.unlinkedNpis.toLocaleString('en-US')}</dd></div>
    </dl><p className="pr-muted">Distinct NPI identities in the retained billing files, not the number of agencies and not a denial rate. Unlinked records stay unassigned. They are not missing information, and they are not placed in a county. Medicaid years have no source county.</p></details>}
    <details><summary>Retained operational and equipment evidence</summary>
      <p className="pr-muted">Provider associations are not station-level inventory or verified current personnel. Historical station counts are source observations; county totals may overlap.</p>
      {operations.isPending?<p role="status">Loading retained operations…</p>:operations.isError?<p role="status">Operations reconciliation unavailable. <button type="button" onClick={()=>void operations.refetch()}>Retry</button></p>:operationsData&&<dl className="cg-coverage__metrics">{([
        ['Profiles with archived operating contacts',operationsData.profilesWithContacts],
        ['Profiles with linked billing organization contacts',operationsData.profilesWithBillingContacts],
        ['Profiles with named leadership',operationsData.profilesWithNamedLeadership],
        ['Profiles with equipment observations',operationsData.profilesWithEquipment],
        ['Profiles with procurement observations',operationsData.profilesWithProcurement],
        ['Profiles with operational observations',operationsData.profilesWithOperations],
        ['Linked historical station rows',operationsData.linkedHistoricStationRows],
        ['Retained historical station rows',operationsData.retainedHistoricStationRows],
        ['Station identity conflicts',operationsData.identityConflictStationRows],
        ['Unmatched station rows',operationsData.unmatchedStationRows],
        ['Station rows without retained phone or historical measure',operationsData.noHistoricalMeasureRows],
      ] as [string,number|undefined][]).filter(([,value])=>value!==undefined).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value?.toLocaleString('en-US')}</dd></div>)}</dl>}
      {operationsData&&!operations.isError&&<UsfaGeographicOperations summary={operationsData.usfa} population={operationsData.profiles} onRetry={()=>void operations.refetch()}/>}
    </details>
    <details><summary>Retained funding reconciliation</summary>
      <p className="pr-muted">{county?'County figures include verified source-reported jurisdictions and verified provider routes. Unverified candidates alone do not establish county scope. Each source row is counted once per county; county totals can overlap. These are source observations, not verified agency awards or funding dollars.':'Retained source rows, not unique grants or funding dollars. Unresolved recipients are not missing data. Duplicate observations and ineligible source rows are not counted as additional awards.'}</p>
      {funding.isPending?<p role="status">Loading retained funding reconciliation…</p>:funding.isError?<p role="status">Funding reconciliation unavailable. <button type="button" onClick={()=>void funding.refetch()}>Retry</button></p>:fundingData&&<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Source</th><th>Retained rows</th><th>Linked</th><th>Ambiguous</th><th>Unmatched</th><th>Review required</th><th>Excluded</th><th>Duplicates</th></tr></thead><tbody>{(Object.keys(fundingSources) as FundingSource[]).map(source=>{const c=fundingData[source];return <tr key={source}><th scope="row">{fundingSources[source]}</th>{[c.sourceRows,c.linked,c.ambiguous,c.unmatched,c.review_required,c.outside_eligible_scope,c.duplicate_observation].map((count,i)=><td key={i}>{count.toLocaleString('en-US')}</td>)}</tr>})}</tbody></table></div>}
    </details>
    <HistoricalStationSourceRecords state={state} county={county}/>
    <NationalReconciliationPanel state={state} county={county}/>
    <RetainedFederalGeography state={state} county={county}/>
    <RetainedFederalGrantGeography state={state} county={county}/>
    <FederalGrantArchiveGeography state={state} county={county}/>
    <details><summary>Federal awards and spending research for this geography</summary><FederalSpendingDiscovery key={state+':'+(county??'')} agencies={[]} scope={{state,county}}/></details>
    {!county&&state==='all'&&query.data&&<details><summary>State and DC evidence by category</summary><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>State</th>{fields.map(key=><th key={key}>{coverageLabels[key]}</th>)}</tr></thead><tbody>{Object.entries(query.data.states).sort(([a],[b])=>a.localeCompare(b)).map(([code,c])=><tr key={code}><th scope="row">{code}</th>{fields.map(k=><td key={k}>{c[k]?.toLocaleString('en-US')??'Not loaded'}</td>)}</tr>)}</tbody></table></div></details>}
    </div>
    </details>
  </section>;
}
