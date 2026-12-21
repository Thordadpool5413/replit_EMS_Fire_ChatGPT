import {useMemo} from 'react';
import {useQueries, type UseQueryResult} from '@tanstack/react-query';
import type {ProviderProfileRef} from '../navigation/providerProfileUrl';
import {
  activeDirectoryServiceFilter, loadClassifiedProviderCatalog, matchesDirectoryServiceFilter,
  matchesOrganization, type DirectoryProvider, type DirectoryServiceFilter,
} from '../services/providerCatalog';
import {stationParentProfile, type NerisMapRow} from '../services/nerisStationMap';

export function stationProfileKey(ref: ProviderProfileRef) {
  return [ref.state, ref.source, ref.id].join('/');
}

function indexParents(catalogs: UseQueryResult<DirectoryProvider[]>[]) {
  const parents = new Map<string, DirectoryProvider>();
  let incomplete = false;
  for (const catalog of catalogs) {
    if (catalog.isError) incomplete = true;
    for (const row of catalog.data ?? []) {
      if (!row.serviceClassification) incomplete = true;
      parents.set(stationProfileKey(row.ref), row);
    }
  }
  return {parents, incomplete, pending: catalogs.some(c => c.isPending)};
}

/** Only filter by exact parent identity. A station may belong to another state. */
export function useStationMatches(rows: NerisMapRow[], category: 'all'|'fire'|'ems', filter: DirectoryServiceFilter) {
  const enabled = category !== 'all' || activeDirectoryServiceFilter(filter);
  const states = enabled ? [...new Set(rows.map(r => r.parentState))].sort() : [];
  const index = useQueries({
    queries: states.map(state => ({
      queryKey: ['classified-map-catalog', state],
      queryFn: () => loadClassifiedProviderCatalog(state),
      staleTime: 300000,
    })),
    combine: indexParents,
  });
  const stations = useMemo(() => !enabled ? rows : rows.filter(station => {
    if (station.parentNameConflict) return false;
    const parent = index.parents.get(stationProfileKey(stationParentProfile(station)));
    return parent && matchesOrganization(parent, category) && matchesDirectoryServiceFilter(parent, filter);
  }), [enabled, rows, index.parents, category, filter]);
  return {stations, enabled, incomplete: index.incomplete, pending: index.pending};
}
