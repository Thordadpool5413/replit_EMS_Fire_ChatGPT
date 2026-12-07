import type { Agency } from '../types';

/**
 * Replit is authoritative for downloaded directory pages. A best-effort
 * localStorage snapshot must not grow into a second national database.
 * Skipping an oversized refresh performs NO storage write, eviction or truncation;
 * existing offline edits, notes, outbox entries and recovery records remain intact.
 * Explicit user saves retain their separate strict persistence/error behavior.
 */
export function cacheDirectoryRefresh(
  agencies: Agency[], persist: (records: Agency[]) => void,
): 'cached' | 'online-only' {
  if (agencies.length > 100) return 'online-only';
  // localStorage counts UTF-16 code units; leave ample space for recovery data.
  if (JSON.stringify(agencies).length * 2 > 500_000) return 'online-only';
  persist(agencies);
  return 'cached';
}
