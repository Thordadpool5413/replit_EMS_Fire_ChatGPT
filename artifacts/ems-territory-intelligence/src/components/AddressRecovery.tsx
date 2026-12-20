import {CoverageSummary} from './PhysicalCoverage';
import {coverageBucket,coverageBuckets,measureCoverage} from '../services/physicalCoverage';
import {indexReviewProfiles} from '../services/addressRecovery';
import {useMemo,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {loadNationalLocationState} from '../services/nationalLocationSnapshot';
import {loadNerisStateCatalog,nerisObjectUrl} from '../services/nerisStationCatalog';
import {addressRecovery,siteLeads,streetTarget} from '../services/addressRecovery';
import {addressText} from '../services/providerLocationContract';
import {providerProfileHref} from '../navigation/providerProfileUrl';
import type {DirectoryProvider} from '../services/providerCatalog';

export function AddressRecovery({state,county,providers}:{state:string;county?:string;providers:DirectoryProvider[]}){
 const [open,setOpen]=useState(false),[term,setTerm]=useState(''),[limit,setLimit]=useState(10);
 const data=useQuery({queryKey:['address-recovery',state],enabled:open,queryFn:async()=>{
  const snapshot=await loadNationalLocationState(state);
  if(!snapshot)throw Error('Missing location file');
  return snapshot;
 }});
 const catalog=useQuery({queryKey:['address-recovery-sites',state],enabled:open,queryFn:()=>loadNerisStateCatalog(state)});
 const sites=useMemo(()=>siteLeads(state,catalog.data?.departments??[]),[state,catalog.data]);
 const [withSites,setWithSites]=useState(false);
 const groups=useMemo(()=>addressRecovery(state,county,data.data?.entries.values()??[],providers),[data.data,providers,state,county]);
 const [bucket,setBucket]=useState('replacement');
 const [reviewLimit,setReviewLimit]=useState(10);
 const resolve=useMemo(()=>indexReviewProfiles(state,providers),[state,providers]);
 const outstanding=useMemo(()=>Array.from(data.data?.entries.values()??[]).filter(r=>!county||(r.sourceCounty||r.countyFips)===county),[data.data,county]);
 const coverage=useMemo(()=>measureCoverage(state,outstanding,providers,county),[state,outstanding,providers,county]);
 const query=term.toLowerCase().trim();
 const [unpinned,setUnpinned]=useState(false);
 const priority=useMemo(()=>groups.map(g=>g.filter(({provider})=>provider&&!provider.point)).filter(g=>g.length),[groups]);
 const count=new Set(priority.flatMap(g=>g.map(({provider})=>JSON.stringify([provider!.ref.source,provider!.ref.id])))).size;
 const filtered=(unpinned?priority:groups).filter(group=>!(withSites&&catalog.data&&!sites.has(streetTarget(group[0].row.address!)))&&(!query||group.some(({row,provider})=>[row.name,row.key,row.sourceCounty,addressText(row.address!),provider?.name].some(s=>s?.toLowerCase().includes(query)))));
 const alternate=outstanding.filter(r=>coverageBucket(r)===bucket&&(!query||[r.name,r.key,r.sourceCounty,r.countyFips,r.address&&addressText(r.address),resolve(r.key)?.name].some(v=>v?.toLowerCase().includes(query))));
 return <details data-testid="address-recovery" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Address recovery and county conflicts</summary>
  {open&&(data.isError?<button type="button" onClick={()=>void data.refetch()}>Retry address records</button>:data.isPending?<p>Loading addresses…</p>:<>
   {county&&<><CoverageSummary key={county} scope={'County '+county} row={coverage}/><p>County totals use the reported source county or mapped county when unreported, and primary directory county for profiles. Additional service areas are excluded.</p></>}
   <p>Independent of department filters. {county?'Only addresses with this source county are included.':'Includes addresses without an assigned county.'} Confirm the operating site and unit before placing a pin. Shared street addresses may represent different organizations.</p>
   {catalog.isError?<button type="button" onClick={()=>void catalog.refetch()}>Retry NERIS review sites</button>:catalog.isPending?<p>Checking retained site records…</p>:<label><input type="checkbox" checked={withSites} onChange={e=>{setWithSites(e.target.checked);setLimit(10)}}/> Only streets with NERIS site leads</label>}
   <label><input type="checkbox" checked={unpinned} onChange={e=>{setUnpinned(e.target.checked);setLimit(10)}}/> Limit street list to departments without a map point ({count.toLocaleString('en-US')} before search and site filters)</label>
   <label>Search source addresses<input type="search" value={term} onChange={e=>{setTerm(e.target.value);setLimit(10)}}/></label>
   <details data-testid="address-exceptions">
    <summary>Review other location records</summary>
    <label>Source record group<select value={bucket} onChange={e=>{setBucket(e.target.value);setReviewLimit(10)}}>
     {(['replacement','missing','conflict','historical'] as const).map(k=><option key={k} value={k}>{coverageBuckets[k]} · {coverage[k]}</option>)}
    </select></label>
    <p>{alternate.length} matching records. The street filters apply only to the street list below.</p>
    <ul>{alternate.slice(0,reviewLimit).map(r=>{
     const p=resolve(r.key);
     return <li key={r.key}><strong>{r.name}</strong>
      <p>{r.address?addressText(r.address):'No recorded address'}{r.officialAddressEvidence?' · Supplemental evidence':''}</p>
      <p>{r.source} · {r.key} · {r.sourceDate??'Date unavailable'}</p>
      <p>{bucket==='conflict'?'Resolve reported county '+r.sourceCounty+' versus street match '+r.countyFips+' before mapping.':bucket==='historical'?'Historical only. Confirm a current operating record.':'Confirm the physical street, suite, ZIP and county with the operator.'}</p>
      {bucket!=='historical'&&<RelatedSites state={state} id={r.key}/>}
      {p?<a href={providerProfileHref(p.ref)}>Review {p.name}{p.point?' · Profile already has a point':''}</a>:<p>Unresolved department link</p>}
     </li>
    })}</ul>
    {alternate.length>reviewLimit&&<button type="button" onClick={()=>setReviewLimit(n=>n+10)}>Show more records</button>}
   </details>
   <p aria-live="polite">{filtered.length} street targets · {filtered.reduce((n,g)=>n+g.length,0)} source records</p>
   <ul>{filtered.slice(0,limit).map(group=><li key={group[0].row.key}>{group.map(({row,provider})=><div key={row.key}>
    <strong>{addressText(row.address!)}</strong><p>{row.name} · {row.source} · {row.sourceDate??'Date unavailable'} · {row.key}</p>
    <p>Source county {row.sourceCounty||'unresolved'} · {row.status}</p>
    <RelatedSites state={state} id={row.key}/>
    {provider?<a href={providerProfileHref(provider.ref)}>Review {provider.name}{provider.point?' · Profile already has a point':''}</a>:<p>Department link unresolved</p>}
   </div>)}
   {sites.has(streetTarget(group[0].row.address!))&&<details>
    <summary>Compare NERIS sites at this street</summary>
    <p>Street, city and ZIP match after normalization. Suites can differ. Verify the operator and exact location before use.</p>
    {sites.get(streetTarget(group[0].row.address!))!.map(site=><p key={site.id}>
     {site.station?'Station':'Department'} · {site.name} · {site.parent} · {site.address} · <a target="_blank" rel="noreferrer" href={nerisObjectUrl(site.station?1:0,site.oid)}>NERIS {site.id}</a> · {catalog.data?.retrievedAt}
    </p>)}
   </details>}
   </li>)}</ul>
   {filtered.length>limit&&<button className="workspace-button" type="button" onClick={()=>setLimit(n=>n+10)}>Show more addresses</button>}
  </>)}
 </details>;
}

function RelatedSites({state,id}:{state:string;id:string}){
 const [open,setOpen]=useState(false);
 const fire=id.startsWith('FDID:'+state+':');
 const supported=fire||/^NPI:\d{10}$/.test(id);
 const sites=useQuery({queryKey:['address-parent-sites',state,id],enabled:open&&supported,staleTime:300000,queryFn:async()=>{
  if(fire){
   const {loadLegacyStationParent}=await import('../services/usfaStationCatalog');
   const parent=await loadLegacyStationParent(id);
   return (parent?.stations??[]).flatMap(s=>{
    const a=s.physicalAddressCandidate;
    return a&&a.state===state&&!s.duplicateSourceFields?[{key:s.sourceKey,title:s.name||'Station',address:addressText(a)}]:[];
   });
  }
  const {loadMonthlySecondary}=await import('../services/nppesMonthlySecondary');
  const {rows}=await loadMonthlySecondary(id.slice(4));
  return rows.filter(r=>r.parentState===state&&r.address.state===state)
   .map(r=>({key:r.sourceKey,title:r.parentName,address:addressText(r.address)}));
 }});
 if(!supported)return null;
 return <details data-testid="related-location-review" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Check {fire?'historical USFA stations':'NPPES secondary practices'} for {id}</summary>
  {open&&(sites.isError?<button type="button" onClick={()=>void sites.refetch()}>Retry related sites</button>:sites.isPending?<p>Checking related sites…</p>:sites.data.length?<div>
   <p>Same parent identifier. Confirm the site role, unit and current operator before using an address. These records do not establish a map point.</p>
   {sites.data.map(s=><p key={s.key}>{s.title} · {s.address} · {s.key}</p>)}
  </div>:<p>No eligible same-state address in this related file.</p>)}
 </details>;
}
