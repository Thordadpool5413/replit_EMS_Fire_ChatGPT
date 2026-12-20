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
 const query=term.toLowerCase().trim();
 const filtered=groups.filter(group=>!(withSites&&catalog.data&&!sites.has(streetTarget(group[0].row.address!)))&&(!query||group.some(({row,provider})=>[row.name,row.key,row.sourceCounty,addressText(row.address!),provider?.name].some(s=>s?.toLowerCase().includes(query)))));
 return <details data-testid="address-recovery" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Physical addresses awaiting a map point</summary>
  {open&&(data.isError?<button type="button" onClick={()=>void data.refetch()}>Retry address records</button>:data.isPending?<p>Loading addresses…</p>:<>
   <p>Independent of department filters. {county?'Only addresses with this source county are included.':'Includes addresses without an assigned county.'} Confirm the operating site and unit before placing a pin. Shared street addresses may represent different organizations.</p>
   {catalog.isError?<button type="button" onClick={()=>void catalog.refetch()}>Retry NERIS review sites</button>:catalog.isPending?<p>Checking retained site records…</p>:<label><input type="checkbox" checked={withSites} onChange={e=>{setWithSites(e.target.checked);setLimit(10)}}/> Only streets with NERIS site leads</label>}
   <label>Search source addresses<input type="search" value={term} onChange={e=>{setTerm(e.target.value);setLimit(10)}}/></label>
   <p aria-live="polite">{filtered.length} street targets · {filtered.reduce((n,g)=>n+g.length,0)} source records</p>
   <ul>{filtered.slice(0,limit).map(group=><li key={group[0].row.key}>{group.map(({row,provider})=><div key={row.key}>
    <strong>{addressText(row.address!)}</strong><p>{row.name} · {row.source} · {row.sourceDate??'Date unavailable'} · {row.key}</p>
    <p>Source county {row.sourceCounty||'unresolved'} · {row.status}</p>
    {provider?<a href={providerProfileHref(provider.ref)}>Review {provider.name}</a>:<p>Department link unresolved</p>}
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
