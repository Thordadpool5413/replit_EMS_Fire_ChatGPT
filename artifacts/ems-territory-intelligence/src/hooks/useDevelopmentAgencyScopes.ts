import { useEffect, useMemo, useRef, useState } from 'react';
import { requestDevelopmentDirectory } from '../services/directoryOrganization';
import type { Agency } from '../types';

export function useDevelopmentAgencyScopes(loaded: Agency[]) {
  const [scopeStatus, setStatus] = useState<'loading' | 'ready' | 'error'>(import.meta.env?.DEV ? 'loading' : 'ready');
  const transientFailures = useRef(0);
  useEffect(() => {
    if (!import.meta.env?.DEV || scopeStatus !== 'loading') return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const result = await requestDevelopmentDirectory(controller.signal);
        if (controller.signal.aborted) return;
        transientFailures.current = 0;
        if (result === 'ready') setStatus('ready');
        else timer = setTimeout(poll, 3000);
      } catch {
        if (controller.signal.aborted) return;
        transientFailures.current += 1;
        if (transientFailures.current <= 12) {
          const delay = Math.min(1_000 * 2 ** Math.min(transientFailures.current - 1, 3), 8_000);
          timer = setTimeout(poll, delay);
        } else {
          setStatus('error');
        }
      }
    };
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [scopeStatus]);

  // Refresh memoized filters and counts without changing any saved object or
  // touching the sync queue. Production already has the index on first render.
  const agencies = useMemo(() => import.meta.env?.DEV && scopeStatus === 'ready' ? [...loaded] : loaded,
    [loaded, scopeStatus]);
  return { agencies, scopeStatus, retryScopes: () => { transientFailures.current = 0; setStatus('loading'); } };
}
