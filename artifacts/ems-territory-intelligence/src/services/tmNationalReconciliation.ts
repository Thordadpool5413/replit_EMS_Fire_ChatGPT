import type { Agency } from '../types';
import type { DirectoryProvider } from './providerCatalog';
import { departmentKey, departmentProfile, profileSourceKey } from './departmentIdentity';
import { loadProviderCatalog } from './providerCatalog';
import { routeIdentity } from '../../../../shared/retainedReconciliation.mjs';
import { registryClaims, registryIdentityKey } from './registryAccountLink';

export type TmDirectoryMatchStatus = 'linked' | 'needs-match' | 'ambiguous' | 'unresolved';

export interface TmDirectoryMatch {
  routeKey: string;
  provider: DirectoryProvider;
  canonicalKey?: string;
  status: TmDirectoryMatchStatus;
  savedAgencyId?: string;
}

export interface TmDirectoryReconciliation {
  rows: TmDirectoryMatch[];
  counts: {
    directoryRoutes: number;
    supportedRoutes: number;
    uniqueSupportedKeys: number;
    linkedRoutes: number;
    unmatchedRoutes: number;
    ambiguousRoutes: number;
    unresolvedRoutes: number;
    duplicateDirectoryRoutes: number;
    savedProfiles: number;
    savedProfilesMatched: number;
    savedProfilesWithoutDirectoryMatch: number;
    duplicateSavedIdentityKeys: number;
  };
}

export interface TmDirectoryLoadResult {
  rows: DirectoryProvider[];
  loadedStates: number;
  expectedStates: number;
  failedStates: string[];
  complete: boolean;
}

export type ProviderCatalogLoader = (state: string) => Promise<DirectoryProvider[]>;

function directoryCanonicalKey(provider: DirectoryProvider): string | undefined {
  const r=provider.ref;
  // A reviewed alias may unify valid sources, never a location-only key.
  if (!routeIdentity(r.state,r.source+'/'+r.id)) return undefined;
  const canonical = departmentProfile(provider.ref);
  if (canonical.source === 'regional-ems') return undefined;
  const key = profileSourceKey(canonical);
  return /^(FDID|NPI|NERIS|STATE-EMS):/.test(key)
    ? `${canonical.state}:${key}`
    : undefined;
}

function claimsFor(agency:Agency){
  const state=agency.stateCode.toUpperCase();
  const claims=registryClaims(agency);
  const direct=new Set(claims.keys);
  const keys=new Set(direct);
  if(agency.fdid)keys.add(registryIdentityKey({sourceName:'USFA NFDR',identifier:agency.fdid,stateCode:state})??'');
  if(agency.npiNumber)keys.add(registryIdentityKey({sourceName:'NPPES',identifier:agency.npiNumber,stateCode:state})??'');
  keys.delete('');
  const blocked=claims.invalid.length>0||claims.conflicts.length>0||
    new Set([...keys].map(k=>k.split(':')[0])).size!==keys.size;
  const candidates=new Map<string,boolean>();
  if(agency.registryIdentity&&agency.registryIdentity.stateCode.toUpperCase()!==state)return candidates;
  for(const k of keys){
    const key=state+':'+(departmentKey(state,k)??k);
    candidates.set(key,!!candidates.get(key)||(!blocked&&direct.has(k)));
  }
  return candidates;
}

