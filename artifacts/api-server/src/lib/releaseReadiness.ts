import type { RequestHandler } from 'express';

type Phase = 'connect' | 'query';
type Outcome = 'ready' | 'timeout' | 'error';
type Diagnostic = {
  outcome: Outcome;
  stage: Phase;
  elapsedMs: number;
  acquireMs: number | null;
  budgetMs: number;
  attempts: number;
  recoveredFrom?: Phase;
};
type Probe = (signal: AbortSignal, connected: () => void) => Promise<unknown>;
type Options = {
  cold?: () => boolean;
  coldTimeoutMs?: number;
  retryTransient?: boolean;
  observe?: (sample: Diagnostic) => void;
};

// totalCount includes clients still connecting or in use by another request.
// Neither is an idle client the other readiness route can borrow.
export function needsConnection(pool: { idleCount: number }) {
  return pool.idleCount === 0;
}

// Only retry transport failures on these read-only probes. Never retry
// credentials, schema/permission failures, SQL timeouts or pool exhaustion.
function disconnected(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if ('code' in error) {
    return typeof error.code === 'string' && [
      'ECONNRESET', 'EPIPE', 'ETIMEDOUT', 'EAI_AGAIN', '08003', '08006', '57P01', '57P03',
    ].includes(error.code);
  }
  return error instanceof Error && error.message === 'Connection terminated unexpectedly';
}

/** A single flight has one deadline, even when several clients join it.
 * A cold pool gets a bounded allowance to reconnect. A query never gets
 * extra time. No successful result is cached or assumed after a timeout.
 */
export function makeReadinessHandler(
  probe: Probe, timeoutMs = 3000, options: Options = {},
): RequestHandler {
  let pending: Promise<boolean> | undefined;
  let retryAt = 0;
  function check(): Promise<boolean> {
    if (pending) return pending;
    const start = performance.now();
    if (start < retryAt) return Promise.resolve(false);
    const controller = new AbortController();
    let attempts = 0;
    let firstFailure: Phase | undefined;
    let stage: Phase = 'connect';
    let acquireMs: number | null = null;
    let budgetMs = options.cold?.() ? (options.coldTimeoutMs ?? timeoutMs) : timeoutMs;
    const flight = new Promise<boolean>(resolve => {
      let done = false;
      let timer: ReturnType<typeof setTimeout>;
      const finish = (outcome: Outcome) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        const elapsedMs = performance.now() - start;
        // Do not depend on timer ordering if the event loop was busy.
        if (elapsedMs >= budgetMs) outcome = 'timeout';
        if (outcome === 'timeout') {
          retryAt = performance.now() + Math.min(timeoutMs, 250);
          controller.abort();
        }
        resolve(outcome === 'ready');
        if (outcome !== 'ready' || elapsedMs >= timeoutMs || attempts > 1) {
          // Record only timings and enumerated outcomes. Never log query errors or data.
          try { options.observe?.({ outcome, stage, elapsedMs: Math.round(elapsedMs), acquireMs, budgetMs,
            attempts, ...(outcome === 'ready' && firstFailure ? { recoveredFrom: firstFailure } : {}) }); }
          catch { /* Telemetry must never alter probe behavior. */ }
        }
      };
      timer = setTimeout(() => finish('timeout'), budgetMs);
      const connected = () => {
        if (done || stage === 'query') return;
        const elapsed = performance.now() - start;
        if (elapsed >= budgetMs) { finish('timeout'); return; }
        stage = 'query';
        acquireMs = Math.round(elapsed);
        budgetMs = Math.min(budgetMs, Math.ceil(elapsed) + timeoutMs);
        clearTimeout(timer);
        timer = setTimeout(() => finish('timeout'), Math.ceil(budgetMs - elapsed));
      };
      const run = async () => {
        for (;;) {
          if (done) return;
          if (performance.now() - start >= budgetMs) { finish('timeout'); return; }
          attempts++;
          try {
            await probe(controller.signal, connected);
            finish('ready');
            return;
          } catch (error) {
            if (done) return;
            if (!options.retryTransient || attempts !== 1 || !disconnected(error)) {
              finish('error');
              return;
            }
            // One replacement lease inside the original deadline. Even
            // a failed query cannot reset the clock or extend its SQL cap.
            firstFailure = stage;
            stage = 'connect';
            acquireMs = null;
          }
        }
      };
      // Establish pending before a probe can acquire or reject.
      void Promise.resolve().then(run).catch(() => finish('error'));
    });
    pending = flight.finally(() => { pending = undefined; });
    return pending;
  }
  return async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const ready = await check();
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'unavailable' });
  };
}

/** Discard a timed-out query's client. If a queued acquisition arrives
 * after the HTTP deadline, release it immediately without issuing SQL.
 */
export function leasedProbe<T extends { release: (destroy?: boolean) => void }>(
  acquire: () => Promise<T>, execute: (client: T) => Promise<unknown>,
): Probe {
  let acquiring = false;
  return async (signal, connected) => {
    // Limit orphaned waiters to one per route even when the pool is saturated.
    if (acquiring) throw new Error('Probe connection pending');
    acquiring = true;
    let client: T;
    try { client = await acquire(); } finally { acquiring = false; }
    connected();
    if (signal.aborted) { client.release(); return; }
    const discard = () => client.release(true);
    signal.addEventListener('abort', discard, { once: true });
    let broken = false;
    try {
      await execute(client);
    } catch (error) {
      broken = disconnected(error);
      throw error;
    } finally {
      signal.removeEventListener('abort', discard);
      if (!signal.aborted) client.release(broken);
    }
  };
}
