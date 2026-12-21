import {firstFollowUp,followUpKeys,followUpLabels,reviewKeys,reviewLabels,serviceReview,serviceReviewNote} from '../services/serviceReviewEvidence';
import {ReviewBasis} from './profile/ProviderFieldChecks';
import {rosterIdentity} from '../services/rosterOperatingNames';
import {useServiceNavigation} from './ServiceNavigation';
import {providerProfileHref} from '../navigation/providerProfileUrl';
import {useNationalSourceDirectory} from '../hooks/useNationalSourceDirectory';
import {loadClassifiedProviderCatalog,type DirectoryServiceFilter,type DirectoryProvider} from '../services/providerCatalog';
import {serviceMetrics} from '../services/providerSegmentationCoverage';
type Metric=Omit<ReturnType<typeof serviceMetrics>['main'][number],'matches'|'filter'>&{filter:DirectoryServiceFilter;matches:(row:DirectoryProvider)=>boolean};

export function DirectoryDesignation({row}:{row:DirectoryProvider}){
 const s=row.serviceClassification;
 if(!s)return <p>Service classification unavailable</p>;
 const lead=row.serviceTrace&&firstFollowUp(serviceReview(s,row.serviceTrace));
 const pairs=[...new Set(s.observations.flatMap(o=>(o.clinical??[]).flatMap(level=>
  (o.transport??[]).map(mode=>level+' · '+mode))))];
 return <p className="text-sm break-words">Clinical: {s.clinical.join(', ')||'Not reported'} · Transport: {s.transport.join(', ')||'Not reported'}
 {lead&&<span className="block font-medium" data-testid="directory-service-lead">Verify · {followUpLabels[lead]}</span>}
 {s.conflictingMedicalScope?' · Conflicting medical scope':s.noMedicalReported?' · No medical services reported':''}
 {s.communityParamedicine?' · Community paramedicine':''}
 {s.observations.some(o=>o.basis==='tx-provider-license')&&<span className="block">Texas EMS provider license on file. Confirm clinical level and transport separately.</span>}
 {s.observations.map(o=>rosterIdentity(row.ref,o)).filter(Boolean).map(label=><span className="block" key={label}>{label}</span>)}
 {pairs.length>0?<span className="block font-medium" data-testid="reported-service-pairs">Reported together: {pairs.join(' / ')}</span>:
 s.clinical.length>0&&s.transport.length>0?<span className="block">No linked clinical and transport designation reported</span>:null}</p>;
}

function StateChoice({metric}:{metric:Metric}){
 const {manifest,error,retry}=useNationalSourceDirectory();
 const [code,setCode]=React.useState('');
 if(error)return <button type="button" onClick={retry}>Reload state list</button>;
 if(!manifest)return <p role="status">Loading states…</p>;
 return <><label>Browse {metric.label} by state
 <select className="block max-w-full min-h-11" value={code} onChange={e=>setCode(e.target.value)}>
 <option value="">Select a state</option>
 {Object.keys(manifest.byState).sort().map(k=><option key={k} value={k}>{manifest.stateNames[k]||k}</option>)}
 </select></label>{code&&<Matches key={code} state={code} metric={metric} national/>}</>;
}

async function classifiedDirectory(state:string){
  const rows=await loadClassifiedProviderCatalog(state,true);
  if(rows.some(r=>!r.serviceClassification))throw Error('Incomplete classification edition');
  return rows;
}

