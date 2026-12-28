import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CircleAlert, FileSearch, MapPin, Search, ShieldCheck } from 'lucide-react';
import type { Agency } from '../types';
import { providerProfileHref } from '../navigation/providerProfileUrl';
import {
  loadNationalDirectoryForReconciliation,
  reconcileDirectoryProviders,
  type TmDirectoryLoadResult,
  type TmDirectoryMatch,
  type TmDirectoryMatchStatus,
} from '../services/tmNationalReconciliation';

type Props = {
  savedAgencies: Agency[];
  states: string[];
  expectedProfiles: number;
  onOpenSavedProvider: (agencyId: string) => void;
};

const statusLabels: Record<TmDirectoryMatchStatus, string> = {
  'needs-match': 'No saved identity match',
  ambiguous: 'Multiple saved matches',
  unresolved: 'Source identity unresolved',
  linked: 'Exact identity match',
};

const statusOrder: Record<TmDirectoryMatchStatus, number> = {
  'needs-match': 0,
  ambiguous: 1,
  unresolved: 2,
  linked: 3,
};

function loadLabel(result: TmDirectoryLoadResult | null, loading: boolean) {
  if (loading) {
    return result
      ? `Loading directory states (${result.loadedStates}/${result.expectedStates})`
      : 'Loading the retained directory';
  }
  if (!result) return 'Directory reconciliation unavailable';
  if (result.complete) return 'Complete against the pinned directory population';
  return `Partial directory view · ${result.loadedStates}/${result.expectedStates} states loaded`;
}

