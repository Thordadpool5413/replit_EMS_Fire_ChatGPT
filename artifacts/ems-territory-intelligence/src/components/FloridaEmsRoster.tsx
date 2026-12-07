import { ServiceBrief } from './profile/ServiceBrief';
import { departmentKey } from '../services/departmentIdentity';
import React,{useEffect,useMemo,useState} from 'react';
import type {Agency,AgencySourceRecordAssociation} from '../types';
import {loadFloridaRoster,floridaServiceName,floridaCounty,floridaRegistryIdentity,type FloridaEmsRoster as Roster} from '../services/floridaEmsRoster';
import {RegistryAccountReview} from './RegistryAccountReview';
export function FloridaEmsRoster({agencies,onOpen,onDecide,onCreate,city='',countyFips='',countyNames,search,listedDepartments}:{listedDepartments?:ReadonlySet<string>;search?:string;agencies:Agency[];onOpen?:(a:Agency)=>void;onDecide?:(id:string,a:AgencySourceRecordAssociation)=>void;onCreate?:(a:Agency)=>void|Promise<void>;city?:string;countyFips?:string;countyNames:ReadonlyMap<string,string>}){
 const [data,setData]=useState<Roster|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0),[localQuery,setQuery]=useState(''),[page,setPage]=useState(1),[hq,setHq]=useState<'all'|'FL'|'other'>(countyFips?'FL':'all');
 useEffect(()=>{let active=true;setError('');loadFloridaRoster().then(r=>{if(active)setData(r)}).catch(e=>{if(active)setError(String(e.message??e))});return()=>{active=false}},[attempt]);
 const query=search ?? localQuery;
 useEffect(()=>setPage(1),[query]);
  const matches=useMemo(()=>(data?.records??[]).filter(r=>!listedDepartments?.has(departmentKey('FL','STATE-EMS:FL:license:'+r.identifier) ?? '')&&(hq==='all'||(hq==='FL'?r.headquartersState==='FL':r.headquartersState!=='FL'))&&(!countyFips||floridaCounty(r,countyNames)?.countyFips===countyFips)&&(!city||r.city.toLowerCase()===city.toLowerCase())&&[r.identifier,r.name,r.city,r.county,r.serviceLevel].join(' ').toLowerCase().includes(query.toLowerCase().trim())),[data,query,city,countyFips,countyNames,hq,listedDepartments]);
 const current=Math.min(page,Math.max(1,Math.ceil(matches.length/8)));
 const today=new Date().toISOString().slice(0,10);
 return <section className="space-y-3 min-w-0" aria-label="Florida EMS license roster" data-testid="florida-ems-license-roster">
 <h4 className="font-semibold">Florida EMS provider licenses</h4><p className="text-sm">Grouped by the address on the EMS license.</p>
 {error?<p role="alert">{error} <button type="button" className="workspace-button" onClick={()=>setAttempt(x=>x+1)}>Retry</button></p>:!data?<p role="status">Loading Florida licenses…</p>:<>
 <p className="text-xs">Report processed {data.sourceDate} · retrieved {data.retrievedAt} · {data.publishedTotal.toLocaleString()} license listings. <a href={data.sourceUrl} target="_blank" rel="noreferrer" className="underline">Official report</a></p>
 {search===undefined&&<div className="grid grid-cols-1 sm:grid-cols-2 gap-2"><label className="block text-sm">Search Florida licenses<input className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder="Name, city, county or license"/></label>
 <label className="block text-sm">Headquarters location<select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={hq} disabled={!!countyFips} onChange={e=>{setHq(e.target.value as typeof hq);setPage(1)}}><option value="all">All reported locations</option><option value="FL">Florida</option><option value="other">Outside Florida</option></select></label></div>}
 <p role="status" className="text-sm">{matches.length.toLocaleString()} matching license listings{countyFips?' in the selected address county':''}. Verify live license status before use.</p>
 {!matches.length&&<p>No matching record in this snapshot; this does not establish absence of EMS service.</p>}
  <ul className="grid items-start gap-3 md:grid-cols-2">{matches.slice((current-1)*8,current*8).map(r=>{const identity=floridaRegistryIdentity(data,r,countyNames);return <li className="rounded-xl border border-border bg-card p-4 text-sm break-words" key={r.identifier}> {identity?<ServiceBrief record={{state:'FL',source:'state-ems',id:r.identifier}} name={floridaServiceName(r) ?? r.name} location={[r.city,r.headquartersState].join(', ')} license={r}/>:<strong>{r.name}</strong>}{r.expiresAt<today&&<p className="font-medium">Listed expiration has passed; check renewal status.</p>}<details><summary className="cursor-pointer">License record and account details</summary>{identity?<RegistryAccountReview identity={identity} agencies={agencies} onOpen={onOpen} onDecide={onDecide} onCreate={r.expiresAt<today?undefined:onCreate}/>:<p className="text-xs">Out-of-state headquarters: review this license in the source. Account creation and county assignment are disabled to avoid incorrect geography.</p>}</details></li>})}</ul>
 <div className="flex flex-wrap items-center gap-2"><button type="button" className="workspace-button" disabled={current===1} onClick={()=>setPage(current-1)}>Previous</button><span>Page {current} of {Math.max(1,Math.ceil(matches.length/8))}</span><button type="button" className="workspace-button" disabled={current*8>=matches.length} onClick={()=>setPage(current+1)}>Next</button></div></>}
 </section>;
}