function Matches({state,county,metric,national=false}:{state:string;county?:string;metric:Metric;national?:boolean}){
 const [limit,setLimit]=React.useState(20);
 const q=useQuery({queryKey:['service-drill',state],queryFn:()=>classifiedDirectory(state),staleTime:Infinity,retry:1});
 const rows=React.useMemo(()=>(q.data??[]).filter(r=>!county||r.county===county||r.otherPlaces?.some(place=>place.county===county)).filter(metric.matches).sort((a,b)=>a.name.localeCompare(b.name)),[q.data,county,metric]);
 if(q.isPending)return <p role="status">Loading providers…</p>;
 if(q.isError)return <button type="button" onClick={()=>void q.refetch()}>Directory unavailable. Retry</button>;
 if(metric.filter.review&&q.data.some(r=>!r.serviceTrace))return <p role="alert">Service evidence is incomplete for this state. Reload the directory before reviewing results.</p>;
 return <><p role="status">{state} {county} · {metric.label} · {rows.length.toLocaleString('en-US')} matches</p>
 {!national&&rows.length!==metric.count&&<p role="alert">The directory and summary counts differ. Reload to check the current edition.</p>}
 <ul className="space-y-2">{rows.slice(0,limit).map(row=><li className="break-words" data-service-route={[row.ref.state,row.ref.source,row.ref.id].join('/')} key={row.ref.source+'/'+row.ref.id}>
 <a href={providerProfileHref(row.ref)}>{row.name}</a> · {row.city} · {row.kind}
 <DirectoryDesignation row={row}/>
 {row.serviceTrace&&row.serviceClassification&&<ReviewBasis review={serviceReviewNote(row.serviceClassification,row.serviceTrace)}/>}</li>)}</ul>
 {rows.length>limit&&<button className="workspace-button min-h-11" type="button" onClick={()=>setLimit(n=>n+20)}>Show more providers</button>}</>;
}

import React from 'react';
import {useQuery} from '@tanstack/react-query';
import {loadServiceSegmentation,serviceSegmentationForArea} from '../services/providerSegmentationCoverage';
function ClassificationSummary({state,county}:{state:string;county?:string}){
 const {metric:selected,selectMetric:choose}=useServiceNavigation();
 const scope=state+'/'+(county??'')+'/';
 const q=useQuery({queryKey:['geographic-service-segmentation',state],queryFn:()=>loadServiceSegmentation(state),staleTime:Infinity});
 const counts=q.data&&serviceSegmentationForArea(q.data,state,county);
 if(q.isPending)return <p role="status">Loading reported service classifications…</p>;
 if(q.isError)return <p role="status">Reported service classifications unavailable. <button type="button" onClick={()=>void q.refetch()}>Retry</button></p>;
 if(!counts)return <p>No directory provider associations in this published geographic service summary. This is not proof of no service.</p>;
 const {main,details}=serviceMetrics(counts);
 const trace=county?q.data?.review?.counties[county]:q.data?.review?.total;
 const followUp:Metric[]=trace?reviewKeys.map(key=>({
  label:reviewLabels[key],count:trace[key],filter:{context:'all',clinical:'all',transport:'all',review:key},
  matches:row=>!!row.serviceTrace&&!!row.serviceClassification&&serviceReview(row.serviceClassification,row.serviceTrace)[key],
 })):[];
 const conversations=followUp.filter(m=>followUpKeys.some(k=>m.filter.review===k)||m.filter.review==='pending');
 const evidence=followUp.filter(m=>!conversations.includes(m));
 const dl=(rows:Metric[])=> <dl className="cg-coverage__metrics">{rows.map(m=><div key={m.label}>
 <dt>{m.label}</dt><dd><button type="button" className="min-h-11 underline disabled:no-underline" disabled={!m.count}
 aria-label={m.label+' · '+m.count+' providers'} aria-pressed={selected===m.label}
 onClick={()=>selected===m.label?choose(''):choose(m.label,m.filter)}>{m.count.toLocaleString('en-US')}</button></dd></div>)}</dl>;
 function results(list:Metric[]){
  const m=list.find(item=>item.label===selected);
  if(!m)return null;
  return <section key={scope+selected} aria-label={m.label+' directory'} className="p-2 min-w-0">
  <button type="button" className="workspace-button min-h-11" onClick={()=>choose('')}>Close list and clear selection</button>
  {state==='all'?<StateChoice metric={m}/>:<Matches metric={m} state={state} county={county}/>}</section>;
 }
 return <section aria-label="Reported provider service classifications" data-testid="geographic-service-segmentation"><h4>Organization, ALS, BLS and transport classifications</h4>
 <p>Select a count to browse providers. Clinical and transport lists can overlap. Pairings require the same source designation.</p>
 {dl(main)}{results(main)}
 {trace&&<details data-testid="service-review-geography"><summary>Service evidence to verify</summary>
 <section className="my-2 min-w-0" data-testid="service-follow-up">
 <h5 className="font-semibold">Start a service conversation</h5>
 <p>Each profile with an EMS clue and no reported service designation appears once below the total. Start with billing, then staffing, roster, response history or registration. Open Sources for the other records.</p>
 {dl(conversations)}{results(conversations)}
 </section>
 <h5 className="font-semibold">Compare supporting records</h5>
 <p>For the {counts.noSourceClassification.toLocaleString('en-US')} profiles without a designation, the first three counts separate matching source types, other records and organization only. Firefighting, staffing, billing and scope counts cover the entire directory and can overlap.</p>
 <p>Multiple sources means matching registration and billing NPIs, or at least two of rescue/EMS activity, EMS-only staffing and ambulance records. Confirm the operator and date before assigning a role.</p>
 {dl(evidence)}{results(evidence)}</details>}
 <details><summary>Reported service pairings and evidence gaps</summary>{dl(details)}{results(details)}</details>
 <p className="pr-muted">Distinct directory providers with retained source-reported designations. Organization kind is the directory category, not clinical capability or operating status. Reported service segments and county memberships can overlap. A provider's designation is not proof of county-wide service or current operating authority. Unknown is not absence.</p></section>;
}