export function TmDirectoryReconciliation({
  savedAgencies,
  states,
  expectedProfiles,
  onOpenSavedProvider,
}: Props) {
  const [loaded, setLoaded] = useState<TmDirectoryLoadResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<{ loadedStates: number; expectedStates: number } | null>(null);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'needs-review' | TmDirectoryMatchStatus | 'all'>('needs-review');
  const [visibleLimit, setVisibleLimit] = useState(30);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoaded(null);
    setProgress({ loadedStates: 0, expectedStates: states.length });
    void loadNationalDirectoryForReconciliation(states, expectedProfiles, undefined, (loadedStates, expectedStates) => {
      if (active) {
        setProgress({ loadedStates, expectedStates });
      }
    }).then((result) => {
      if (active) setLoaded(result);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [expectedProfiles, states]);

  const reconciliation = useMemo(() =>
    loaded ? reconcileDirectoryProviders(loaded.rows, savedAgencies) : null, [loaded, savedAgencies]);

  const filtered = useMemo(() => {
    if (!reconciliation) return [];
    const search = query.trim().toLocaleLowerCase();
    return reconciliation.rows
      .filter((item) => {
        if (stateFilter !== 'all' && item.provider.ref.state !== stateFilter) return false;
        if (statusFilter === 'needs-review' && item.status === 'linked') return false;
        if (statusFilter !== 'all' && statusFilter !== 'needs-review' && item.status !== statusFilter) return false;
        const searchable = [
          item.provider.name,
          item.provider.city,
          item.provider.county,
          item.provider.ref.state,
          item.provider.kind,
          item.provider.ref.source,
          statusLabels[item.status],
        ].join(' ').toLocaleLowerCase();
        return !search || searchable.includes(search);
      })
      .sort((a, b) =>
        statusOrder[a.status] - statusOrder[b.status] ||
        a.provider.name.localeCompare(b.provider.name) ||
        a.routeKey.localeCompare(b.routeKey),
      );
  }, [query, reconciliation, stateFilter, statusFilter]);

  const visible = filtered.slice(0, visibleLimit);

  return (
    <section className="tmfd__reconciliation" aria-labelledby="tmfd-reconciliation-title" data-testid="section-directory-reconciliation">
      <div className="tmfd__section-heading">
        <div>
          <span className="tmfd__section-kicker">Identity reconciliation</span>
          <h2 id="tmfd-reconciliation-title">Directory routes and saved profiles</h2>
        </div>
        <span className="tmfd__section-count" data-testid="status-reconciliation-load">
          {loadLabel(loaded ?? (progress ? { rows: [], ...progress, failedStates: [], complete: false } : null), loading)}
        </span>
      </div>
      <div className="tmfd__reconciliation-boundary" data-testid="status-reconciliation-private">
        <ShieldCheck size={16} aria-hidden="true" />
        <p>Private workspace view. Links use exact state-scoped identity only; they do not certify current operations. Unresolved or unmatched listings remain separate—no name-only link is created.</p>
      </div>

      {reconciliation && (
        <>
          <div className="tmfd__reconciliation-metrics" data-testid="grid-reconciliation-counts">
            <article><span>Directory routes loaded</span><strong data-testid="text-reconciliation-routes">{reconciliation.counts.directoryRoutes.toLocaleString()}</strong></article>
            <article><span>Exact identity-linked routes</span><strong data-testid="text-reconciliation-linked">{reconciliation.counts.linkedRoutes.toLocaleString()}</strong></article>
            <article><span>Supported routes without a saved match</span><strong data-testid="text-reconciliation-unmatched">{reconciliation.counts.unmatchedRoutes.toLocaleString()}</strong></article>
            <article><span>Unresolved source namespaces</span><strong data-testid="text-reconciliation-unresolved">{reconciliation.counts.unresolvedRoutes.toLocaleString()}</strong></article>
            <article><span>Ambiguous saved matches</span><strong data-testid="text-reconciliation-ambiguous">{reconciliation.counts.ambiguousRoutes.toLocaleString()}</strong></article>
            <article><span>Saved profiles without a directory key</span><strong data-testid="text-reconciliation-saved-unmatched">{reconciliation.counts.savedProfilesWithoutDirectoryMatch.toLocaleString()}</strong></article>
          </div>
          {(!loaded?.complete || reconciliation.counts.duplicateDirectoryRoutes > 0 || reconciliation.counts.duplicateSavedIdentityKeys > 0) && (
            <p className="tmfd__reconciliation-warning" role="status" data-testid="status-reconciliation-limit">
              <CircleAlert size={15} aria-hidden="true" />
              {!loaded?.complete
                ? `This is not a complete national reconciliation. ${loaded?.failedStates.length ? `${loaded.failedStates.length} state catalogs could not be loaded; ` : ''}the loaded total must match the pinned directory population before national counts can be treated as complete.`
                : 'Duplicate canonical identities are held for review and are not auto-linked.'}
            </p>
          )}

          <div className="tmfd__reconciliation-filters" role="search">
            <label className="tmfd__search">
              <Search size={16} aria-hidden="true" />
              <span className="tmfd__sr-only">Search directory provider, territory, or identity status</span>
              <input
                value={query}
                onChange={(event) => { setQuery(event.target.value); setVisibleLimit(30); }}
                placeholder="Search provider, territory, or source"
                data-testid="input-reconciliation-search"
              />
            </label>
            <label className="tmfd__select-wrap">
              <span className="tmfd__sr-only">Filter by directory state</span>
              <select value={stateFilter} onChange={(event) => { setStateFilter(event.target.value); setVisibleLimit(30); }} data-testid="select-reconciliation-state">
                <option value="all">All jurisdictions</option>
                {states.map((state) => <option key={state} value={state}>{state}</option>)}
              </select>
            </label>
            <label className="tmfd__select-wrap">
              <span className="tmfd__sr-only">Filter by identity result</span>
              <select value={statusFilter} onChange={(event) => {
                setStatusFilter(event.target.value as typeof statusFilter);
                setVisibleLimit(30);
              }} data-testid="select-reconciliation-status">
                <option value="needs-review">Needs review</option>
                <option value="all">All identity results</option>
                <option value="needs-match">No saved identity match</option>
                <option value="ambiguous">Multiple saved matches</option>
                <option value="unresolved">Source identity unresolved</option>
                <option value="linked">Exact identity match</option>
              </select>
            </label>
          </div>

          {loading && !loaded?.rows.length ? (
            <p className="tmfd__reconciliation-empty" role="status">Loading the retained state catalogs. This does not change the directory or saved records.</p>
          ) : visible.length === 0 ? (
            <p className="tmfd__reconciliation-empty" data-testid="status-reconciliation-empty">No directory routes match this search and identity filter.</p>
          ) : (
            <div className="tmfd__reconciliation-list" data-testid="list-reconciliation-results">
              {visible.map((item: TmDirectoryMatch) => (
                <article className="tmfd__reconciliation-row" key={item.routeKey} data-testid={`row-reconciliation-${item.routeKey}`}>
                  <div className="tmfd__reconciliation-main">
                    <div className="tmfd__reconciliation-title">
                      <strong>{item.provider.name}</strong>
                      <span className={`tmfd__reconciliation-status tmfd__reconciliation-status--${item.status}`}>{statusLabels[item.status]}</span>
                    </div>
                    <p>{[item.provider.city, item.provider.county, item.provider.ref.state].filter(Boolean).join(', ')}</p>
                    <small>{item.provider.kind.toUpperCase()} · {item.provider.ref.source} · {item.provider.point ? 'Map point available' : 'No map point'}</small>
                    <p className="tmfd__reconciliation-question">
                      {item.status === 'linked'
                        ? 'Open the saved record to review its private evidence. An identity match does not confirm current operations.'
                        : item.status === 'ambiguous'
                          ? 'Resolve the duplicate saved identity before linking this directory route.'
                          : item.status === 'unresolved'
                            ? 'The source namespace is not reconciled to a supported canonical identity; keep this listing separate.'
                            : 'Review the exact source-native identity before creating or linking a private workspace record.'}
                    </p>
                  </div>
                  <div className="tmfd__reconciliation-actions">
                    {item.savedAgencyId && (
                      <button type="button" onClick={() => onOpenSavedProvider(item.savedAgencyId!)} data-testid={`button-open-saved-${item.routeKey}`}>
                        Open saved profile <ArrowUpRight size={14} aria-hidden="true" />
                      </button>
                    )}
                    <a href={providerProfileHref(item.provider.ref)} data-testid={`link-directory-profile-${item.routeKey}`}>
                      Open directory profile <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                    {!item.provider.point && <span><MapPin size={13} aria-hidden="true" />Reachable without a map point</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
          {filtered.length > visible.length && (
            <button type="button" className="tmfd__load-more" onClick={() => setVisibleLimit((limit) => limit + 30)} data-testid="button-load-more-reconciliation">
              Show {Math.min(30, filtered.length - visible.length)} more of {filtered.length.toLocaleString()}
            </button>
          )}
        </>
      )}

      {!reconciliation && !loading && (
        <p className="tmfd__reconciliation-empty" role="alert" data-testid="status-reconciliation-unavailable">
          <FileSearch size={16} aria-hidden="true" /> The retained directory could not be loaded. No reconciliation result was calculated.
        </p>
      )}
    </section>
  );
}
