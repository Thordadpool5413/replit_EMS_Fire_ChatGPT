import {heldOversightCredential,oversightByRole} from '../services/oversightReview';
import React,{useMemo,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import type {DepartmentMetric,ProviderEvidence} from '../data/providerProfileEvidence';
import {providerProfileHref,type ProviderProfileRef} from '../navigation/providerProfileUrl';
import {loadNationalDepartmentCoverage} from '../services/departmentCoverage';
import {clinicalProfileKey,hasUnresolvedMedicalRole,knownPhysicianNpis,physicianProviderNetwork,scopedClinicalProfiles,type ClinicalGeographyProfile} from '../services/clinicalGeographyEvidence';
import {formatProviderMetric} from '../services/providerCardIntelligence';
import {PhysicianCmsEvidence} from './profile/PhysicianCmsEvidence';
import {ProviderSourceLink} from './profile/ProviderSourceLink';

export function ClinicalObservationValue({metric}:{metric:DepartmentMetric}){
 const observation=metric.clinicalObservation;
 return <div className="pr-source-tile">
  <h4>{metric.label}</h4><strong>{formatProviderMetric(metric)}</strong>
  <p>Reporting period: {metric.reportingPeriod??'Not separately reported'}</p>
  {observation?<><p>{observation.kind==='outcome'?'Provider-reported clinical outcome':'Provider-reported care process'} · {observation.reporter}</p>
  <p>Cohort: {observation.cohort}</p>
  <p>Numerator: {observation.numerator??'Not reported'} · Denominator: {observation.denominator??'Not reported'}</p></>:<p>Published quality observation; structured cohort or scope has not been verified. Not included in comparable clinical outcome counts.</p>}
  {metric.context&&<p>{metric.context}</p>}
  <ProviderSourceLink source={metric.source}/>
 </div>;
}
export function ClinicalEvidenceProfile({entry}:{entry:ClinicalGeographyProfile}){
 return <article className="pr-source-tile">
  <h4><a href={providerProfileHref(entry.ref)+'#quality'}>{entry.name}</a></h4>
  <p>{entry.ref.state} · {entry.counties.length?'Directory county associations: '+entry.counties.join(', '):'County association unresolved'}</p>
  {oversightByRole(entry.roles).map(role=><div key={role.id}>
    <strong>{heldOversightCredential(role)&&'Service identity disputed · '}{role.person.name} · {role.role}</strong>
    <p>{role.scope}</p><p>License: {role.person.license} · NPI: {role.person.npi??'Not independently resolved'}</p>
    <p>Source observed: {role.observedOn}{role.reportedEffectiveOn&&' · Reported effective '+role.reportedEffectiveOn}</p>
    <ProviderSourceLink source={role.source}/>
    {role.corroboration.map((source,i)=><ProviderSourceLink key={source.url+':'+i} source={source}/>)}
   </div>)}
  {!entry.roles.length&&<p>Medical director relationship unverified; published provider quality evidence remains available.</p>}
  {knownPhysicianNpis({registryKey:clinicalProfileKey(entry.ref),registryName:entry.name,medicalOversight:entry.roles}).map(npi=><PhysicianCmsEvidence key={npi} npi={npi}/>)}
  {entry.quality.map((metric,i)=><ClinicalObservationValue key={metric.label+':'+i} metric={metric}/>)}
  {!entry.quality.length&&<p>No retained provider quality observation; physician records do not establish agency outcomes.</p>}
 </article>;
}
export function ClinicalEvidenceDirectory({profiles,state,county}:{profiles?:ClinicalGeographyProfile[];state:string;county?:string}){
 const [open,setOpen]=useState(false);
 const [search,setSearch]=useState('');
 const [mode,setMode]=useState('all');
 const [limit,setLimit]=useState(20);
 const scoped=useMemo(()=>scopedClinicalProfiles(profiles??[],state,county),[profiles,state,county]);
 const matches=useMemo(()=>scoped.filter(p=>{
  if(mode==='outcomes'&&!p.quality.some(q=>q.clinicalObservation?.scope==='provider'&&q.clinicalObservation.kind==='outcome'))return false;
  if(mode==='oversight'&&!p.roles.length)return false;
  if(mode==='quality'&&!p.quality.length)return false;
  if(mode==='unresolved'&&!hasUnresolvedMedicalRole(p))return false;
  return !search.trim()||[p.name,...p.roles.flatMap(r=>[r.person.name,r.person.npi??'',r.person.license]),...p.quality.map(q=>q.label)].join(' ').toLowerCase().includes(search.trim().toLowerCase());
 }),[scoped,mode,search]);
 return <details className="pr-panel min-w-0" open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Medical director directory and actual clinical observations</summary>
  <p className="pr-muted">Source-reported appointments and provider quality observations, not a ranking or proof of appointment tenure. County associations locate provider records; they do not make an agency outcome a county population statistic.</p>
  {open&&(!profiles?<p role="status">Actual clinical evidence projection unavailable in this edition.</p>:<>
  <p>{scoped.length.toLocaleString('en-US')} provider profiles with retained medical direction or quality evidence in this scope.</p>
  <label>Find physician, NPI, agency or measure <input value={search} onChange={e=>{setSearch(e.target.value);setLimit(20);}}/></label>
  <label>Evidence <select value={mode} onChange={e=>{setMode(e.target.value);setLimit(20);}}>
    <option value="all">All retained clinical evidence</option><option value="oversight">Medical oversight</option><option value="outcomes">Structured agency outcomes</option><option value="quality">All published quality observations</option><option value="unresolved">Named director without resolved NPI</option>
  </select></label>
  <p>{matches.length.toLocaleString('en-US')} matching provider records</p>
  <div className="pr-source-grid">{matches.slice(0,limit).map(entry=><ClinicalEvidenceProfile key={clinicalProfileKey(entry.ref)} entry={entry}/>)}</div>
  {!matches.length&&<p>No retained evidence matches this selection. Missing evidence is not zero activity.</p>}
  {matches.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+20)}>Show more records</button>}
  </>)}
 </details>;
}
export function PhysicianNetworkRows({profiles,npi,record}:{profiles:readonly ClinicalGeographyProfile[];npi:string;record?:ProviderProfileRef}){
 const network=physicianProviderNetwork(profiles,npi);
 return <div><h4>Physician NPI {npi} · {network.length} documented provider {network.length===1?'relationship':'relationships'}</h4>
 <ul>{network.map(p=><li key={clinicalProfileKey(p.ref)}>
  <a href={providerProfileHref(p.ref)+'#quality'}>{p.name}</a> · {p.ref.state}{record&&clinicalProfileKey(record)===clinicalProfileKey(p.ref)?' · This provider':''}
  {p.roles.map(role=><p key={role.id}>{role.role} · Source observed {role.observedOn}{role.reportedEffectiveOn&&' · Reported effective '+role.reportedEffectiveOn} · <ProviderSourceLink source={role.source}/></p>)}
 </li>)}</ul></div>;
}
export function PhysicianProviderNetwork({evidence,record}:{evidence?:ProviderEvidence;record?:ProviderProfileRef}){
 const npis=knownPhysicianNpis(evidence);
 const query=useQuery({queryKey:['national-department-clinical-coverage'],queryFn:loadNationalDepartmentCoverage,enabled:npis.length>0,staleTime:Infinity});
 if(!npis.length)return null;
 return <details className="pr-panel" data-testid="physician-provider-network"><summary>Other documented providers under medical oversight</summary>
  <p className="pr-muted">Exact individual NPI associations only. Multiple assignments do not establish concurrent appointments, clinical responsibility or shared outcomes.</p>
  {query.isPending?<p role="status">Loading documented relationships…</p>:query.isError?<p role="alert">Relationship network unavailable. <button type="button" onClick={()=>void query.refetch()}>Retry</button></p>:!query.data?.clinicalProfiles?<p>Relationship projection not available in this edition.</p>:npis.map(npi=><PhysicianNetworkRows key={npi} profiles={query.data.clinicalProfiles!} npi={npi} record={record}/>)}
 </details>;
}
