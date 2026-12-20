import type {NerisCatalogDepartment} from './nerisStationCatalog';
import {departmentKey,profileSourceKey} from './departmentIdentity';
import type {DirectoryProvider} from './providerCatalog';
import type {SnapshotLocation} from './nationalLocationSnapshot';
import {isPhysicalStreet} from './providerLocationContract';
import {countyInState,stateFips} from './retainedGeographicScope';

// Same grouping as scripts/data/audit_location_gaps.py. Grouping a street
// does not join departments or authorize a point, even with a shared suite.
const aliases=new Map(Object.entries({STREET:'ST',ROAD:'RD',AVENUE:'AVE',BOULEVARD:'BLVD',DRIVE:'DR',LANE:'LN',COURT:'CT',HIGHWAY:'HWY',PARKWAY:'PKWY',PLACE:'PL',TERRACE:'TER',CIRCLE:'CIR',NORTH:'N',SOUTH:'S',EAST:'E',WEST:'W',NORTHEAST:'NE',NORTHWEST:'NW',SOUTHEAST:'SE',SOUTHWEST:'SW'}));
function normal(s:string){return s.toUpperCase().replace(/[.,]/g,' ').trim().split(/\s+/).map(w=>aliases.get(w)??w).join(' ')}
export function indexReviewProfiles(state:string,providers:DirectoryProvider[]){
 const profiles=new Map<string,DirectoryProvider|null>();
 for(const p of providers){
  if(p.ref.state!==state)continue;
  const key=profileSourceKey(p.ref);
  profiles.set(key,profiles.has(key)?null:p);
 }
 return (key:string)=>profiles.get(departmentKey(state,key)??key)??undefined;
}
export function addressRecovery(state:string,county:string|undefined,locations:Iterable<SnapshotLocation>,providers:DirectoryProvider[]){
 if(!Object.hasOwn(stateFips,state)||county&&!countyInState(county,state))throw Error('Invalid address scope');
 const resolve=indexReviewProfiles(state,providers);
 const groups=new Map<string,{row:SnapshotLocation;provider?:DirectoryProvider}[]>();
 for(const row of locations){
  const a=row.address;
  if(row.officialAddressEvidence||row.state!==state||a?.state!==state||!a.zip||!isPhysicalStreet(a.street)||!['pending','no-match','unavailable'].includes(row.status)||row.match)continue;
  if(county&&row.sourceCounty!==county)continue;
  const id=streetTarget(a);
  const group=groups.get(id)??[];
  group.push({row,provider:resolve(row.key)});
  groups.set(id,group);
 }
 return [...groups.values()];
}

export function streetTarget(a:{street:string;state:string;city:string;zip:string}){
  const street=a.street.replace(/(?:,?\s+(?:STE|SUITE|UNIT|APT|FLOOR|FL|#)\s*[\w-]+.*)$/i,'');
  return JSON.stringify([a.state,normal(street),normal(a.city),a.zip]);
}

// NERIS is a review-only edition. Neither coordinates nor routing keys leave this index.
export function siteLeads(state:string,departments:NerisCatalogDepartment[]){
 const leads=new Map<string,{name:string;parent:string;id:string;oid:number;station:boolean;address:string}[]>();
 for(const d of departments){
  if(d.state!==state)continue;
  for(const site of [d,...d.stations]){
   const [street,,city,region,postal]=site.address;
   if(!street||!city||region!==state||!postal||!site.coordinates||!/^\d{5}(?:[- ]?\d{4})?$/.test(postal))continue;
   const key=streetTarget({state,street,city,zip:postal.slice(0,5)});
   const list=leads.get(key)??[];
   list.push({name:site.name||d.name,parent:d.name,id:site.id,oid:site.oid,station:site!==d,address:site.address.filter(Boolean).join(', ')});
   leads.set(key,list);
  }
 }
 return leads;
}
