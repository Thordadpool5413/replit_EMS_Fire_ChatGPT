import type { ProviderProfileRef } from '../navigation/providerProfileUrl';
import { departmentProfile, profileSourceKey } from './departmentIdentity';
import {matchesProviderService,type ProviderServiceClassification} from './providerServiceClassification';

declare const __APP_SOURCE_COMMIT__: string;

export type DirectoryProvider = {
  ref: ProviderProfileRef;
  name: string;
  city: string;
  zip: string;
  county: string;
  countyBasis?: 'Census 2020 ZIP area' | 'Texas DSHS mailing county' | 'Census 2024 Ohio roster locality' | 'USGS and Census locality match' | 'Census street address match' | 'Ohio roster corroborated by federal directory' | 'Westchester regional EMS directory' | 'North Carolina OSFM directory' | 'Official municipality directory';
  countyMatchAddress?: string;
  countyConflict?: { registry: string; streetMatch: string };
  kind: 'ems' | 'fire' | 'combined';
  // Optional for legacy editions. An explicit empty classification is not missing delivery.
  serviceClassification?:ProviderServiceClassification;
  address?: string;
  point?: [number, number];
  pointBasis?: string;
  pointAddress?: string;
  aliases?: string[];
  otherPlaces?: { county: string; city: string; basis: string }[];
};

export type DirectoryServiceFilter={clinical:string;transport:string;context:'all'|'combined'|'fire-medical'|'unreported'|'no-medical'|'conflicting'};
export const DEFAULT_DIRECTORY_SERVICE_FILTER:DirectoryServiceFilter={clinical:'all',transport:'all',context:'all'};
export function activeDirectoryServiceFilter(f:DirectoryServiceFilter=DEFAULT_DIRECTORY_SERVICE_FILTER){
 return f.clinical!=='all'||f.transport!=='all'||f.context!=='all';
}
export function matchesDirectoryServiceFilter(row:DirectoryProvider,f:DirectoryServiceFilter=DEFAULT_DIRECTORY_SERVICE_FILTER){
 if(!activeDirectoryServiceFilter(f))return true;
 if(f.context==='combined'&&row.kind!=='combined')return false;
 const s=row.serviceClassification;
 if(!s)return f.context==='combined'&&f.clinical==='all'&&f.transport==='all';
 if(f.context==='unreported'&&s.observations.length)return false;
 if(f.context==='no-medical'&&!s.noMedicalReported)return false;
 if(f.context==='conflicting'&&!s.conflictingMedicalScope)return false;
 if(f.context==='fire-medical'&&((row.kind!=='fire'&&row.kind!=='combined')||!(s.clinical.length||s.transport.length||s.communityParamedicine)))return false;
 return matchesProviderService(s,f.clinical,f.transport);
}

const pending = new Map<string, Promise<DirectoryProvider[]>>();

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

export function filterProviders(
  rows: DirectoryProvider[],
  scope: {
    category: 'all' | 'ems' | 'fire';
    countyFips?: string;
    city?: string;
    zip?: string;
    query?: string;
    unassignedOnly?: boolean;
    serviceFilter?:DirectoryServiceFilter;
  },
) {
  const words = (scope.query ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const city = scope.city?.trim().toLowerCase();
  const matches = rows.filter((row) => {
    if (scope.unassignedOnly && (row.county || row.otherPlaces?.length)) return false;
    const disputed = row.countyConflict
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
    if (scope.category !== 'all' && row.kind !== 'combined' && row.kind !== scope.category) return false;
    if(!matchesDirectoryServiceFilter(row,scope.serviceFilter))return false;
    const searchable = [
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
  return matches.filter((row) => {
    if (row.ref.state !== 'MA' || row.ref.source !== 'state-ems') return true;
    const canonicalKey = profileSourceKey(departmentProfile(row.ref));
    const sourceKey = profileSourceKey(row.ref);
    return canonicalKey === sourceKey || !matches.some(
      (other) => other !== row && profileSourceKey(departmentProfile(other.ref)) === canonicalKey,
    );
  });
}

// A failed detail lookup does not invalidate a separately loaded canonical
// directory entry. Never substitute a name match, alias candidate or another
// state's entry when rendering a partial public record.
export function exactDirectoryProvider(rows: readonly DirectoryProvider[]|undefined, ref: ProviderProfileRef|undefined){
  if(!ref||!rows)return undefined;
  const matches=rows.filter(row=>row.ref.state===ref.state&&row.ref.source===ref.source&&row.ref.id===ref.id);
  return matches.length===1?matches[0]:undefined;
}
