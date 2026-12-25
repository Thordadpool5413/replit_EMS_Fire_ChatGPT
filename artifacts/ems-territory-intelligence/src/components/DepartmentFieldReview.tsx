import {scopeText} from '../services/providerCompletion';
import {traceSearchTerms} from '../services/serviceReviewEvidence';
import {directoryChecks} from '../services/providerVerification';
import {FieldCheckList,ReviewBasis} from './profile/ProviderFieldChecks';
import {providerCurrency} from '../services/providerCardIntelligence';
import {billingRowText} from '../services/cmsAmbulanceEvidence';
import {PhysicalCoverage} from './PhysicalCoverage';
import {AddressRecovery} from './AddressRecovery';
import {reviewedProviderGeography} from '../services/reviewedProviderGeography';
import React,{useMemo,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {loadClassifiedProviderCatalog} from '../services/providerCatalog';
import {stateFips} from '../services/retainedGeographicScope';
import {CLINICAL_SERVICE_LEVELS,TRANSPORT_SERVICE_LEVELS} from '../services/providerServiceClassification';
import {matchesReviewScope,checks,fieldReviewRows,loadReviewRows,loadActivityRows,loadAwardRows,awardMatches,type Check} from '../services/fieldReview';
import {providerProfileHref} from '../navigation/providerProfileUrl';
import {DirectoryDesignation} from './ProviderServiceGeography';

export function DepartmentFieldReview({state,county}:{state:string;county?:string}){
 const [open,setOpen]=useState(false);
 const [chosen,setChosen]=useState('');
 const code=state==='all'?chosen:state;
 return <details className="cg-field-review" data-testid="department-field-review" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Department field review</summary>
  <p>Review the department’s operating role, billing organization and purchasing contacts separately. Confirm current services and equipment with the territory manager.</p>
  {open&&!county&&<PhysicalCoverage state={code||'all'} onSelect={setChosen}/>}
  {state==='all'&&<label>State or district<select value={chosen} onChange={e=>setChosen(e.target.value)}>
   <option value="">National coverage</option>{Object.keys(stateFips).sort().map(s=><option key={s}>{s}</option>)}
  </select></label>}
  {open&&Object.hasOwn(stateFips,code)&&<ReviewList key={code+'/'+county} state={code} county={county}/>}
 </details>;
}

function ReviewList({state,county}:{state:string;county?:string}){
 const [check,setCheck]=useState<Check>('all'),[term,setTerm]=useState(''),[limit,setLimit]=useState(12);
 const [kind,setKind]=useState('all'),[clinical,setClinical]=useState('all'),[transport,setTransport]=useState('all');
 const directory=useQuery({queryKey:['field-review-directory',state],queryFn:()=>loadClassifiedProviderCatalog(state,true),retry:1,staleTime:300000});
 const key=['field-review',state,directory.dataUpdatedAt];
 const facts=useQuery({queryKey:[...key,'eligibility'],enabled:!!directory.data,queryFn:()=>loadReviewRows(state,directory.data!,'eligibility'),retry:1});
 const categories=useQuery({queryKey:[...key,'presence'],enabled:!!directory.data,queryFn:()=>loadReviewRows(state,directory.data!,'presence'),retry:1});
 const activity=useQuery({queryKey:[...key,'nfirs',categories.dataUpdatedAt],enabled:!!directory.data&&!!categories.data,
  queryFn:()=>loadActivityRows(state,directory.data!,categories.data!),retry:1});
 const awards=useQuery({queryKey:[...key,'awards',categories.dataUpdatedAt],enabled:!!directory.data&&!!categories.data,
  queryFn:()=>loadAwardRows(state,directory.data!,categories.data!),retry:1});
 const directoryRows=useMemo(()=>fieldReviewRows(state,county,directory.data??[],facts.data,categories.data,activity.data,awards.data),[state,county,directory.data,facts.data,categories.data,activity.data,awards.data]);
 const rows=useMemo(()=>directoryRows.filter(r=>matchesReviewScope(r.provider,kind,clinical,transport)),[directoryRows,kind,clinical,transport]);
 if(directory.isPending)return <p role="status">Loading the directory…</p>;
 if(directory.isError)return <button type="button" onClick={()=>void directory.refetch()}>Retry directory</button>;
 const query=term.trim().toLowerCase();
 const filtered=rows.filter(r=>r.flags[check]&&(!query||r.awards.some(a=>awardMatches(a,query))||[r.provider.name,r.provider.city,r.provider.address,r.key,...(r.tier?.evidence.flatMap(e=>[e.npi,...e.codes])??[]),...(r.provider.serviceClassification?.observations.map(o=>o.credentialId)??[]),...traceSearchTerms(r.provider.serviceTrace),...(r.provider.aliases??[]),...(r.facts?.medicareTransportNpis??[])].some(v=>v?.toLowerCase().includes(query))));
 if(check==='tierSingle')filtered.sort((a,b)=>(b.tier?.latestYear??0)-(a.tier?.latestYear??0)||
  (b.tier?.latestUnits??0)-(a.tier?.latestUnits??0)||a.key.localeCompare(b.key));
 else if(check.startsWith('tier'))filtered.sort((a,b)=>(a.tier?.priority??3)-(b.tier?.priority??3));
 const missing=rows.some(r=>r.flags[check]===undefined);
 const loading=(check==='rescue'||check==='rescueWithoutDesignation')?activity.isFetching||categories.isFetching:
  (check==='awards'||check==='descriptions'||check==='adjustments')?awards.isFetching||categories.isFetching:
  facts.isFetching||categories.isFetching;
 const incomplete=directory.data.some(p=>!p.serviceClassification);
 return <>
  {incomplete&&<button type="button" onClick={()=>void directory.refetch()}>Retry service classifications</button>}
  {facts.isError&&<button type="button" onClick={()=>void facts.refetch()}>Retry billing and leadership data</button>}
  {categories.isError&&<button type="button" onClick={()=>void categories.refetch()}>Retry equipment and funding data</button>}
  {activity.isError&&<button type="button" onClick={()=>void activity.refetch()}>Retry incident reports</button>}
  {awards.isError&&<button type="button" onClick={()=>void awards.refetch()}>Retry award details</button>}
  <AddressRecovery state={state} county={county} providers={directory.data}/>
  <div className="cg-field-review__filters">
   <label>Department type<select value={kind} onChange={e=>{setKind(e.target.value);setLimit(12)}}>
    <option value="all">All types</option><option value="fire">Fire organization</option><option value="ems">EMS organization</option><option value="combined">Combined Fire and EMS organization</option>
    <option value="fire-medical">Fire with reported medical service</option>
    <option value="ems-scope">All EMS and fire medical services</option>
   </select></label>
   <label>Clinical level<select value={clinical} onChange={e=>{setClinical(e.target.value);setLimit(12)}}>
    <option value="all">All levels</option>{CLINICAL_SERVICE_LEVELS.map(v=><option key={v}>{v}</option>)}<option value="unknown">No level reported</option>
   </select></label>
   <label>Transport status<select value={transport} onChange={e=>{setTransport(e.target.value);setLimit(12)}}>
    <option value="all">All statuses</option>{TRANSPORT_SERVICE_LEVELS.map(v=><option key={v}>{v}</option>)}<option value="unknown">No status reported</option>
   </select></label>
   <label>Review focus<select value={check} onChange={e=>{setCheck(e.target.value as Check);setLimit(12)}}>
    {(Object.keys(checks) as Check[]).filter(k=>!county||!['unassigned','pendingCounty','disputedCounty','locatedCounty','missingSite'].includes(k)).map(k=>{
     const available=rows.every(r=>r.flags[k]!==undefined);
     return <option key={k} value={k} disabled={!available}>{checks[k]} · {available?rows.filter(r=>r.flags[k]).length:'unavailable'}</option>;
    })}
   </select></label>
   <label>Find a department<input type="search" placeholder="Name, location, NPI, billing code or award" value={term} onChange={e=>{setTerm(e.target.value);setLimit(12)}}/></label>
  </div>
  {kind==='ems-scope'&&<p>Includes EMS and combined organizations plus fire departments reporting clinical, transport or community paramedicine services. Confirm the current service level with the operator.</p>}
  {clinical!=='all'&&clinical!=='unknown'&&transport!=='all'&&transport!=='unknown'&&<p>Both selections must appear together in the same service report.</p>}
  {rows.some(r=>r.flags.tierSingle)&&check!=='tierSingle'&&<button type="button" className="workspace-button" onClick={()=>{setCheck('tierSingle');setLimit(12);setTerm('')}}>Review one missing designation · {rows.filter(r=>r.flags.tierSingle).length}</button>}
  {check==='tierSingle'&&!missing&&<p className="text-sm">Care level · {filtered.filter(r=>r.flags.tierLevel).length} · Transport · {filtered.filter(r=>r.flags.tierTransport).length}. Sorted by latest billing year, then service units that year. Units are not unique calls or patients.</p>}
  <p role="status">{missing?(loading?'Loading selected evidence…':'The selected evidence is unavailable.'):filtered.length+' matches in '+state+(county?' · County '+county:'')+' across '+rows.length+' department profiles.'}</p>
  <p>Medicare service units belong to a billing NPI. They cannot establish the operator, its transport status or call volume. A funding record does not confirm available funds.</p>
  {!missing&&<ul>{filtered.slice(0,limit).map(({provider:p,key,flags,tier,facts,categories,activity,awards,assessment})=><li key={key}>
   <a href={providerProfileHref(p.ref)}>{p.name}</a>
   <p>{[p.kind.toUpperCase(),p.address||p.city,p.pointBasis].filter(Boolean).join(' · ')}</p>
   <DirectoryDesignation row={p}/>
   {tier&&assessment&&check.startsWith('tier')&&<section className="my-2 space-y-2 rounded-md border border-current/25 p-3 text-sm break-words">
    <strong>{tier.title}</strong>
    {(tier.single||tier.issue==='conflict')&&p.serviceClassification&&<>
     <p>Reported · {[...p.serviceClassification.clinical,...p.serviceClassification.transport,...(p.serviceClassification.noMedicalReported?['No medical service']:[])].join(' / ')||'Review sources'}</p>
     {p.serviceClassification.observations.map((o,i)=><p className="text-xs" key={i}>{[o.original,o.source,o.credentialId,o.date||'Date unavailable'].filter(Boolean).join(' · ')}</p>)}
    </>}
    <p>{tier.question}</p>
    <p>Request · {tier.request}</p>
    {tier.evidence.map(e=><p key={e.npi+'/'+e.year} className="text-xs tabular-nums">{e.year} · NPI {e.npi} · {[e.ALS&&e.ALS.toLocaleString('en-US')+' ALS',e.BLS&&e.BLS.toLocaleString('en-US')+' BLS'].filter(Boolean).join(' / ')} billed service units · {e.codes.join(', ')}{tier.issue==='conflict'&&<span className="block">{facts?.sources?.some(source=>source.key==='NPI:'+e.npi)?'NPI appears in the provider identity sources. Verify the service dates.':'Check the billing agreement first. This NPI is absent from the provider identity sources.'}</span>}</p>)}
    <p className="text-xs">Billing identifies the payer record. Confirm the operator before assigning services or equipment.</p>
   </section>}
   {assessment&&<details className="min-w-0 break-words my-2 rounded-md border border-current/20 px-3">
    <summary className="cursor-pointer py-3 text-sm font-semibold">{scopeText[assessment.status]} · Review questions</summary>
    {tier&&!check.startsWith('tier')&&<p>{tier.question}</p>}
    <p>{assessment.basis||'No specific medical evidence identified'}</p>
    <p>{assessment.clinical?'Structured measures available':'No structured provider measure linked'} · {assessment.pediatric?'Pediatric cohort reported':'Pediatric scope requires separate review'}</p>
    {assessment.clinical&&<p>Outcomes · {assessment.outcomes} · Care processes · {assessment.processes} · Outcomes needing counts or context · {assessment.incompleteOutcomes}</p>}
    <ul className="space-y-2 pb-3 text-sm">{assessment.questions.map(q=><li key={q}>{q}</li>)}</ul>
   </details>}
   {activity&&<p data-testid="incident-activity"><strong>2024 NFIRS · FDID {activity.fdid}</strong> · {activity.rescueEms.toLocaleString('en-US')} rescue and EMS reports out of {activity.primary.toLocaleString('en-US')} primary reports. Department-wide reporting may be incomplete and cannot establish current clinical level or transport status.</p>}
   <ReviewBasis review={directoryChecks(p).review}/>
   <FieldCheckList items={directoryChecks(p).items}/>
   {flags.unassigned&&<div><strong>County unresolved</strong>
    {p.countyConflict&&<p>Registry {p.countyConflict.registry} · Street match {p.countyConflict.streetMatch}. Confirm which address is operational.</p>}
    {reviewedProviderGeography(p.ref).map(g=><p key={g.sourceId}>{g.candidateCountyFips.length?'Candidate counties '+g.candidateCountyFips.join(', '):'No confirmed county'} · {g.corroboratedAddress||g.researchAddress||g.scope} · {g.limitations}</p>)}
   </div>}
   {facts?.transportBilling?.length?<details className="break-words">
    <summary className="cursor-pointer py-2">Medicare transport billing · {[flags.billedALS&&'ALS',flags.billedBLS&&'BLS'].filter(Boolean).join(' / ')||'Other transport'} · NPI {facts.medicareTransportNpis.join(', ')}</summary>
    {facts.transportBilling.map(r=><p key={[r.npi,r.code,r.place].join('/')}>{r.year} · NPI {r.npi} · {billingRowText(r)}</p>)}
    <p>Confirm the operator and current clinical level with the department.</p>
   </details>:!!facts?.medicareTransportNpis.length&&<p>2024 Medicare transport billing · NPI {facts.medicareTransportNpis.join(', ')}</p>}
   {flags.billing&&<strong>Who operates the transporting units and where are they based?</strong>}
   <p>{[flags.stations&&'Station information',flags.leaders&&'Named contact',flags.funding&&'Funding',flags.purchasing&&'Procurement',flags.equipment&&'Equipment',categories?.includes('lifecycleDate')&&'Lifecycle date'].filter(Boolean).join(' · ')}</p>
   {flags.inventory&&facts&&<p>Equipment inventory · {facts.sourcedCurrentDeviceRows} source records · {facts.datedInventoryObservationRows} with dated owner and deployment details. Confirm installed quantities and replacement timing.</p>}
   {!!awards.length&&<details className="min-w-0 [overflow-wrap:anywhere]" data-testid="department-awards">
    <summary className="cursor-pointer py-3">Awards and transactions ({awards.length})</summary>
    <p>Records may overlap and include adjustments. Confirm the current balance, equipment in use and who can approve a purchase.</p>
    {awards.map((a,i)=><article className="border-t py-2" key={i}>
     {query&&awardMatches(a,query)&&<p><strong>Matches your search</strong></p>}
     <strong>{a.status} · {providerCurrency.format(a.amount!)}</strong>
     <p>{[a.awardedOn,a.fiscalYear&&'FY '+a.fiscalYear,a.title,a.recipient].filter(Boolean).join(' · ')}</p>
     {a.equipmentSource&&<p>{a.equipmentSource.role.replaceAll('-',' ')} · {a.equipmentSource.text}</p>}
     <p>{[a.amountBasis,a.fundingStatus,a.basis].filter(Boolean).join(' ')}</p>
     <a href={a.source.url} target="_blank" rel="noopener noreferrer">{a.source.label} · {a.source.date}</a>
    </article>)}
   </details>}
   {flags.lifecycle&&<strong>Confirm the installed equipment, replacement date and purchasing authority.</strong>}
  </li>)}</ul>}
  {!missing&&filtered.length>limit&&<button type="button" className="workspace-button" onClick={()=>setLimit(n=>n+12)}>Show more departments</button>}
 </>;
}
