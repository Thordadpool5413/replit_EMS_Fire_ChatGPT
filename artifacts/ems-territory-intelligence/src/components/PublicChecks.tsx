import { useCallback, useEffect, useState } from 'react';
import { checkLabels } from '../services/visitCheck';
import { getChecks, type PublishedCheck } from '../services/publicChecks';

export function useChecks(route?: string, name?: string) {
  const [version, bump] = useState(0);
  const refresh = useCallback(() => bump((v) => v + 1), []);
  const [history, set] = useState<{
    rows: PublishedCheck[];
    route?: string;
    name?: string;
    status: 'loading' | 'ready' | 'error';
  }>({ rows: [], status: 'loading' });
  useEffect(() => {
    const abort = new AbortController();
    void getChecks(route, abort.signal)
      .then((items) => {
        if (!abort.signal.aborted)
          set({ rows: items.filter((x) => !name || x.name === name), route, name, status: 'ready' });
      })
      .catch(() => {
        if (!abort.signal.aborted) set({ rows: [], route, name, status: 'error' });
      });
    return () => abort.abort();
  }, [version, route, name]);
  useEffect(() => {
    const read = () => {
      if (!document.hidden) refresh();
    };
    window.addEventListener('focus', read);
    window.addEventListener('pageshow', read);
    document.addEventListener('visibilitychange', read);
    return () => {
      window.removeEventListener('focus', read);
      window.removeEventListener('pageshow', read);
      document.removeEventListener('visibilitychange', read);
    };
  }, [refresh]);
  return {
    ...(history.route === route && history.name === name
      ? history
      : { rows: [], status: 'loading' as const }),
    refresh,
  };
}
export function CheckHistory({ history }: { history: ReturnType<typeof useChecks> }) {
  const { rows, status, refresh } = history;
  return (
    <details data-testid="public-checks">
      <summary>
        <span>Shared field checks</span>
        <small>
          {status === 'error'
            ? 'Unavailable'
            : status === 'loading'
              ? 'Loading'
              : rows.length + ' for review'}
        </small>
      </summary>
      <div className="research-body">
        <p>
          {status === 'error'
            ? 'Could not load shared checks. Source evidence is still available.'
            : status === 'loading'
              ? 'Loading shared checks…'
              : rows.length
                ? 'Public contributions need independent review. They do not change the factual score.'
                : 'No shared field checks yet.'}
        </p>
        <button type="button" onClick={refresh}>
          Refresh checks
        </button>
        <ul className="research-list">
          {rows.map((r) => (
            <li key={r.id}>
              <small>
                {r.recorded} · {r.status}
              </small>
              <strong>{r.topic}</strong>
              <p>{r.detail}</p>
              {Object.entries(checkLabels).map(([key, label]) =>
                !['topic', 'detail', 'status', 'nextStep', 'nextDate'].includes(key) && r.fields[key] ? (
                  <p key={key}>
                    {label} · {r.fields[key]}
                  </p>
                ) : null,
              )}
              <p className="research-limit">
                {r.nextDate} · {r.nextStep}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
