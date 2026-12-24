import {checkTrace,serviceReview,traceSearchTerms,type ReviewCount,type ServiceTrace} from './serviceReviewEvidence';
import type { ProviderProfileRef } from '../navigation/providerProfileUrl';
import { departmentProfile, profileSourceKey } from './departmentIdentity';
import {matchesProviderService,validateProviderServiceClassification,type ProviderServiceClassification} from './providerServiceClassification';

declare const __APP_SOURCE_COMMIT__: string;

export type DirectoryProvider = {
  ref: ProviderProfileRef;
  name: string;
  city: string;
  zip: string;
  county: string;
  countyReviewNote?: string;
  countyBasis?: 'Street and ZIP match · directory only' | 'Street and city match · directory only' | 'Texas matching legal name and mailing address' | 'Census 2020 ZIP area' | 'Texas DSHS mailing county' | 'Census 2024 Ohio roster locality' | 'USGS and Census locality match' | 'Census street address match' | 'Ohio roster corroborated by federal directory' | 'Westchester regional EMS directory' | 'North Carolina OSFM directory' | 'Official municipality directory';
  countyMatchAddress?: string;
  countyConflict?: { registry: string; streetMatch: string };
  kind: 'ems' | 'fire' | 'combined';
  // Optional for legacy editions. An explicit empty classification is not missing delivery.
  serviceClassification?:ProviderServiceClassification;
  serviceTrace?:ServiceTrace;
  address?: string;
  point?: [number, number];
  pointBasis?: string;
  pointAddress?: string;
  aliases?: string[];
  otherPlaces?: { county: string; city: string; basis: string }[];
};

export type DirectoryServiceFilter={review?:keyof ReviewCount;clinical:string;transport:string;context:'all'|'combined'|'fire-only'|'ems-only'|'community'|'fire-medical'|'unreported'|'no-medical'|'conflicting'};
export const DEFAULT_DIRECTORY_SERVICE_FILTER:DirectoryServiceFilter={clinical:'all',transport:'all',context:'all'};
export function activeDirectoryServiceFilter(f:DirectoryServiceFilter=DEFAULT_DIRECTORY_SERVICE_FILTER){
 return !!f.review||f.clinical!=='all'||f.transport!=='all'||f.context!=='all';
}
export function matchesOrganization(row: DirectoryProvider, category: 'all'|'fire'|'ems') {
 const service=row.serviceClassification;
 return category==='all'||row.kind===category||row.kind==='combined'||
   (category==='ems' && !!service && Boolean(service.clinical.length || service.transport.length || service.communityParamedicine));
}

export function matchesDirectoryServiceFilter(row:DirectoryProvider,f:DirectoryServiceFilter=DEFAULT_DIRECTORY_SERVICE_FILTER){
 if(!activeDirectoryServiceFilter(f))return true;
 if(f.context==='fire-only'&&row.kind!=='fire')return false;
 if(f.context==='ems-only'&&row.kind!=='ems')return false;
 if(f.context==='combined'&&row.kind!=='combined')return false;
 const s=row.serviceClassification;
 if(f.review&&(!s||!row.serviceTrace||!serviceReview(s,row.serviceTrace)[f.review]))return false;
 if(!s)return ['combined','fire-only','ems-only'].includes(f.context)&&f.clinical==='all'&&f.transport==='all';
 if(f.context==='community'&&!s.communityParamedicine)return false;
 if(f.context==='unreported'&&s.observations.length)return false;
 if(f.context==='no-medical'&&!s.noMedicalReported)return false;
 if(f.context==='conflicting'&&!s.conflictingMedicalScope)return false;
 if(f.context==='fire-medical'&&((row.kind!=='fire'&&row.kind!=='combined')||!(s.clinical.length||s.transport.length||s.communityParamedicine)))return false;
 return matchesProviderService(s,f.clinical,f.transport);
}

export type DirectoryServiceEdition={schemaVersion:1;state:string;byRoute:Record<string,ProviderServiceClassification>;reviewByRoute?:Record<string,ServiceTrace>};
/** Bind only the exact same state and complete route population. Do not mix
 * editions or turn unavailable delivery into a source-reported unknown. */
