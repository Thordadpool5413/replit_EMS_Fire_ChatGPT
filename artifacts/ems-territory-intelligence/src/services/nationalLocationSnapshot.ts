import {compatibleSourceAddress,parseStreetAddress,isPhysicalStreet,validateAddressMatch,type StreetAddress,type AddressMatch} from './providerLocationContract';
import {loadSourceDirectoryManifest,type SourceDirectoryRecord} from './nationalSourceDirectory';
import {registryIdentityKey,snapshotRegistryIdentity,type RegistryIdentity} from './registryAccountLink';
import {floridaRegistryIdentity,floridaPinDelivery,loadFloridaRoster} from './floridaEmsRoster';
import officialAddressResearch from '../data/officialProviderAddressResearch.json';
import {validatePrimaryAddressEvidence,primaryAssociationLocality,type PrimaryAddressEvidence} from './primaryAddressEvidence';
import {NERIS_GRID_PROFILE,validateNerisGridAddressMatch} from './nerisGridAddressContract';
import {NPPES_PRIMARY_COMPONENTS_METHOD} from './nppesPrimaryComponentsContract';
import {NPPES_PHONE_SITE_METHOD} from './nppesPhoneSiteContract';

export type OfficialAddressEvidence={key:string;name:string;state:string;countyFips:string;address:StreetAddress;authority:string;sourceUrl:string;checkedAt:string;note:string};

export type LocationStatus='mapped'|'no-match'|'not-eligible'|'source-missing'|'unavailable'|'review'|'historical'|'pending';
export type SnapshotLocation={key:string;name:string;state:string;source:'USFA'|'NPPES'|'State EMS';sourceDate:string|null;address:StreetAddress|null;status:LocationStatus;match:AddressMatch|null;sourceCounty:string;countyFips:string;countyName?:string;officialAddressEvidence?:OfficialAddressEvidence;primaryAddressEvidence?:PrimaryAddressEvidence};
type Chunk={state:string;file:string;count:number;sha256:string;registrySha256:string};
type LocationManifest={schemaVersion:1;generatedAt:string;benchmark:'Public_AR_Current';vintage:'Current_Current';chunks:Chunk[];nppesArchive:{status:'processed'|'unavailable'}};
export type LocationState={generatedAt:string;entries:ReadonlyMap<string,SnapshotLocation>;nppesProcessed:boolean;floridaPins?:ReadonlyMap<string,RegistryIdentity>};
const statuses=new Set<LocationStatus>(['mapped','no-match','not-eligible','source-missing','unavailable','review','historical','pending']);
const statePattern=/^[A-Z]{2}$/;
const hashPattern=/^[a-f0-9]{64}$/;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const nameKey=(s:string)=>s.normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
export function parseSnapshotEntry(value:unknown,state:string,counties:Readonly<Record<string,string>>):SnapshotLocation{
 if(!record(value))throw Error('Invalid location record.');
 const e=value as unknown as SnapshotLocation;
 const key=e.key;
 if(typeof key!=='string'||e.state!==state||typeof e.name!=='string'||!e.name.trim()||e.name.length>400||!statuses.has(e.status)||!['USFA','NPPES','State EMS'].includes(e.source)||typeof e.sourceCounty!=='string'||typeof e.countyFips!=='string'||!(e.sourceDate===null||typeof e.sourceDate==='string'&&e.sourceDate.length<=100))throw Error('Invalid location identity.');
 if(e.source==='USFA'&&(!key.startsWith('FDID:'+state+':')||!/^[-A-Z0-9.]{1,80}$/.test(key.split(':')[2]??'')||key.split(':').length!==3||key.includes(':LOCATION-'))||e.source==='NPPES'&&!/^NPI:\d{10}$/.test(key)||e.source==='State EMS'&&(state!=='FL'||!/^STATE-EMS:FL:license:\d{1,12}$/.test(key)))throw Error('Wrong source location identity.');
 const address=e.address===null?null:parseStreetAddress(e.address);
 if(e.address!==null&&(!address||address.state!==state))throw Error('Invalid street address.');
 if(e.status==='mapped'){
  if(!address||!e.match||!/^\d{5}$/.test(e.countyFips)||!Object.hasOwn(counties,e.countyFips))throw Error('Invalid mapped location.');
  const match=validateAddressMatch(e.match,address);
  if(!match||match.method!=='census-address-range'&&match.point.countyFips!==e.countyFips)throw Error('Missing or conflicting map match.');
  const primaryAddressEvidence=validatePrimaryAddressEvidence(e.primaryAddressEvidence,{...e,address,match,originalAddress:e.primaryAddressEvidence?.originalAddress??null});
  return {...e,address,match,countyName:counties[e.countyFips],...(primaryAddressEvidence?{primaryAddressEvidence}:{})};
 }
 if(e.match!==null||e.countyFips||e.primaryAddressEvidence!==undefined)throw Error('Unmapped record contains coordinates or site evidence.');
 return {...e,address:address??null,match:null};
}
declare const __ATLAS_RETAINED_STREETS__: readonly OfficialAddressEvidence[];
const retainedStreets = typeof __ATLAS_RETAINED_STREETS__ === 'undefined' ? [] : __ATLAS_RETAINED_STREETS__;

