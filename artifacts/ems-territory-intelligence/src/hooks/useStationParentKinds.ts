import { useQueries, type UseQueryResult } from '@tanstack/react-query';
import type { ProviderProfileRef } from '../navigation/providerProfileUrl';
import { loadProviderCatalog, type DirectoryProvider } from '../services/providerCatalog';
import type { NerisMapRow } from '../services/nerisStationMap';

export function stationProfileKey(ref: ProviderProfileRef) {
  return [ref.state, ref.source, ref.id].join('/');
}

function parentKinds(catalogs: UseQueryResult<DirectoryProvider[]>[]) {
  return Object.fromEntries(catalogs.flatMap(({ data }) =>
    (data ?? []).map(({ ref, kind }) => [stationProfileKey(ref), kind]),
  )) as Partial<Record<string, DirectoryProvider['kind']>>;
}

export function useStationParentKinds(rows: NerisMapRow[], enabled: boolean) {
  const parentStates = enabled ? [...new Set(rows.map(({ parentState }) => parentState))].sort() : [];
  return useQueries({
    queries: parentStates.map(state => ({
      queryKey: ['county-map-catalog', state],
      queryFn: () => loadProviderCatalog(state),
      staleTime: Infinity,
    })),
    combine: parentKinds,
  });
}
