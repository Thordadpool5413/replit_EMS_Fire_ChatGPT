import type { ProviderEvidence } from '../data/providerProfileEvidence';

/** Stable observation identity: object key order is irrelevant; periods, values and sources are not. */
export function observationKey(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(observationKey).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.entries(value).filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => JSON.stringify(k) + ':' + observationKey(v)).join(',') + '}';
  return JSON.stringify(value) ?? 'null';
}

export function uniqueObservations<T>(rows: readonly T[]): T[] {
  return [...new Map(rows.map(row => [observationKey(row), row])).values()];
}

/**
 * Input keys must already be resolved by the caller's authoritative crosswalk.
 * Different organizations are never reconciled by name, county or recency.
 * Distinct contradictory observations remain available; no totals are calculated here.
 */
export function reconcileProviderEvidence(rows: readonly ProviderEvidence[]): ProviderEvidence | undefined {
  if (!rows.length || new Set(rows.map(row => row.registryKey)).size !== 1) return undefined;
  if (rows.length === 1) return rows[0];
  const result: ProviderEvidence = { registryKey: rows[0].registryKey, registryName: rows[0].registryName };
  if (rows.some(row => row.combinedServices)) result.combinedServices = true;
  const collections = ['equipment', 'funding', 'procurement', 'operations', 'quality', 'billing', 'billingDenials',
     'payerMix', 'accountContext', 'contacts', 'medicalOversight', 'offices', 'serviceAreas', 'publicAwardRecipients', 'identitySources', 'serviceCapabilities'] as const;
  for (const field of collections) {
    const values = rows.flatMap(row => (row[field] ?? []) as unknown[]);
    if (values.length) Object.assign(result, { [field]: uniqueObservations(values) });
  }
  const directories = uniqueObservations(rows.flatMap(row => row.stationDirectories ??
    (row.stationDirectory ? [row.stationDirectory] : [])));
  if (directories.length) {
    result.stationDirectory = directories[0]; // Legacy readers remain compatible.
    result.stationDirectories = directories;
  }
  result.reportedNames = uniqueObservations(rows.flatMap(row => row.reportedNames ?? [row.registryName]));
  return result;
}
