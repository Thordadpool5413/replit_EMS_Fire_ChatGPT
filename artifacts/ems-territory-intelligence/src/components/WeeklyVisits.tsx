import { useMemo, useState } from 'react';
import { actionHref, actionsCsv, weeklyActions } from '../services/weeklyVisits';
import { utcDay } from '../services/publicChecks';
import { useChecks } from './PublicChecks';
import './WeeklyVisits.css';

function Planner() {
  const { rows, status, refresh } = useChecks();
  const [term, search] = useState(''),
    [state, filterState] = useState(''),
    [topic, filterTopic] = useState(''),
    [group, filterGroup] = useState('');
  const [limit, show] = useState(8);
  const today = utcDay();
  const actions = useMemo(() => weeklyActions(rows, today), [rows, today]);
  const filtered = actions.filter(
    (r) =>
      (!state || r.route.startsWith(state + '/')) &&
      (!topic || r.topic === topic) &&
      (!group || r.group === group) &&
      term
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((w) => r.search.includes(w)),
  );
  const providers = new Set(filtered.map((r) => r.route)).size;
  function download() {
    const url = URL.createObjectURL(
      new Blob(['\uFEFF', actionsCsv(filtered)], { type: 'text/csv;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ATLAS-week-' + today + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }
  const options = (values: string[]) => [...new Set(values)].sort().map((v) => <option key={v}>{v}</option>);
  return (
    <div className="week-body">
      <p>
        Start with disputes and due dates. Research questions stay open until the evidence is reviewed. Dates
        use UTC.
      </p>
      <div className="week-filters" onChange={() => show(8)}>
        <label>
          Find a provider or product
          <input
            type="search"
            value={term}
            placeholder="Agency, model, code or question"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label>
          State
          <select value={state} onChange={(e) => filterState(e.target.value)}>
            <option value="">All states</option>
            {options(actions.map((r) => r.route.slice(0, 2)))}
          </select>
        </label>
        <label>
          Topic
          <select value={topic} onChange={(e) => filterTopic(e.target.value)}>
            <option value="">All topics</option>
            {options(actions.map((r) => r.topic))}
          </select>
        </label>
        <label>
          Timing
          <select value={group} onChange={(e) => filterGroup(e.target.value)}>
            <option value="">All items</option>
            {options(actions.map((r) => r.group))}
          </select>
        </label>
      </div>
      <div className="week-total">
        <strong aria-live="polite">
          {filtered.length.toLocaleString('en-US')} {filtered.length === 1 ? 'item' : 'items'} ·{' '}
          {providers.toLocaleString('en-US')} {providers === 1 ? 'provider' : 'providers'}
        </strong>
        <button type="button" onClick={download} disabled={!filtered.length}>
          Export filtered CSV
        </button>
      </div>
      <div className="week-total">
        <span role="status">
          {status === 'ready'
            ? rows.length + (rows.length === 1 ? ' shared check' : ' shared checks') + ' before filters'
            : status === 'loading'
              ? 'Checking for public follow-ups…'
              : 'Shared checks unavailable. Showing research only.'}
        </span>
        <button type="button" onClick={refresh}>
          Refresh
        </button>
      </div>
      {filtered.length === 0 && <p>Try clearing a filter or searching by state and agency code.</p>}
      <ol>
        {filtered.slice(0, limit).map((r) => (
          <li key={r.route + '/' + r.task}>
            <div>
              <strong>{r.name}</strong> · {r.route.slice(0, 2)}
            </div>
            <small>
              {r.label} · {r.reason} {r.date}
            </small>
            <p>{r.question}</p>
            {r.products && <p>Product leads to verify · {r.products}</p>}
            <a href={actionHref(r)} target="_blank" rel="noopener noreferrer">
              Open visit plan ↗︎
            </a>
          </li>
        ))}
      </ol>
      {limit < filtered.length && (
        <button type="button" onClick={() => show((n) => n + 12)}>
          Show more
        </button>
      )}
    </div>
  );
}
export function WeeklyVisits() {
  const [opened, setOpened] = useState(false);
  return (
    <details
      className="week-visits"
      data-testid="weekly-visits"
      onToggle={(e) => setOpened(e.currentTarget.open)}
    >
      <summary>
        <span>Weekly visit planner</span>
        <small>Search all follow-ups</small>
      </summary>
      {opened && <Planner />}
    </details>
  );
}