export function attachDirectoryServiceEdition(rows:DirectoryProvider[],state:string,edition:DirectoryServiceEdition){
 if(edition?.schemaVersion!==1||edition.state!==state||!edition.byRoute||Object.keys(edition.byRoute).length!==rows.length)throw Error('Unexpected service classification edition');
 const traces=edition.reviewByRoute;
 if(traces!==undefined&&(!traces||Object.keys(traces).length!==rows.length))throw Error('Incomplete service review population');
 const seen=new Set<string>();
 return rows.map(row=>{
  const route=row.ref.source+'/'+row.ref.id,service=edition.byRoute[route];
  if(row.ref.state!==state||seen.has(route)||!Object.hasOwn(edition.byRoute,route)||!service||!Array.isArray(service.clinical)||!Array.isArray(service.transport)||!Array.isArray(service.observations))throw Error('Unexpected service classification route');
  seen.add(route);
  const {serviceTrace:_stale,...original}=row;
  return {...original,serviceClassification:validateProviderServiceClassification(service),
   ...(traces?{serviceTrace:checkTrace(traces[route],row.ref)}:{})};
 });
}
const pending = new Map<string, Promise<DirectoryProvider[]>>();
const pendingClassifications=new Map<string,Promise<DirectoryServiceEdition>>();
function loadDirectoryServiceEdition(state:string,refresh=false){
 if(refresh)pendingClassifications.delete(state);
 let task=pendingClassifications.get(state);
 if(!task){
  task=fetch((import.meta.env?.BASE_URL??'/')+'data/providers/service-classification-'+state+'.json',{signal:AbortSignal.timeout(30000),cache:'no-store'}).then(async response=>{
   if(!response.ok)throw Error('Service classifications unavailable');
   const revision=response.headers.get('X-Provider-Catalog-Commit');
   const expected=typeof __APP_SOURCE_COMMIT__==='string'?__APP_SOURCE_COMMIT__.toLowerCase():'';
   if(revision&&expected&&revision.toLowerCase()!==expected)throw Error('Service classification edition differs from running app');
   return await response.json() as DirectoryServiceEdition;
  }).catch(error=>{pendingClassifications.delete(state);throw error;});
  pendingClassifications.set(state,task);
 }
 return task;
}
/** Load classification only for consumers that need it; preserve existing
 * registry/geography callers and tolerate unavailable enrichment explicitly. */
export async function loadClassifiedProviderCatalog(state:string,refresh=false){
 const rows=await loadProviderCatalog(state,refresh);
 try{return attachDirectoryServiceEdition(rows,state,await loadDirectoryServiceEdition(state,refresh));}
 catch{pendingClassifications.delete(state);return rows;}
}

export function loadProviderCatalog(state: string, refresh = false) {
  if (!/^[A-Z]{2}$/.test(state)) return Promise.reject(new Error('Invalid state'));
  if (refresh) pending.delete(state);
  let task = pending.get(state);
  if (!task) {
    task = fetch((import.meta.env?.BASE_URL ?? '/') + 'data/providers/' + state + '.json', {
      signal: AbortSignal.timeout(30000),
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) {
          const error = new Error(`Department directory unavailable for ${state} (HTTP ${response.status})`) as Error & { status: number };
          error.status = response.status;
          throw error;
        }
        const catalogCommit = response.headers.get('X-Provider-Catalog-Commit');
        const expectedCommit = typeof __APP_SOURCE_COMMIT__ === 'string' ? __APP_SOURCE_COMMIT__.toLowerCase() : '';
        if (catalogCommit && expectedCommit && catalogCommit.toLowerCase() !== expectedCommit) {
          throw Error('Provider directory and running app revisions do not match. Reload the latest app before reviewing imports.');
        }
        const rows = (await response.json()) as DirectoryProvider[];
        if (!Array.isArray(rows) || rows.some((row) => row.ref?.state !== state || !row.name))
          throw Error('Invalid department directory');
        return rows;
      })
      .catch((error) => {
        pending.delete(state);
        throw error;
      });
    pending.set(state, task);
  }
  return task;
}

