import {HistoricalStationSourceFields} from './HistoricalStationSourceRecords';
import type {PracticeSourceObservation} from '../services/nppesMonthlySecondary';
import type {StationSourceObservation} from '../services/stationHistory';
import type {PaSourceObservation} from '../services/femaPublicAssistance';
import type {AfgSourceObservation} from '../services/openFemaAfgAwards';
import {FieldLineageSummary} from './FieldLineageSummary';
import React,{useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {providerProfileHref,type ProviderProfileRef} from '../navigation/providerProfileUrl';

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
type Row={id:string;status:Status;reason:string;sourceState?:string;routes?:Route[];candidates?:Route[];sourceCounty?:string;sourceCountyReported?:string;sourceCountyBasis?:string;fundingObservation?:AfgSourceObservation;paObservation?:PaSourceObservation;stationObservation?:StationSourceObservation;practiceObservation?:PracticeSourceObservation;observations?:number;label?:string;counties?:string[];sourceScopeStates?:string[];verifiedRouteCounties?:string[]};
type National={datasets:Record<string,Meta>;national:Record<string,Counts>;states:Record<string,Record<string,Counts>>;profiles:number;countyCount:number;limitations:string[];geographyScope?:{national:Record<string,ScopeCounts>;states:Record<string,Record<string,ScopeCounts>>}};
type State={counts:Record<string,Counts>;counties:Record<string,Record<string,Counts>>;providers:Record<string,Record<string,number>>;geographyScope?:{state:Record<string,ScopeCounts>;counties:Record<string,Record<string,ScopeCounts>>}};
const fmt=(n:number)=>n.toLocaleString('en-US');
const statusKeys=Object.keys(labels) as Status[];
const href=(target:Route)=>{const [source,...id]=target.route.split('/');return providerProfileHref({state:target.state,source:source as ProviderProfileRef['source'],id:id.join('/')});};
// Scope is explicit in the new ledger edition; never classify an older or incomplete payload as unsupported geography.
export function independentRowScope(row:Pick<Row,'sourceScopeStates'|'verifiedRouteCounties'|'sourceCounty'|'routes'>,region='all',county?:string):ScopeKind|undefined{
 if(!Array.isArray(row.sourceScopeStates)||!Array.isArray(row.verifiedRouteCounties))return undefined;
 const source=county?row.sourceCounty===county:region==='all'?row.sourceScopeStates.length>0:row.sourceScopeStates.includes(region);
 const route=county?row.verifiedRouteCounties.includes(county):region==='all'?Boolean(row.routes?.length):Boolean(row.routes?.some(r=>r.state===region));
 return source?(route?'both':'sourceOnly'):(route?'routeOnly':'neither');
}
export function IndependentGeographyCounts({datasets,counts}:{datasets:Record<string,Meta>;counts:Record<string,ScopeCounts>}){
 return <details className="min-w-0"><summary>Independent geographic evidence delivery</summary>
 <p>Source geography and verified provider-associated geography are separate. A source-only record may be usable at this geographic level even when its provider identity is unresolved. These are source record counts, not unique providers, equipment totals, service areas or additive totals across geographies.</p>
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Dataset</th>{scopeKeys.map(k=><th key={k}>{scopeLabels[k]}</th>)}</tr></thead><tbody>{Object.entries(datasets).map(([id,m])=><tr key={id}><th scope="row">{m.label}</th>{scopeKeys.map(k=><td key={k}>{fmt((counts[id]??zeroScope)[k])}</td>)}</tr>)}</tbody></table></div></details>;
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
export function AfgSourceFields({observation}:{observation:AfgSourceObservation}){
 const url=observation.sourceUrl.startsWith('https://www.fema.gov/api/open/v1/NonDisasterAssistanceFirefighterGrants/')?observation.sourceUrl:undefined;
 return <dl data-source-grain="fema-afg-award"><dt>Award number</dt><dd>{observation.awardNumber}</dd><dt>Fiscal year</dt><dd>{observation.fiscalYear}</dd><dt>FEMA reported award amount</dt><dd>{observation.awardAmount===null?'Not reported':observation.awardAmount.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2})}</dd><dt>Program</dt><dd>{observation.programName}</dd><dt>Source checked</dt><dd>{observation.observedOn}</dd><dd>{url&&<a href={url} target="_blank" rel="noreferrer">Original FEMA source record</a>}</dd><dd className="pr-muted">Award amount as reported, not confirmed net expenditure, equipment purchase or provider ownership.</dd></dl>;
}
export function NationalReconciliationPanel({state='all',county,record}:{state?:string;county?:string;record?:ProviderProfileRef}){
  const [open,setOpen]=useState(false);
  const [selected,setSelected]=useState('');
  const [status,setStatus]=useState('unresolved');
  const [scope,setScope]=useState<ScopeKind|'all'>('all');
  const [search,setSearch]=useState('');
  const [limit,setLimit]=useState(50);
  const nation=useQuery({queryKey:['national-intelligence-reconciliation'],queryFn:()=>get<National>('reconciliation-national.json'),enabled:open,staleTime:Infinity});
  const region=record?.state??state;
  const local=useQuery({queryKey:['national-intelligence-reconciliation',region],queryFn:()=>get<State>('reconciliation-'+region+'.json'),enabled:open&&region!=='all',staleTime:Infinity});
  const data=nation.data;
  const route=record?record.source+'/'+record.id:undefined;
  const counts=county?local.data?.counties[county]:region==='all'?data?.national:data?.states[region];
  const profileCounts=route?local.data?.providers[route]:undefined;
  const geographicCounts=county?local.data?.geographyScope?.counties[county]:region==='all'?data?.geographyScope?.national:data?.geographyScope?.states[region];
  const source=useQuery({queryKey:['national-reconciliation-source',selected],queryFn:()=>get<{records:Row[]}>('reconciliation-source-'+selected+'.json'),enabled:open&&!!selected&&!!data?.datasets[selected],staleTime:Infinity});
  const rows=(source.data?.records??[]).filter(row=>{
    if(county&&!row.counties?.includes(county))return false;
    if(route&&!row.routes?.some(r=>r.state===region&&r.route===route))return false;
    if(!route&&!county&&region!=='all'&&row.sourceState!==region&&!row.routes?.some(r=>r.state===region)&&!(row.sourceCounty&&local.data&&Object.prototype.hasOwnProperty.call(local.data.counties,row.sourceCounty)))return false;
    if(!route&&geographicCounts&&scope!=='all'&&independentRowScope(row,region,county)!==scope)return false;
    if(status==='unresolved'&&!['identity_unresolved','geography_unresolved','ambiguous','identity_conflict','review_required'].includes(row.status))return false;
    if(status!=='all'&&status!=='unresolved'&&row.status!==status)return false;
    return !search||[row.id,row.label,row.reason,row.sourceState,row.sourceCountyReported,row.sourceCounty,...(row.routes??[]).map(r=>r.route),...(row.candidates??[]).map(r=>r.route)].join(' ').toLowerCase().includes(search.toLowerCase());
  });
  return <details className="pr-panel min-w-0" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary><strong>National Intelligence Reconciliation Engine</strong></summary>
    <p className="pr-muted">Retained public evidence, classified at its original reporting grain. A linked record has a verified directory route, not necessarily a confirmed current operating relationship. Geography unresolved can retain a verified provider route. Source-reported geography is not proof of service area. Unresolved is not unavailable.</p>
    {nation.isError||local.isError?<p role="alert">Reconciliation data unavailable. <button type="button" onClick={()=>{void nation.refetch();if(region!=='all')void local.refetch();}}>Retry</button></p>:open&&(!data||(region!=='all'&&!local.data))?<p role="status">Loading reconciliation…</p>:data&&<div>
      <p>{fmt(data.profiles)} canonical directory profiles · {fmt(data.countyCount)} county equivalents · {Object.keys(data.datasets).length} retained data adapters nationally</p>
      {record?<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Source</th><th>Records with verified provider routes</th></tr></thead><tbody>{Object.entries(data.datasets).map(([id,m])=><tr key={id}><th scope="row">{m.label}{m.destination&&<small className="block font-normal">{m.destination.scope}</small>}</th><td>{fmt(profileCounts?.[id]??0)}{!!profileCounts?.[id]&&m.destination&&<p><a href={providerProfileHref(record)+'#'+m.destination.section}>Open {m.destination.label}</a></p>}</td></tr>)}</tbody></table></div>:<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Dataset / grain</th><th>Accounted</th>{statusKeys.map(k=><th key={k}>{labels[k]}</th>)}</tr></thead><tbody>{Object.entries(data.datasets).map(([id,m])=>{const c=counts?.[id];return <tr key={id}><th scope="row">{m.label}<br/><small>{m.grain}</small>{m.destination&&<p className="font-normal text-xs">{m.destination.label} · {m.destination.scope}</p>}</th><td>{fmt(c?.records??0)}</td>{statusKeys.map(k=><td key={k}>{fmt(c?.[k]??0)}</td>)}</tr>})}</tbody></table></div>}
      {!record&& (geographicCounts?<IndependentGeographyCounts datasets={data.datasets} counts={geographicCounts}/>:<p className="pr-muted">Independent geographic evidence breakdown is not available in this data edition.</p>)}
      {!record&&<FieldLineageSummary state={region} county={county}/>}
      <details><summary>Coverage and scope limitations</summary>{data.limitations.map(t=><p key={t}>{t}</p>)}</details>
      {<div>
        <label>Inspect retained source records <select value={selected} onChange={e=>{setSelected(e.target.value);setLimit(50);setStatus(record?'all':'unresolved');setScope('all');}}><option value="">Select dataset</option>{Object.entries(data.datasets).map(([id,m])=><option key={id} value={id}>{m.label}</option>)}</select></label>
        {selected&&<><label>Status <select value={status} onChange={e=>{setStatus(e.target.value);setLimit(50);}}><option value="unresolved">Unresolved / review</option><option value="all">All statuses</option>{statusKeys.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></label>
          {!record&&geographicCounts&&<label>Geographic relationship <select value={scope} onChange={e=>{setScope(e.target.value as ScopeKind|'all');setLimit(50);}}><option value="all">All supported scopes</option>{scopeKeys.filter(k=>k!=='neither'||region==='all'&&!county).map(k=><option key={k} value={k}>{scopeLabels[k]}</option>)}</select></label>}
          <label>Search records <input value={search} onChange={e=>{setSearch(e.target.value);setLimit(50);}} placeholder="Source ID, reason, provider route"/></label>
          <p><a href={base()+'reconciliation-source-'+selected+'.json'}>Open complete national source ledger (JSON)</a></p>
          {source.isError?<p role="alert">Source ledger unavailable. <button type="button" onClick={()=>void source.refetch()}>Retry</button></p>:source.isPending?<p role="status">Loading source ledger…</p>:<><p>{fmt(rows.length)} matching source records</p><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Source record</th><th>Status and reason</th><th>Provider relationship</th></tr></thead><tbody>{rows.slice(0,limit).map(row=><tr key={row.id}><td>{row.id}{row.label&&<p>{row.label}</p>}{row.sourceScopeStates&&row.verifiedRouteCounties&&<div className="text-xs"><p>Source geography: {row.sourceScopeStates.join(', ')||'Not established'}{row.sourceCounty?' · county '+row.sourceCounty:''}</p><p>Verified provider-associated counties: {row.verifiedRouteCounties.join(', ')||'None established'}</p>{!record&&<p>{scopeLabels[independentRowScope(row,region,county)!]}</p>}</div>}{row.fundingObservation&&<AfgSourceFields observation={row.fundingObservation}/>} {row.paObservation&&<PaSourceFields observation={row.paObservation}/>}{row.stationObservation&&<HistoricalStationSourceFields row={row}/>} {row.practiceObservation&&<PracticeSourceFields observation={row.practiceObservation}/>}{row.sourceCountyReported&&<p>Reported source jurisdiction: {row.sourceCountyReported}{row.sourceCounty?' · FIPS '+row.sourceCounty:' · county match unresolved'}{row.sourceCountyBasis&&<small className="block">{row.sourceCountyBasis}</small>}</p>}{!row.sourceCountyReported&&row.sourceCounty&&row.sourceCountyBasis&&<p>Source-address county: {row.sourceCounty}<small className="block">{row.sourceCountyBasis} · Not proof of provider identity, station or service area.</small></p>}{!!row.counties?.length&&<small>Associated county FIPS: {row.counties.join(', ')}</small>}</td><td>{labels[row.status]}<br/><small>{row.reason}</small></td><td>{row.routes?.map(r=><p key={r.state+'/'+r.route}><a href={href(r)+(data.datasets[selected]?.destination?'#'+data.datasets[selected].destination.section:'')}>{r.state}/{r.route}</a></p>)}{row.candidates?.map(r=><p key={r.state+'/'+r.route}>Unverified candidate: {r.state}/{r.route}</p>)}</td></tr>)}</tbody></table></div>{rows.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+50)}>Show more records</button>}</>}
        </>}
      </div>}
    </div>}
  </details>;
}
