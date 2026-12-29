import { useMemo, useState } from 'react';
import type { TmFieldworkDashboardProps, TmWorklistItem } from '../services/tmFieldwork';
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  ChevronRight,
  CircleAlert,
  FileSearch,
  MapPin,
  MapPinned,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react';
import { TmDirectoryReconciliation } from './TmDirectoryReconciliation';
import './TmFieldworkDashboard.css';

const kindLabels: Record<TmWorklistItem['kind'], string> = {
  'due-follow-up': 'Follow-up due',
  'evidence-conflict': 'Evidence conflict',
  'phase12-lead': 'Phase 1–2 lead',
  'profile-gap': 'Profile gap',
};

const gapFallbacks: Record<string, string> = {
  operator: 'Operator',
  agreements: 'Agreements',
  staffing: 'Staffing',
  leaders: 'Leaders',
  grantRecipients: 'Grant recipients',
  equipment: 'Equipment',
  outcomes: 'Outcomes',
  'follow-up': 'Follow-up',
  conflict: 'Conflict',
};

const titleCase = (value: string) =>
  value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatDate = (value?: string) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
};

const placeLabel = (item: TmWorklistItem) =>
  [item.city, item.county, item.stateCode].filter(Boolean).join(', ');

export const TmFieldworkDashboard = ({
  items,
  coverage,
  overall,
  savedAgencies,
  directoryStates,
  role,
  territories,
  gapTypes,
  onOpenProvider,
  onScheduleFollowUp,
  onDrillThrough,
}: TmFieldworkDashboardProps) => {
  const [query, setQuery] = useState('');
  const [territoryFilter, setTerritoryFilter] = useState('all');
  const [gapFilter, setGapFilter] = useState('all');
  const [visibleLimit, setVisibleLimit] = useState(50);

  const gapLabels = useMemo(
    () => new Map(gapTypes.map((gap) => [gap.value, gap.label])),
    [gapTypes],
  );

  const filteredItems = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return items
      .filter((item) => {
        const territory = item.county ? `${item.county}, ${item.stateCode}` : item.stateCode;
        const territoryMatches = territoryFilter === 'all' ||
          territory.toLocaleLowerCase() === territoryFilter.toLocaleLowerCase() ||
          item.stateCode.toLocaleLowerCase() === territoryFilter.toLocaleLowerCase();
        const gapMatches = gapFilter === 'all' || item.gapType === gapFilter;
        const gapLabel = gapLabels.get(item.gapType) ?? gapFallbacks[item.gapType] ?? titleCase(item.gapType);
        const searchable = [
          item.agencyName,
          item.stateCode,
          item.city,
          item.county,
          territory,
          item.gapType,
          gapLabel,
          kindLabels[item.kind],
          item.title,
          item.whyNow,
          item.question,
        ].filter(Boolean).join(' ').toLocaleLowerCase();
        return territoryMatches && gapMatches && (!search || searchable.includes(search));
      })
      .sort((a, b) => b.priority - a.priority);
  }, [gapFilter, gapLabels, items, query, territoryFilter]);
  const visibleItems = filteredItems.slice(0, visibleLimit);

  const showCoveragePartial = coverage.some((row) =>
    row.publicEvidenceProfiles < row.directoryProfiles || row.numerator < row.denominator,
  );

  return (
    <main className="tmfd" data-testid="workspace-tm-fieldwork-dashboard">
      <header className="tmfd__header">
        <div className="tmfd__header-copy">
          <div className="tmfd__eyebrow">
            <span className="tmfd__pulse" aria-hidden="true" />
            Territory manager desk
            <span className="tmfd__eyebrow-divider" aria-hidden="true">/</span>
            {role === 'editor' ? 'Editor workspace' : 'Read-only workspace'}
          </div>
          <h1>Fieldwork, with the evidence in view.</h1>
          <p>Retained provider signals, separated from public directory facts.</p>
        </div>
        <div className="tmfd__header-mark" aria-hidden="true">
          <FileSearch size={23} strokeWidth={1.7} />
        </div>
      </header>

      <section className="tmfd__overview" aria-label="Territory coverage overview">
        <div className="tmfd__overview-title">
          <div>
            <span className="tmfd__section-kicker">Coverage snapshot</span>
            <h2>What the retained record supports</h2>
          </div>
          <span className="tmfd__scope-tag"><ShieldCheck size={14} /> Evidence-led</span>
        </div>
        <div className="tmfd__metrics">
          <article className="tmfd__metric tmfd__metric--verified" data-testid="metric-verified-coverage">
            <span className="tmfd__metric-label">Confirmed checklist items</span>
            <strong><span>{overall.verifiedNumerator.toLocaleString()}</span><i>/</i>{overall.verifiedDenominator.toLocaleString()}</strong>
            <small>{overall.supportedNumerator.toLocaleString()} supported by saved values · saved accounts only</small>
          </article>
          <article className="tmfd__metric" data-testid="metric-factual-profiles">
            <span className="tmfd__metric-label">Saved profiles with source evidence</span>
            <strong><span>{overall.factualProfiles.toLocaleString()}</span><i>/</i>{overall.factualDenominator.toLocaleString()}</strong>
            <small>At least one linked source fact; not field completeness</small>
          </article>
          <article className="tmfd__metric" data-testid="metric-directory-profiles">
            <span className="tmfd__metric-label">Public directory routes</span>
            <strong>{overall.directoryProfiles.toLocaleString()}</strong>
            <small>Build snapshot {overall.directorySnapshotDate}; active provider universe is unmeasured</small>
          </article>
          <div className="tmfd__integrity-note" data-testid="status-evidence-boundary">
            <ShieldCheck size={17} aria-hidden="true" />
            <p>Each saved account has a fixed checklist. Unknowns remain open. Dated outcomes count only for their reported cohort and period. This is not nationwide completeness.</p>
          </div>
        </div>
      </section>

      <section className="tmfd__coverage" aria-labelledby="tmfd-coverage-title">
        <div className="tmfd__section-heading">
          <div>
            <span className="tmfd__section-kicker">By territory and field</span>
            <h2 id="tmfd-coverage-title">Coverage detail</h2>
          </div>
          <span className="tmfd__section-count" data-testid="text-coverage-row-count">{coverage.length} {coverage.length === 1 ? 'row' : 'rows'}</span>
        </div>
        {coverage.length === 0 ? (
          <div className="tmfd__empty tmfd__empty--compact" data-testid="status-coverage-empty">
            <div className="tmfd__empty-icon"><FileSearch size={18} /></div>
            <div><strong>No coverage rows in this view</strong><p>Coverage detail has not been provided for the current workspace slice.</p></div>
          </div>
        ) : (
          <div className="tmfd__coverage-grid">
            {coverage.map((row, index) => (
              <article className="tmfd__coverage-row" key={`${row.territory}-${row.field}-${index}`} data-testid={`card-coverage-${index}`}>
                <div className="tmfd__coverage-row-top">
                  <div className="tmfd__coverage-name">
                    <span className="tmfd__coverage-field">{row.label || gapLabels.get(row.field) || titleCase(row.field)}</span>
                    <span className="tmfd__coverage-territory"><MapPin size={12} />{row.territory}</span>
                  </div>
                  <button
                    className="tmfd__drill-button"
                    type="button"
                    onClick={() => {
                      const territory = row.territory === 'All saved providers' ? 'all' : row.territory;
                      setTerritoryFilter(territory);
                      setGapFilter(row.field);
                      setQuery('');
                      setVisibleLimit(50);
                      onDrillThrough(territory, row.field);
                    }}
                    aria-label={`Open ${row.label || titleCase(row.field)} coverage in ${row.territory}`}
                    data-testid={`button-drill-coverage-${index}`}
                  >
                    Explore <ChevronRight size={14} />
                  </button>
                </div>
                <div className="tmfd__coverage-counts">
                  <div className="tmfd__coverage-primary">
                    <strong>{row.numerator.toLocaleString()} <span>/ {row.denominator.toLocaleString()}</span></strong>
                    <small>confirmed · {row.supported.toLocaleString()} supported</small>
                  </div>
                  <div className="tmfd__coverage-secondary">
                    <span><b>{row.publicEvidenceProfiles.toLocaleString()}</b> related public records (context only)</span>
                    <span><b>{row.directoryProfiles.toLocaleString()}</b> directory profiles</span>
                  </div>
                </div>
                <details><summary>What counts</summary><ul>{row.questions.map(q=><li key={q}>{q}</li>)}</ul></details>
                <div className="tmfd__coverage-track" aria-hidden="true">
                  <span style={{ width: `${row.denominator > 0 ? Math.max(0, Math.min(100, (row.numerator / row.denominator) * 100)) : 0}%` }} />
                </div>
              </article>
            ))}
          </div>
        )}
        {showCoveragePartial && (
          <p className="tmfd__partial-note" data-testid="status-coverage-partial">
            <CircleAlert size={14} /> Coverage describes retained records in this slice; the remaining denominator may include facts not available in the supplied evidence.
          </p>
        )}
      </section>

      <TmDirectoryReconciliation
        savedAgencies={savedAgencies}
        states={directoryStates}
        expectedProfiles={overall.directoryProfiles}
        onOpenSavedProvider={onOpenProvider}
      />

      <section className="tmfd__worklist" aria-labelledby="tmfd-worklist-title">
        <div className="tmfd__section-heading tmfd__worklist-heading">
          <div>
            <span className="tmfd__section-kicker">Next conversations</span>
            <h2 id="tmfd-worklist-title">Fieldwork queue</h2>
          </div>
          <span className="tmfd__section-count" data-testid="text-worklist-count">{filteredItems.length} of {items.length} items</span>
        </div>

        <div className="tmfd__filters" role="search">
          <label className="tmfd__search">
            <Search size={16} aria-hidden="true" />
            <span className="tmfd__sr-only">Search provider, territory, or gap type</span>
            <input
              value={query}
              onChange={(event) => { setQuery(event.target.value); setVisibleLimit(50); }}
              placeholder="Search provider, territory, or gap type"
              data-testid="input-worklist-search"
            />
            {query && (
              <button type="button" className="tmfd__clear-search" onClick={() => { setQuery(''); setVisibleLimit(50); }} aria-label="Clear search" data-testid="button-clear-search">Clear</button>
            )}
          </label>
          <label className="tmfd__select-wrap">
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span className="tmfd__sr-only">Filter by territory</span>
            <select value={territoryFilter} onChange={(event) => {
              const territory = event.target.value;
              setTerritoryFilter(territory);
              setVisibleLimit(50);
              onDrillThrough(territory, gapFilter);
            }} data-testid="select-territory-filter">
              <option value="all">All territories</option>
              {territories.map((territory) => <option key={territory} value={territory}>{territory}</option>)}
            </select>
          </label>
          <label className="tmfd__select-wrap">
            <span className="tmfd__sr-only">Filter by profile gap</span>
            <select value={gapFilter} onChange={(event) => {
              const gap = event.target.value;
              setGapFilter(gap);
              setVisibleLimit(50);
              onDrillThrough(territoryFilter, gap);
            }} data-testid="select-gap-filter">
              <option value="all">All gap types</option>
              {gapTypes.map((gap) => <option key={gap.value} value={gap.value}>{gap.label}</option>)}
            </select>
          </label>
        </div>

        {items.length === 0 ? (
          <div className="tmfd__empty" data-testid="status-worklist-empty">
            <div className="tmfd__empty-icon"><Check size={20} /></div>
            <strong>No work items in the supplied scope</strong>
            <p>The parent workspace has not provided follow-ups, evidence conflicts, or profile gaps for this view.</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="tmfd__empty" data-testid="status-worklist-no-matches">
            <div className="tmfd__empty-icon"><Search size={19} /></div>
            <strong>No items match these filters</strong>
            <p>Try another provider, territory, or gap type.</p>
            <button type="button" onClick={() => {
              setQuery('');
              setTerritoryFilter('all');
              setGapFilter('all');
              setVisibleLimit(50);
              onDrillThrough('all', 'all');
            }} data-testid="button-reset-worklist-filters">Reset filters</button>
          </div>
        ) : (
          <div className="tmfd__worklist-list">
            {visibleItems.map((item) => {
              const dateLabel = formatDate(item.dueDate);
              const territory = placeLabel(item) || item.stateCode;
              const gapLabel = gapLabels.get(item.gapType) ?? gapFallbacks[item.gapType] ?? titleCase(item.gapType);
              return (
                <article className="tmfd__item" key={item.key} data-testid={`card-work-item-${item.key}`}>
                  <div className="tmfd__item-rail" aria-hidden="true"><span /></div>
                  <div className="tmfd__item-body">
                    <div className="tmfd__item-topline">
                      <div className="tmfd__badges">
                        <span className={`tmfd__kind tmfd__kind--${item.kind}`}>{kindLabels[item.kind]}</span>
                        <span className="tmfd__gap">{gapLabel}</span>
                        {dateLabel && <span className="tmfd__due"><CalendarClock size={12} />{dateLabel}</span>}
                      </div>
                      <span className="tmfd__priority">Priority {item.priority}</span>
                    </div>
                    <button
                      className="tmfd__provider"
                      type="button"
                      onClick={() => onOpenProvider(item.agencyId)}
                      data-testid={`button-open-provider-${item.key}`}
                    >
                      {item.agencyName}<ArrowUpRight size={15} aria-hidden="true" />
                    </button>
                    <div className="tmfd__item-location">
                      <MapPinned size={13} aria-hidden="true" />
                      <span>{territory}</span>
                      {!item.hasMapPoint && <span className="tmfd__no-map">No map point</span>}
                    </div>

                    <div className="tmfd__reason">
                      <span className="tmfd__reason-label">Why now</span>
                      <p>{item.whyNow}</p>
                    </div>

                    <div className="tmfd__question">
                      <span>Ask on the next call</span>
                      <p>{item.question}</p>
                    </div>

                    <div className="tmfd__item-footer">
                      <div className="tmfd__contact">
                        {item.contactName ? (
                          <>
                            <UserRound size={13} aria-hidden="true" />
                            <span>{item.contactName}{item.contactRole ? ` · ${item.contactRole}` : ''}</span>
                          </>
                        ) : <span className="tmfd__contact-missing">Contact not listed</span>}
                        {item.contactPhone && <a href={`tel:${item.contactPhone}`} data-testid={`link-contact-phone-${item.key}`}>{item.contactPhone}</a>}
                        {item.contactEmail && <a href={`mailto:${item.contactEmail}`} data-testid={`link-contact-email-${item.key}`}>{item.contactEmail}</a>}
                      </div>
                      <button
                        className="tmfd__schedule"
                        type="button"
                        disabled={role !== 'editor'}
                        title={role !== 'editor' ? 'Follow-up scheduling is available to workspace editors.' : undefined}
                        onClick={() => onScheduleFollowUp(item.agencyId, item.title, item.question)}
                        data-testid={`button-schedule-follow-up-${item.key}`}
                      >
                        <CalendarClock size={14} />
                        Schedule follow-up
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            {filteredItems.length > visibleItems.length && (
              <button
                type="button"
                className="tmfd__load-more"
                onClick={() => setVisibleLimit((limit) => limit + 50)}
                data-testid="button-load-more-work-items"
              >
                Show {Math.min(50, filteredItems.length - visibleItems.length)} more
              </button>
            )}
          </div>
        )}
      </section>
      <footer className="tmfd__footer" data-testid="status-workspace-boundary">
        <span><ShieldCheck size={14} /> Workspace work stays private.</span>
        <span>Directory facts and retained evidence are shown as separate counts.</span>
      </footer>
    </main>
  );
};

export default TmFieldworkDashboard;
