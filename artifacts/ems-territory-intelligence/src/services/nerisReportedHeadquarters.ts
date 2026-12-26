import type {Agency} from '../types';
import {loadHeadquartersCounties} from './providerRegistryDetails';
import {loadNerisStateCatalog,nerisAddressText,nerisObjectUrl} from './nerisStationCatalog';
import {loadSourceDirectoryManifest} from './nationalSourceDirectory';

type Headquarters={
 name:string;state:string;county:string;city:string;address:string;sourceDate:string|null;
 retrievedAt:string;sourceUrl:string;latitude:number;longitude:number;shared:boolean;
};
const states=new Map<string,Map<string,Headquarters>>();
const pending=new Map<string,Promise<void>>();
export const hasHeadquartersState=(state:string)=>states.has(state);

/** Keep the hash-checked department layer separate from station assignments,
 * address matches and route destinations. The county index alone cannot place a pin. */
export function loadHeadquartersState(state:string):Promise<void>{
 if(!/^[A-Z]{2}$/.test(state)||states.has(state))return Promise.resolve();
 const previous=pending.get(state);if(previous)return previous;
 const task=(async()=>{
  const [catalog,counties,manifest]=await Promise.all([
   loadNerisStateCatalog(state),loadHeadquartersCounties(),loadSourceDirectoryManifest()
  ]);
  const points=new Map<string,Headquarters>(),seen=new Set<string>();
  for(const row of catalog.departments){
   const county=counties[row.id];
   if(!row.coordinates||!row.address[2]||!county||!Object.hasOwn(manifest.countyNames,county))continue;
   const [latitude,longitude]=row.coordinates;
   const point=latitude+','+longitude;
   points.set(row.id,{
    latitude,longitude,name:row.name,state:row.state,county,city:row.address[2],
    address:nerisAddressText(row.address),retrievedAt:catalog.retrievedAt,
    sourceDate:row.exportDate===null?null:new Date(row.exportDate).toISOString().slice(0,10),
    sourceUrl:nerisObjectUrl(0,row.oid),shared:seen.has(point)
   });
   seen.add(point);
  }
  // Mark both records when coordinates coincide, without collapsing identities.
  const shared=new Set([...points.values()].filter(p=>p.shared).map(p=>p.latitude+','+p.longitude));
  for(const p of points.values())p.shared=shared.has(p.latitude+','+p.longitude);
  states.set(state,points);
 })().finally(()=>pending.delete(state));
 pending.set(state,task);
 return task;
}

/** Call only after the owner and review gates for the native account pass. */
export function matchingHeadquarters(a:Agency){
 const id=a.registryIdentity;
 if(id?.sourceName!=='NERIS'||id.stateCode!==a.stateCode)return;
 const p=states.get(id.stateCode)?.get(id.identifier);
 if(!p||p.state!==a.stateCode||p.name!==id.name||p.name!==a.name||
  p.city!==id.city||p.city!==a.city||p.address!==id.address||p.address!==a.address||
  p.county!==id.countyFips||p.county!==a.countyFips||
  p.sourceDate!==id.sourceDate||p.retrievedAt!==id.retrievedAt||p.sourceUrl!==id.sourceUrl)return;
 return {...p,label:'NERIS reported headquarters'+(p.shared?' · shared source point':'')+' · building and station unverified'};
}