/** Rank only after filtering. Preserve secondary station and source matches, with their basis. */
export function directoryMatch(row: DirectoryProvider, query?: string) {
  const q=query?.trim().toLowerCase().replace(/\s+/g,' ');
  if (!q) return {rank:0,label:''};
  const name=row.name.toLowerCase(), city=row.city.toLowerCase();
  if (row.ref.id.toLowerCase()===q||row.zip===q||name===q) return {rank:0,label:'Exact name, ZIP or ID'};
  if (city===q) return {rank:1,label:'City match'};
  if (name.includes(q)) return {rank:2,label:'Department name'};
  if (row.aliases?.some(a=>a.toLowerCase().includes(q))) return {rank:3,label:'Alternate name'};
  if (city.includes(q)||row.address?.toLowerCase().includes(q)) return {rank:4,label:'Location match'};
  if (row.otherPlaces?.some(place=>place.city.toLowerCase().includes(q))) return {rank:5,label:'Additional location'};
  return {rank:6,label:'Other matching terms in directory or service records'};
}

export function filterProviders(
  rows: DirectoryProvider[],
  scope: {
    category: 'all' | 'ems' | 'fire';
    countyFips?: string;
    city?: string;
    zip?: string;
    query?: string;
    unassignedOnly?: boolean;
    documentedCountyOnly?: boolean;
    serviceFilter?:DirectoryServiceFilter;
  },
) {
  const words = (scope.query ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const city = scope.city?.trim().toLowerCase();
  const matches = rows.filter((row) => {
    if (scope.unassignedOnly && (row.county || row.otherPlaces?.length)) return false;
    const disputed = row.countyConflict && !(scope.documentedCountyOnly && scope.countyFips)
      ? [row.countyConflict.registry, row.countyConflict.streetMatch].map(county => ({ county, city: row.city }))
      : [];
    const places = [{ county: row.county, city: row.city }, ...(row.otherPlaces ?? []), ...disputed];
    if (
      (scope.countyFips || city) &&
      !places.some(
        (p) =>
          (!scope.countyFips || p.county === scope.countyFips) && (!city || p.city.toLowerCase() === city),
      )
    )
      return false;
    if (scope.zip && !row.zip.startsWith(scope.zip)) return false;
    if (!matchesOrganization(row,scope.category)) return false;
    if(!matchesDirectoryServiceFilter(row,scope.serviceFilter))return false;
    if(!words.length)return true;
    const searchable = [
      ...traceSearchTerms(row.serviceTrace),
      row.name,
      row.ref.id,
      row.city,
      row.zip,
      row.address,
      ...(row.aliases ?? []),
      ...places.map((p) => p.city),
    ]
      .join(' ')
      .toLowerCase();
    return words.every((word) => searchable.includes(word));
  });
  const unique = matches.filter((row) => {
    if (row.ref.state !== 'MA' || row.ref.source !== 'state-ems') return true;
    const canonicalKey = profileSourceKey(departmentProfile(row.ref));
    const sourceKey = profileSourceKey(row.ref);
    return canonicalKey === sourceKey || !matches.some(
      (other) => other !== row && profileSourceKey(departmentProfile(other.ref)) === canonicalKey,
    );
  });
  if(!words.length)return unique;
  return unique.map(row=>({row,rank:directoryMatch(row,scope.query).rank}))
    .sort((a,b)=>a.rank-b.rank).map(item=>item.row);
}

// A failed detail lookup does not invalidate a separately loaded canonical
// directory entry. Never substitute a name match, alias candidate or another
// state's entry when rendering a partial public record.
export function exactDirectoryProvider(rows: readonly DirectoryProvider[]|undefined, ref: ProviderProfileRef|undefined){
  if(!ref||!rows)return undefined;
  const matches=rows.filter(row=>row.ref.state===ref.state&&row.ref.source===ref.source&&row.ref.id===ref.id);
  return matches.length===1?matches[0]:undefined;
}