/** Local reviewed evidence is supplemental only; never overwrite registry or mapped coordinates. */
export function applyOfficialAddressEvidence(entry:SnapshotLocation, supplement:readonly OfficialAddressEvidence[]=retainedStreets):SnapshotLocation{
 if(entry.source!=='USFA'||entry.status!=='source-missing'||entry.address!==null||entry.match!==null||entry.countyFips)return entry;
 const candidates=[...officialAddressResearch.accepted,...supplement].filter(e=>e.key===entry.key);
 if(candidates.length!==1)return entry;
 const e=candidates[0];
 if(e.name!==entry.name||e.state!==entry.state||e.countyFips!==entry.sourceCounty)return entry;
 const address=parseStreetAddress(e.address);
 if(!address||address.state!==entry.state||!address.zip||!isPhysicalStreet(address.street)||!e.sourceUrl.startsWith('https://')||!e.authority||!e.checkedAt)return entry;
 return {...entry,address,status:'pending',officialAddressEvidence:{...e,address}};
}

/** Phone-derived sites must retain the exact usable USFA parent in this release. */
export function validatePrimaryParentBindings(rawEntries:readonly unknown[]):void{
 const entries=new Map<string,Record<string,unknown>>();
 for(const raw of rawEntries){
  if(!record(raw)||typeof raw.key!=='string'||entries.has(raw.key))throw Error('Invalid primary parent identity inventory.');
  entries.set(raw.key,raw);
 }
 const canonical=(value:unknown)=>JSON.stringify(value,(_key,part:unknown)=>record(part)?Object.fromEntries(Object.entries(part).sort(([a],[b])=>a.localeCompare(b))):part);
 for(const entry of entries.values()){
  const proof=entry.primaryAddressEvidence;
  if(!record(proof)||proof.method!=='nppes-usfa-primary-site-correlation')continue;
  const donor=record(proof.donor)?proof.donor.entry:undefined;
  if(!record(donor)||typeof donor.key!=='string')throw Error('Missing primary phone parent evidence.');
  const parent=entries.get(donor.key);
  if(!parent||parent.source!=='USFA'||parent.state!==entry.state||parent.status!=='mapped'||!record(parent.match)||parent.sourceCounty&&parent.sourceCounty!==parent.countyFips||canonical(parent)!==canonical(donor))throw Error('Primary phone site differs from its final usable USFA parent.');
 }
}