export function reconcileDirectoryProviders(
  providers: readonly DirectoryProvider[],
  savedAgencies: readonly Agency[],
): TmDirectoryReconciliation {
  const savedByKey = new Map<string, {id:string;eligible:boolean}[]>();
  for (const agency of savedAgencies) {
    for(const [key,eligible] of claimsFor(agency)){
      savedByKey.set(key,[...(savedByKey.get(key)??[]),{id:agency.id,eligible}]);
    }
  }

  const frequency=new Map<string,number>();
  const directoryKeyCounts = new Map<string, number>();
  for (const provider of providers) {
    const native=provider.ref.state+"/"+provider.ref.source+"/"+provider.ref.id;
    frequency.set(native,(frequency.get(native)??0)+1);
    const key = directoryCanonicalKey(provider);
    if (key) directoryKeyCounts.set(key, (directoryKeyCounts.get(key) ?? 0) + 1);
  }

  const matchedSavedIds = new Set<string>();
  let supportedRoutes = 0;
  let linkedRoutes = 0;
  let unmatchedRoutes = 0;
  let ambiguousRoutes = 0;
  let unresolvedRoutes = 0;
  const routeOccurrences = new Map<string, number>();
  let duplicateDirectoryRoutes = 0;

  const rows = providers.map((provider): TmDirectoryMatch => {
    const sourceRoute = `${provider.ref.state}/${provider.ref.source}/${provider.ref.id}`;
    const occurrence = (routeOccurrences.get(sourceRoute) ?? 0) + 1;
    routeOccurrences.set(sourceRoute, occurrence);
    const key = directoryCanonicalKey(provider);
    const routeKey = `${sourceRoute}:${occurrence}`;
    if (!key) {
      unresolvedRoutes += 1;
      if (occurrence > 1) duplicateDirectoryRoutes += 1;
      return { routeKey, provider, status: 'unresolved' };
    }
    supportedRoutes += 1;
    if ((frequency.get(sourceRoute)??0)>1) {
      if(occurrence>1) duplicateDirectoryRoutes += 1;
      ambiguousRoutes += 1;
      return { routeKey, provider, canonicalKey: key, status: 'ambiguous' };
    }
    const matches = savedByKey.get(key) ?? [];
    if (matches.length > 1 || matches[0]?.eligible===false) {
      ambiguousRoutes += 1;
      return { routeKey, provider, canonicalKey: key, status: 'ambiguous' };
    }
    if (matches.length === 1) {
      linkedRoutes += 1;
      matchedSavedIds.add(matches[0]!.id);
      return { routeKey, provider, canonicalKey: key, status: 'linked', savedAgencyId: matches[0]!.id };
    }
    unmatchedRoutes += 1;
    return { routeKey, provider, canonicalKey: key, status: 'needs-match' };
  });

  const uniqueSupportedKeys = directoryKeyCounts.size;

  return {
    rows,
    counts: {
      directoryRoutes: providers.length,
      supportedRoutes,
      uniqueSupportedKeys,
      linkedRoutes,
      unmatchedRoutes,
      ambiguousRoutes,
      unresolvedRoutes,
      duplicateDirectoryRoutes,
      savedProfiles: savedAgencies.length,
      savedProfilesMatched: matchedSavedIds.size,
      savedProfilesWithoutDirectoryMatch: savedAgencies.length - matchedSavedIds.size,
      duplicateSavedIdentityKeys: [...savedByKey.values()].filter((matches) => matches.length > 1).length,
    },
  };
}

export async function loadNationalDirectoryForReconciliation(
  states: readonly string[],
  expectedProfiles: number,
  loader: ProviderCatalogLoader = loadProviderCatalog,
  onProgress?: (loadedStates: number, expectedStates: number) => void,
): Promise<TmDirectoryLoadResult> {
  const orderedStates = [...new Set(states.map((state) => state.toUpperCase()))].sort();
  const rows: DirectoryProvider[] = [];
  const failedStates: string[] = [];
  let cursor = 0;
  let loadedStates = 0;

  async function worker() {
    while (cursor < orderedStates.length) {
      const state = orderedStates[cursor++];
      if (!state) continue;
      try {
        const loaded = await loader(state);
        if (!Array.isArray(loaded) || loaded.some((provider) => provider.ref.state !== state || !provider.name)) {
          throw new Error('Invalid state catalog');
        }
        rows.push(...loaded);
        loadedStates += 1;
      } catch {
        failedStates.push(state);
      }
      onProgress?.(loadedStates, orderedStates.length);
    }
  }

  await Promise.all(Array.from({ length: Math.min(4, orderedStates.length) }, () => worker()));
  const complete = failedStates.length === 0 && loadedStates === orderedStates.length && rows.length === expectedProfiles;
  return {
    rows,
    loadedStates,
    expectedStates: orderedStates.length,
    failedStates: failedStates.sort(),
    complete,
  };
}
