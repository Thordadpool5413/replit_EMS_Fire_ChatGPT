import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { providerProfileHref } from '../navigation/providerProfileUrl';
import {
  parsePortfolioEquipmentPriority,
  equipmentDirectoryCounties,
  PORTFOLIO_EQUIPMENT_PRIORITY,
  type PortfolioEquipmentPrioritySnapshot,
} from '../services/portfolioEquipmentPriority';

const categoryLabels = new Map(PORTFOLIO_EQUIPMENT_PRIORITY.map(item => [item.category, item.label]));
const evidencePath = (import.meta.env?.BASE_URL ?? '/') + 'data/providers/equipment-evidence-priority.json';

export function PublicEquipmentEvidencePriority({
  initialSnapshot,
}: {
  initialSnapshot?: PortfolioEquipmentPrioritySnapshot;
}) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [error, setError] = useState('');
  const [state, setState] = useState('all');
  const [county, setCounty] = useState('all');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (initialSnapshot) return;
    const controller = new AbortController();
    fetch(evidencePath, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Provider equipment evidence is unavailable.');
        return parsePortfolioEquipmentPriority(await response.json());
      })
      .then(result => {
        if (!controller.signal.aborted) {
          setSnapshot(result);
          setError('');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('The current public equipment evidence index could not be loaded.');
      });
    return () => controller.abort();
  }, [initialSnapshot, retry]);

  const states = useMemo(
    () => [...new Set((snapshot?.providers ?? []).map(row => row.ref.state))].sort(),
    [snapshot],
  );
  const counties = useMemo(() => {
    const rows = (snapshot?.providers ?? []).filter(row => state === 'all' || row.ref.state === state);
    return [...new Map(rows.flatMap(row => equipmentDirectoryCounties(row).map(place => [
      `${row.ref.state}/${place.fips}`,
      { key: `${row.ref.state}/${place.fips}`, label: `${place.name} · ${row.ref.state}` },
    ] as const))).values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [snapshot, state]);
  const filtered = useMemo(() => {
    const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return (snapshot?.providers ?? []).filter(row => {
      if (state !== 'all' && row.ref.state !== state) return false;
      if (county !== 'all' && !equipmentDirectoryCounties(row).some(place=>`${row.ref.state}/${place.fips}`===county)) return false;
      if (category !== 'all' && !row.equipment.some(item => item.category === category)) return false;
      const searchable = [
        row.name, row.city, ...equipmentDirectoryCounties(row).map(place=>place.name), row.ref.state, row.equipment.map(item =>
          [item.manufacturer, item.brand, item.model, item.supplier, item.details, item.source.label].join(' '),
        ).join(' '),
      ].join(' ').toLocaleLowerCase();
      return terms.every(term => searchable.includes(term));
    });
  }, [snapshot, state, county, category, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 8));
  const currentPage = Math.min(page, pageCount);

  return <section
    className="pi-surface p-4 min-w-0 space-y-3"
    aria-labelledby="public-equipment-evidence-title"
    data-testid="public-equipment-evidence-priority"
  >
    <header className="flex items-start gap-2">
      <Search size={20} aria-hidden="true" className="shrink-0" />
      <div className="min-w-0">
        <h2 id="public-equipment-evidence-title" className="font-semibold">Portfolio-relevant equipment evidence</h2>
        <p className="text-sm">
          Includes every manufacturer. AED evidence is listed first, followed by monitors/defibrillators,
          mechanical CPR, ventilators, and supplies. Priority is by product category, not by ZOLL adoption.
        </p>
      </div>
    </header>
    <p className="text-xs">
      These are source-backed public records already attached to provider profiles—not a complete inventory.
      A proposal, approval, historical purchase, or contract is not proof of current installed equipment.
    </p>

    {!snapshot && !error && <p role="status">Loading the public equipment evidence index…</p>}
    {error && <div role="alert" className="space-y-2">
      <p>{error}</p>
      <button type="button" className="workspace-button" data-testid="button-retry-equipment-evidence" onClick={() => setRetry(value => value + 1)}>
        Retry
      </button>
    </div>}

    {snapshot && <>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3" data-testid="equipment-evidence-counts">
        <div><dt>Profiles with equipment evidence</dt><dd className="text-xl font-semibold tabular-nums">{snapshot.providerCount.toLocaleString()}</dd></div>
        <div><dt>Equipment evidence records</dt><dd className="text-xl font-semibold tabular-nums">{snapshot.equipmentRecordCount.toLocaleString()}</dd></div>
        <div className="col-span-2 sm:col-span-1">
          <dt>Profiles by category</dt>
          <dd>{PORTFOLIO_EQUIPMENT_PRIORITY.map(item =>
            `${item.label}: ${snapshot.categoryProviderCounts[item.category]}`,
          ).join(' · ')}</dd>
        </div>
      </dl>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-sm">State
          <select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={state} onChange={event => { setState(event.target.value); setCounty('all'); setPage(1); }} data-testid="select-equipment-evidence-state">
            <option value="all">All states</option>
            {states.map(code => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
        <label className="text-sm">Directory county
          <select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={county} onChange={event => { setCounty(event.target.value); setPage(1); }} data-testid="select-equipment-evidence-county">
            <option value="all">All directory counties</option>
            {counties.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
          <span className="block text-xs">Directory placement, not a service-area claim.</span>
        </label>
        <label className="text-sm">Equipment category
          <select className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={category} onChange={event => { setCategory(event.target.value); setPage(1); }} data-testid="select-equipment-evidence-category">
            <option value="all">All relevant categories</option>
            {PORTFOLIO_EQUIPMENT_PRIORITY.map(item => <option key={item.category} value={item.category}>{item.label}</option>)}
          </select>
        </label>
        <label className="text-sm">Find provider or equipment
          <input className="block w-full min-w-0 border rounded p-2 bg-transparent text-base" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="Provider, city, model, or supplier" data-testid="input-equipment-evidence-search" />
        </label>
      </div>
      <p role="status" className="text-sm" data-testid="text-equipment-evidence-result-count">
        {filtered.length.toLocaleString()} matching provider profiles · {filtered.reduce((count, row) =>
          count + row.equipment.filter(item => category === 'all' || item.category === category).length, 0,
        ).toLocaleString()} matching evidence records
      </p>
      {!filtered.length && <p>No matching profiles have equipment evidence in this selection. That does not establish that equipment is absent.</p>}
      <ul className="divide-y divide-slate-200 dark:divide-slate-700">
        {filtered.slice((currentPage - 1) * 8, currentPage * 8).map(row => {
          const evidence = row.equipment.filter(item => category === 'all' || item.category === category);
          return <li key={row.evidenceKey} className="py-3 space-y-2 min-w-0" data-testid={`row-equipment-evidence-${row.ref.state}-${row.ref.id}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <strong>{row.name}</strong>
                <p className="text-sm">{[row.city, row.countyName ?? (row.countyFips ? `County FIPS ${row.countyFips}` : undefined), row.ref.state].filter(Boolean).join(' · ') || row.ref.state} · {row.kind === 'combined' ? 'EMS + fire' : row.kind === 'ems' ? 'EMS' : 'Fire'}</p>
                <p className="text-xs">Profile directory location; not a service-area claim.</p>
              </div>
              <a className="workspace-button inline-flex items-center gap-1" href={providerProfileHref(row.ref)} data-testid={`link-equipment-provider-${row.ref.state}-${row.ref.id}`}>
                Open provider profile <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
            {evidence.map((item, index) => {
              const dates = [
                ['Approved', item.approvedOn],
                ['Last purchased', item.lastPurchasedOn],
                ['Paid', item.paidOn],
                ['Acquired', item.acquiredOn],
                ['Warranty ends', item.warrantyEnds],
                ['Service ends', item.serviceEnds],
                ['Pads expire', item.padsExpireOn],
                ['Batteries expire', item.batteriesExpireOn],
              ].filter((entry): entry is [string, string] => Boolean(entry[1]));
              return <article key={`${item.category}-${item.source.url}-${index}`} className="rounded-lg border p-3 min-w-0 space-y-1" data-testid={`card-equipment-source-${row.ref.state}-${row.ref.id}-${index}`}>
              <div className="flex flex-wrap items-center gap-2">
                <strong>{categoryLabels.get(item.category) ?? item.category}</strong>
                <span className="text-xs rounded-full border px-2 py-1">{item.status}</span>
              </div>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                <div><dt>Manufacturer / model</dt><dd>{[item.manufacturer ?? item.brand, item.model].filter(Boolean).join(' ') || 'Not named in this source'}</dd></div>
                <div><dt>Reported quantity</dt><dd>{item.quantity === undefined ? 'Not stated in this source' : item.quantity.toLocaleString()}</dd></div>
                <div><dt>Supplier</dt><dd>{item.supplier ?? 'Not stated in this source'}</dd></div>
                <div><dt>Owner / maintainer</dt><dd>{[item.owner, item.maintainedBy].filter(Boolean).join(' / ') || 'Not stated in this source'}</dd></div>
                <div><dt>Deployment</dt><dd>{item.deployment ?? 'Not stated in this source'}</dd></div>
              </dl>
              {dates.length > 0 && <p className="text-sm"><strong>Reported dates:</strong> {dates.map(([label, date]) => `${label}: ${date}`).join(' · ')}</p>}
              <p className="text-sm">{item.details}</p>
              <a className="underline text-sm" href={item.source.url} target="_blank" rel="noreferrer">
                {item.source.label}{item.source.date ? ` · ${item.source.date}` : ''}
              </a>
              </article>;
            })}
          </li>;
        })}
      </ul>
      <div className="flex flex-wrap gap-2 items-center">
        <button type="button" className="workspace-button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} data-testid="button-equipment-evidence-previous">Previous</button>
        <span className="text-sm">Page {currentPage} of {pageCount}</span>
        <button type="button" className="workspace-button" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)} data-testid="button-equipment-evidence-next">Next</button>
      </div>
    </>}
  </section>;
}