const loaded=new Map<string,LocationState>(),pending=new Map<string,Promise<LocationState|undefined>>();
let manifestPromise:Promise<LocationManifest|undefined>|undefined;
const base=()=> (import.meta.env?.BASE_URL??'/')+'registry/locations/';
async function manifest(){
 if(!manifestPromise)manifestPromise=(async()=>{
  const response=await fetch(base()+'index.json',{cache:'no-cache',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Location index unavailable.');
  const data=await response.json() as LocationManifest;
  if(data.schemaVersion!==1||data.benchmark!=='Public_AR_Current'||data.vintage!=='Current_Current'||!Number.isFinite(Date.parse(data.generatedAt))||!Array.isArray(data.chunks)||data.chunks.length!==51||new Set(data.chunks.map(c=>c.state)).size!==51||data.chunks.some(c=>!statePattern.test(c.state)||c.file!==c.state+'.json'||!Number.isSafeInteger(c.count)||c.count<0||c.count>15000||!hashPattern.test(c.sha256)||!hashPattern.test(c.registrySha256))||!['processed','unavailable'].includes(data.nppesArchive?.status))throw Error('Location index invalid.');
  return data;
 })().catch(()=>{manifestPromise=undefined;return undefined;});
 return manifestPromise;
}
export function loadedLocationState(state:string){return loaded.get(state);}
/** Use the identical license and county binding for runtime and offline replay.
 * Absence of the roster must never release unmatched state pins. */
export function bindFloridaPins(entries:LocationState['entries'],roster:Awaited<ReturnType<typeof loadFloridaRoster>>,counties:ReadonlyMap<string,string>){
 const pins=new Map<string,RegistryIdentity>();
 for(const row of roster.records){
  const entry=entries.get('STATE-EMS:FL:license:'+row.identifier);
  if(!entry?.match||entry.name!==row.name)continue;
  const identity=floridaRegistryIdentity(roster,row,counties);
  if(identity&&floridaPinDelivery(row,identity.countyFips,entry)?.kind==='mapped')pins.set(entry.key,identity);
 }
 return pins;
}
export async function loadNationalLocationState(state:string):Promise<LocationState|undefined>{
 if(!statePattern.test(state))return undefined;
 const existing=loaded.get(state);if(existing)return existing;
 const current=pending.get(state);if(current)return current;
 const task=(async()=>{
  const [index,registry]=await Promise.all([manifest(),loadSourceDirectoryManifest()]);
  if(!index)return undefined;
  const chunk=index.chunks.find(c=>c.state===state);
  if(!chunk||chunk.registrySha256!==registry.chunks.find(c=>c.state===state)?.sha256)throw Error('Location data does not match this registry release.');
  const response=await fetch(base()+chunk.file,{cache:'no-cache',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('State locations unavailable.');
  const content=await response.text();if(content.length>8_000_000)throw Error('Location shard too large.');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content));
  if([...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('')!==chunk.sha256)throw Error('Location integrity check failed.');
  const rows:unknown=JSON.parse(content);
  if(!Array.isArray(rows)||rows.length!==chunk.count)throw Error('Location count mismatch.');
  const entries=new Map<string,SnapshotLocation>();
  for(const value of rows){const entry=parseSnapshotEntry(value,state,registry.countyNames);if(entries.has(entry.key))throw Error('Duplicate location identity.');entries.set(entry.key,applyOfficialAddressEvidence(entry));}
  validatePrimaryParentBindings(rows);
  const roster=state==='FL'?await loadFloridaRoster().catch(()=>undefined):undefined;
  const floridaPins=roster?bindFloridaPins(entries,roster,new Map(Object.entries(registry.countyNames).filter(([code])=>code.startsWith('12')))):undefined;
  const result={generatedAt:index.generatedAt,entries,nppesProcessed:index.nppesArchive.status==='processed',floridaPins};
  loaded.set(state,result);return result;
 })().catch(()=>undefined).finally(()=>pending.delete(state));
 pending.set(state,task);return task;
}
export function matchingSnapshotLocation(id:RegistryIdentity,known?:StreetAddress):SnapshotLocation|undefined{
 const key=registryIdentityKey(id);if(!key)return undefined;
 const state=loaded.get(id.stateCode),e=state?.entries.get(key);
 if(!e||!e.address||e.status==='historical'||e.status==='review')return undefined;
 if(e.source==='State EMS'&&e.match){
  const license=state?.floridaPins?.get(key);
  if(!license||id.countyFips&&id.countyFips!==license.countyFips||
    ![e.name,license.name].some(name=>nameKey(name)===nameKey(id.name)))return undefined;
 }else if(nameKey(e.name)!==nameKey(id.name))return undefined;
 if(e.officialAddressEvidence&&(
    id.city&&nameKey(e.address.city)!==nameKey(id.city)||
    id.postalCode&&e.address.zip!==id.postalCode.slice(0,5)||
    id.countyFips&&id.countyFips!==e.officialAddressEvidence.countyFips))return undefined;
 if(e.primaryAddressEvidence){
  const p=e.primaryAddressEvidence;
  const locality=primaryAssociationLocality(p);
  if(known&&(!p.originalAddress||!compatibleSourceAddress(known,p.originalAddress))||id.city&&(!locality||nameKey(id.city)!==nameKey(locality.city))||id.postalCode&&(!locality||id.postalCode.slice(0,5)!==locality.zip))return undefined;
  try{validatePrimaryAddressEvidence(p,{...e,address:e.address,originalAddress:known??p.originalAddress});}catch{return undefined;}
 }else if(known&&!compatibleSourceAddress(known,e.address))return undefined;
 return e;
}
function siteEvidenceForRow(e:SnapshotLocation,row:SourceDirectoryRecord):PrimaryAddressEvidence|undefined{
 if(!e.primaryAddressEvidence||!e.address)return undefined;
 const proof=e.primaryAddressEvidence;
 // The national NPPES directory omits the monthly native primary street. Its
 // finite proof independently binds both that original address and this raw row.
 const nativeNppes=proof.method===NPPES_PRIMARY_COMPONENTS_METHOD||proof.method===NPPES_PHONE_SITE_METHOD;
 const originalAddress=row[10].trim()?parseStreetAddress({street:row[10],city:row[4],state:row[3],zip:row[5]}):nativeNppes?proof.originalAddress:null;
 if(originalAddress===undefined)return undefined;
 try{return validatePrimaryAddressEvidence(e.primaryAddressEvidence,{...e,address:e.address,originalAddress,nationalRow:row});}catch{return undefined;}
}
export function primaryAssociationLabel(proof:PrimaryAddressEvidence):string{
 if(proof.method===NPPES_PRIMARY_COMPONENTS_METHOD)return 'CMS registered primary practice · native address component';
 if(proof.method===NPPES_PHONE_SITE_METHOD)return 'Inferred association with USFA primary site · end-user validation required';
 return proof.siteRole==='reported-headquarters'?'Inferred association with reported headquarters · end-user validation required':'Inferred association with sole reported station · end-user validation required';
}
/** Enrich only the source directory view; preserve original source-county relationships and raw records. */
export function enrichRegistryRow(row:SourceDirectoryRecord,locations:LocationState|undefined):SourceDirectoryRecord{
 const id=snapshotRegistryIdentity(row);
 const key=id&&registryIdentityKey(id);
 const e=key&&locations?.entries.get(key);
 if(!id||!e||!e.address||e.officialAddressEvidence||e.status==='review'||e.status==='historical'||nameKey(e.name)!==nameKey(row[2])||e.state!==row[3])return row;
 // Keep raw directory identity/address fields intact; the listing presents the
 // separately labeled source site after validating it against this raw row.
 if(e.primaryAddressEvidence)return row;
 const a=parseStreetAddress({street:row[10],city:row[4],state:row[3],zip:row[5]});
 if(a&&!compatibleSourceAddress(a,e.address))return row;
 const out=[...row] as SourceDirectoryRecord;
 out[10]=e.address.street;out[4]=e.address.city;out[5]=row[5]||e.address.zip;
 if(!out[6]&&e.match&&e.countyFips){out[6]=e.countyFips;out[8]=e.match.method;}
 return out;
}
export type ListingLocation={address:StreetAddress|null;status:'mapped'|'missing-identity'|'source-missing'|'not-eligible'|'historical'|'review'|'pending'|'unavailable'|'no-match'|'not-checked';match:AddressMatch|null;officialAddressEvidence?:OfficialAddressEvidence;primaryAddressEvidence?:PrimaryAddressEvidence};
function retainedGridEligible(address:StreetAddress,match:AddressMatch|null):boolean{
 if(!match||!('sourceAddressProfile' in match)||match.sourceAddressProfile!==NERIS_GRID_PROFILE)return false;
 try{validateNerisGridAddressMatch(match,address);return true;}catch{return false;}
}
export function listingLocation(row:SourceDirectoryRecord,locations:LocationState|undefined):ListingLocation{
 const id=snapshotRegistryIdentity(row),key=id&&registryIdentityKey(id);
 const address=parseStreetAddress({street:row[10],city:row[4],state:row[3],zip:row[5]})??null;
 if(row[9])return {address,status:'historical',match:null};
 if(!key)return {address,status:'missing-identity',match:null};
 const e=locations?.entries.get(key);
 if(!e)return {address,status:address?'not-checked':'source-missing',match:null};
 const primaryAddressEvidence=siteEvidenceForRow(e,row);
 if(e.officialAddressEvidence && (
    row[4] && nameKey(row[4])!==nameKey(e.officialAddressEvidence.address.city) ||
    row[5] && row[5].slice(0,5)!==e.officialAddressEvidence.address.zip
 ))return {address,status:'review',match:null};
 if(e.state!==row[3]||nameKey(e.name)!==nameKey(row[2])||e.officialAddressEvidence&&row[6]!==e.sourceCounty||e.primaryAddressEvidence&&!primaryAddressEvidence||!primaryAddressEvidence&&address&&e.address&&!compatibleSourceAddress(address,e.address))return {address,status:'review',match:null};
 if(e.status==='historical'||e.status==='review')return {address:address??e.address,status:e.status,match:null};
 const loc=e.address??address;
 if(!loc)return {address:null,status:'source-missing',match:null};
 if(!loc.zip||!isPhysicalStreet(loc.street)&&!retainedGridEligible(loc,e.match))return {address:loc,status:'not-eligible',match:null};
 if(e.match&&(e.sourceCounty&&e.sourceCounty!==e.countyFips||row[6]&&row[6]!==e.countyFips))return {address:loc,status:'review',match:null};
 return {address:loc,status:e.status,match:e.match,officialAddressEvidence:e.officialAddressEvidence,primaryAddressEvidence};
}
/** Use the same accepted location for county browsing and the individual profile. */
export function providerProfileCountyFips(
 row: SourceDirectoryRecord,
 locations: LocationState | undefined,
 location = listingLocation(row, locations),
): string {
 if (location.status === 'review' || location.status === 'historical') return '';
 if (row[6]) return row[6];
 if (location.status !== 'mapped') return '';
 const identity = snapshotRegistryIdentity(row);
 const key = identity && registryIdentityKey(identity);
 return (key && locations?.entries.get(key)?.countyFips) || '';
}

export const LISTING_LOCATION_LABELS:Record<ListingLocation['status'],string>={
 mapped:'Mapped street address', 'missing-identity':'Registry ID not reported; location association needs review', 'source-missing':'Street address not reported', 'not-eligible':'Mailing/nonstandard address or ZIP missing; no street pin', historical:'Historical source record', review:'Source or county disagreement; review required', pending:'Address recovered; coordinate match pending', unavailable:'Geocoder unavailable; retry required', 'no-match':'No exact street match; research required', 'not-checked':'Address recorded; coordinates not checked',
};
export function snapshotSourceUrl(e:SnapshotLocation){
 const proof=e.primaryAddressEvidence;
 if(proof?.method===NPPES_PRIMARY_COMPONENTS_METHOD)return proof.sourceUrl;
 if(proof?.method===NPPES_PHONE_SITE_METHOD)return 'https://npiregistry.cms.hhs.gov/provider-view/'+e.key.slice(4);
 if(proof)return 'https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer/0/query?'+new URLSearchParams({where:'OBJECTID='+proof.department.objectId,outFields:'*',returnGeometry:'true',outSR:'4326',f:'pjson'});
 return e.officialAddressEvidence?.sourceUrl??(e.source==='NPPES'?'https://npiregistry.cms.hhs.gov/provider-view/'+e.key.slice(4):e.source==='USFA'?'https://apps.usfa.fema.gov/registry/search':'https://www.floridahealth.gov/wp-content/uploads/2025/08/ems-providers.pdf');
}
export function snapshotMapRows(state:LocationState|undefined,scope:{county:string;city:string;category:string;query?:string}){
 const terms=(scope.query??'').toLowerCase().trim().split(/\s+/).filter(Boolean);
 const matches=(row:SnapshotLocation)=>{
  if(row.source==='State EMS'&&!state?.floridaPins?.has(row.key))return false;
  if(!terms.length)return true;
  const text=[row.name,state?.floridaPins?.get(row.key)?.name,row.key,row.source,row.state,row.countyName,row.countyFips,row.address?.street,row.address?.city,row.address?.zip].join(' ').toLowerCase();
  return terms.every(term=>text.includes(term));
 };
 const normalize=(s:string)=>s.trim().toLowerCase().replace(/\s+(county|parish|borough|planning region|census area|municipality)$/,'');
 return [...(state?.entries.values()??[])].filter(e=>e.status==='mapped'&&e.match&&e.address&&(!e.sourceCounty||e.sourceCounty===e.countyFips)&&(scope.category==='all'||(scope.category==='fire'?e.source==='USFA':e.source!=='USFA'))&&(scope.county==='all'||e.countyFips===scope.county||normalize(e.countyName??'')===normalize(scope.county))&&(scope.city==='all'||normalize(e.address.city)===normalize(scope.city))&&matches(e));
}

// Keep address comparisons outside coordinate selection and county assignment.
const streetIndexes=new WeakMap<LocationState,Map<string,SnapshotLocation|null>>();
const streetKey=(a:StreetAddress)=>JSON.stringify([a.state,a.city,a.street].map(v=>v.trim().toUpperCase()));
// Weaker equivalence is only for review text. Never use it for coordinates.
const reviewIndexes=new WeakMap<LocationState,Map<string,SnapshotLocation[]>>();
function reviewKey(a:StreetAddress){
 const aliases:Record<string,string>={STREET:'ST',ROAD:'RD',AVENUE:'AVE',DRIVE:'DR',BOULEVARD:'BLVD',WEST:'W',EAST:'E',NORTH:'N',SOUTH:'S'};
 const street=a.street.toUpperCase().replace(/[.,]/g,'').trim().split(/\s+/).map(v=>Object.prototype.hasOwnProperty.call(aliases,v)?aliases[v]:v).join(' ');
 return JSON.stringify([a.state,a.city.trim().toUpperCase(),street,a.zip]);
}
function alternateStreetReview(a:StreetAddress,state:LocationState,original:SnapshotLocation){
 let index=reviewIndexes.get(state);
 if(!index){
  index=new Map();
  for(const entry of state.entries.values()){
   if(entry.status!=='mapped'||!entry.address||!entry.match)continue;
   const key=reviewKey(entry.address);
   const list=index.get(key)??[];
   list.push(entry);index.set(key,list);
  }
  reviewIndexes.set(state,index);
 }
 const matches=index.get(reviewKey(a));
 if(!matches?.length)return '';
 const first=matches[0];
 if(matches.some(m=>m.state!==original.state||!m.countyFips||m.countyFips!==first.countyFips||
    (m.sourceCounty&&m.sourceCounty!==m.countyFips)||(original.sourceCounty&&original.sourceCounty!==m.countyFips)||
    m.match?.latitude!==first.match?.latitude||m.match?.longitude!==first.match?.longitude))return '';
 return 'Address review only. Compare '+a.street+' with '+first.address!.street+' in '+matches.map(m=>m.key).join(', ')+'. The city and ZIP agree. Confirm the operating site before routing. No provider link or coordinates transferred.';
}
export function retainedZipReview(row:SourceDirectoryRecord,state:LocationState|undefined,location:ListingLocation){
 const a=location.address;
 if(!state||!a||location.status!=='no-match'||row[9]||!a.zip||!isPhysicalStreet(a.street))return '';
 const identity=snapshotRegistryIdentity(row);
 const key=identity&&registryIdentityKey(identity);
 const original=key?state.entries.get(key):undefined;
 if(!original||original.status!=='no-match'||original.sourceCounty!==row[6]||original.state!==row[3]||
    !original.address||streetKey(original.address)!==streetKey(a)||original.address.zip!==a.zip)return '';
 const comparison=alternateStreetReview(a,state,original);
 if(comparison||!row[6])return comparison;
 let index=streetIndexes.get(state);
 if(!index){
  index=new Map();
  for(const other of state.entries.values()){
   if(other.status!=='mapped'||!other.address||!other.match)continue;
   const id=streetKey(other.address);
   index.set(id,index.has(id)?null:other);
  }
  streetIndexes.set(state,index);
 }
 const other=index.get(streetKey(a));
 if(!other?.address?.zip||other.state!==row[3]||other.countyFips!==row[6]||
    other.sourceCounty&&other.sourceCounty!==row[6])return '';
 const zip=other.address.zip.slice(0,5);
 if(!/^\d{5}$/.test(zip)||!/^\d{5}/.test(a.zip)||zip===a.zip.slice(0,5))return '';
 return 'ZIP review only. This listing reports '+a.zip+'. A separate '+other.source+' record ('+other.key+') reports '+zip+' for the same street and city. Confirm the ZIP before routing. No shared provider identity or map pin is inferred.';
}