import {rosterServiceObservation} from '../services/providerServiceClassification';
import {byProfileCounty,rosterCountyMatch,rosterReview,rosterDepartments,isRateState,scheduleAccounts} from '../services/retainedRosterReview';

function LocalRoster({state,county}:{state:string;county?:string}){
 const {manifest}=useNationalSourceDirectory();
 const [limit,setLimit]=React.useState(15);
 const rates=isRateState(state);
 const [level,setLevel]=React.useState(''),[mode,setMode]=React.useState('');
 const scoped=!!county&&byProfileCounty(state);
 const review=React.useMemo(()=>rosterReview(state,scoped?undefined:county,manifest?.countyNames),[state,county,manifest,scoped]);
 const [opened,setOpened]=React.useState(false);
 const [search,setSearch]=React.useState('');
 const links=useQuery({queryKey:['service-drill',state],enabled:opened&&!!review,
  queryFn:()=>classifiedDirectory(state),staleTime:Infinity,retry:1});
 const departments=React.useMemo(()=>rates?scheduleAccounts(state,links.data??[]):rosterDepartments(state,links.data??[]),[state,links.data,rates]);
 if(!review?.rows.length)return null;
 const {source,columns,isSchedule}=review;
 const keyIndex=columns.indexOf(isSchedule?'npi':'licenseId');

 const rows=scoped?review.rows.filter(row=>{const account=departments.get(String(row[keyIndex]));return rosterCountyMatch(state,county!,account)}):review.rows;
 const term=search.trim().toLowerCase();
 const records=rows.map(row=>({row,designation:rosterServiceObservation(state,String(row[keyIndex]))}));
 const levels=[...new Set(records.flatMap(r=>r.designation?.clinical??[]))];
 const modes=[...new Set(records.flatMap(r=>r.designation?.transport??[]))];
 const filtered=records.filter(({row,designation})=>
  (!term||row.some(value=>String(value??'').toLowerCase().includes(term)))&&
  (!level||designation?.clinical?.some(v=>v===level))&&(!mode||designation?.transport?.some(v=>v===mode)));

 return <details onToggle={event=>setOpened(event.currentTarget.open)} className="min-w-0 border-t py-2 [overflow-wrap:anywhere]" data-testid="local-roster">
  <summary className="min-h-11 cursor-pointer">{scoped?(isSchedule?'Ground ambulance schedules by billing profile county':'Agency roster by department profile county'):isSchedule?'Ground ambulance rate schedule':'Source roster'}{(!scoped||links.isSuccess)&&<> · {rows.length} {county?'county':'state'} records</>}</summary>
  <p><a href={source.directoryUrl}>{source.authority}</a> · Observed {source.observedOn}</p>
  {(!scoped||isSchedule)&&<p>{isSchedule?'Scheduled codes can include future rates. They do not establish operating capability.':'Records include unmatched agencies. County refers to the source address or listing. Confirm operating locations and current service with the agency.'} Counts are separate from unique directory providers.</p>}
  {scoped&&!isSchedule&&<p>Grouped by the linked department’s primary county. The source omits county. Unmatched and disputed records remain in the state roster.</p>}
  {scoped&&isSchedule&&<p>Grouped by the billing profile’s primary county. Rates may apply elsewhere. Unlinked rows remain in the state schedule.</p>}
  {links.isFetching&&<p role="status">Checking profile links…</p>}
  <label className="block">Search this source
   <input type="search" className="block w-full min-h-11 px-2 border rounded" value={search} onChange={e=>{setSearch(e.target.value);setLimit(15)}} placeholder={isSchedule?'Name, billing NPI or code':'Agency, city or license ID'}/>
  </label>
  {(levels.length>0||modes.length>0)&&<fieldset className="grid gap-2 py-2 sm:grid-cols-2">
   <legend>Reported on the same roster record</legend>
   {levels.length>0&&<label className="min-w-0">Clinical level
    <select className="block min-h-11 w-full rounded border px-2" value={level} onChange={e=>{setLevel(e.target.value);setLimit(15)}}>
     <option value="">All levels</option>{levels.map(v=><option key={v}>{v}</option>)}
    </select></label>}
   {modes.length>0&&<label className="min-w-0">Transport
    <select className="block min-h-11 w-full rounded border px-2" value={mode} onChange={e=>{setMode(e.target.value);setLimit(15)}}>
     <option value="">All transport statuses</option>{modes.map(v=><option key={v}>{v}</option>)}
    </select></label>}
  </fieldset>}
  {(!scoped||links.isSuccess)&&<p role="status">{filtered.length} of {rows.length} source records</p>}
  {links.isError&&<button type="button" className="workspace-button min-h-11" onClick={()=>void links.refetch()}>Retry department links</button>}
  <ul>{filtered.slice(0,limit).map(({row,designation})=>{
   const provider=departments.get(String(row[keyIndex]));
   return <li key={String(row[keyIndex])} className="border-t py-2">
   <strong>{String(row[columns.indexOf('name')])}</strong>
   {designation&&<p className="font-medium">Roster record · {[...(designation.clinical??[]),...(designation.transport??[]),...(designation.communityParamedicine?['Community paramedicine']:[])].join(' · ')||designation.original}</p>}
   <p>{columns.flatMap((col,j)=>col==='name'||row[j]==null||row[j]===''?[]:[col.replace(/[A-Z]/g,c=>' '+c.toLowerCase())+' · '+(Array.isArray(row[j])?row[j].join(', '):String(row[j]))]).join(' | ')}</p>
   {(provider?<><a className="inline-flex items-center min-h-11 underline" href={providerProfileHref(provider.ref)}>Open {isSchedule?'billing profile · ':''}{provider.name} · {provider.kind.toUpperCase()}</a>
    {!isSchedule&&<DirectoryDesignation row={provider}/>}</>:links.isSuccess?<p>{isSchedule?'No unique billing profile link':provider===null?'Multiple department matches':'Department link unresolved'}</p>:null)}
  </li>})}</ul>
  {limit<filtered.length&&<button type="button" className="workspace-button min-h-11" onClick={()=>setLimit(n=>n+15)}>Show more source records</button>}
 </details>;
}

export function ProviderServiceGeography(props:{state:string;county?:string}){
 return <><ClassificationSummary {...props}/><LocalRoster key={props.state+'/'+props.county} {...props}/></>;
}
