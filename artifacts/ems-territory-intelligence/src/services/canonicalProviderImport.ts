import type { Agency } from '../types';
import { loadProviderCatalog } from './providerCatalog';
import { loadPublicProviderProfile } from './publicProviderProfile';
import { prepareProviderImport, type CountyIdentityMap, type ProviderImportObservation } from './providerImportDryRun';
import {
  aggregateRegistryNationalPreview, registryImportSources,
  type RegistryImportCounts, type RegistryImportSource, type RegistryImportStatePreview,
  type RegistryImportProgress, type RegistryImportCandidate,
} from './nationalRegistryImport';
import type { SourceDirectoryManifest } from './nationalSourceDirectory';
import type { SavedRegistryIdentityClaim } from './registryAccountLink';

declare const __APP_SOURCE_COMMIT__: string;

export function sourceRevisionMatches(value: unknown, expected: string): boolean {
  if (!value || typeof value !== 'object') return false;
  const marker = value as { schemaVersion?: unknown; sourceCommitSha?: unknown };
  return marker.schemaVersion === 1 &&
    typeof marker.sourceCommitSha === 'string' &&
    /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(expected) &&
    marker.sourceCommitSha === expected.toLowerCase();
}

export async function verifyRuntimeSourceRevision(
  fetcher: typeof fetch = fetch,
  expectedCommit?: string,
): Promise<void> {
  const expected = expectedCommit ??
    (typeof __APP_SOURCE_COMMIT__ === 'string' ? __APP_SOURCE_COMMIT__ : '');
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(expected)) {
    throw new Error('The running application revision cannot be verified. Reload the app before reviewing registry sources.');
  }
  const base = import.meta.env?.BASE_URL ?? '/';
  let response: Response;
  try {
    response = await fetcher(`${base}source-revision.json`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || /signal timed out/i.test(error.message));
    throw new Error(`The current release marker could not be checked${timedOut ? ' because the request timed out' : ' because the network request failed'}. Retry after the app connection recovers.`);
  }
  if (!response.ok) {
    throw new Error(`The current release marker could not be checked (HTTP ${response.status}). Reload the app before reviewing registry sources.`);
  }
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    throw new Error('The release marker returned a non-JSON response. This app shell may be stale or pointed at the wrong preview; reload before reviewing registry sources.');
  }
  let marker: unknown;
  try {
    marker = await response.json();
  } catch {
    throw new Error('The release marker is invalid JSON. Reload the app before reviewing registry sources.');
  }
  if (!sourceRevisionMatches(marker, expected)) {
    throw new Error('This app shell and its release marker do not match. Reload the latest app before reviewing registry sources.');
  }
}

export function isTransientProviderReadError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (!(error instanceof Error)) return false;
  const status = (error as Error & { status?: unknown }).status;
  if (typeof status === 'number' && [408, 425, 429].includes(status)) return true;
  if (typeof status === 'number' && status >= 500 && status <= 599) return true;
  return error.name === 'TimeoutError' || error.name === 'AbortError' ||
    /signal timed out|network request failed|failed to fetch/i.test(error.message);
}

function sourceFailureLabel(error: unknown): string {
  if (error instanceof Error && (error.name === 'TimeoutError' || /signal timed out/i.test(error.message))) return 'request timed out';
  const status = error instanceof Error ? (error as Error & { status?: unknown }).status : undefined;
  if (typeof status === 'number') return `HTTP ${status}`;
  if (error instanceof TypeError) return 'network request failed';
  return error instanceof Error ? error.message.slice(0, 180) : 'unexpected source read failure';
}

export async function withBoundedProviderRetry<T>(
  load: () => Promise<T>,
  context: string,
  onRetry?: () => void,
  pause: (milliseconds: number) => Promise<void> = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
): Promise<T> {
  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await load();
    } catch (error) {
      if (!isTransientProviderReadError(error) || attempt === maxAttempts) {
        throw new Error(`${context} failed after ${attempt} ${attempt === 1 ? 'attempt' : 'attempts'}: ${sourceFailureLabel(error)}. No partial review was accepted; retry the scan after the source or connection recovers.`);
      }
      onRetry?.();
      await pause(200 * attempt);
    }
  }
  throw new Error(`${context} could not be loaded after retries.`);
}

const counts = (): RegistryImportCounts => ({ total: 0, eligible: 0, excluded: 0, duplicate: 0, ambiguous: 0, unassigned: 0 });
// Census state identities; county membership is checked against the shipped county manifest.
const stateFips = Object.fromEntries(
  'AL:01 AK:02 AZ:04 AR:05 CA:06 CO:08 CT:09 DE:10 DC:11 FL:12 GA:13 HI:15 ID:16 IL:17 IN:18 IA:19 KS:20 KY:21 LA:22 ME:23 MD:24 MA:25 MI:26 MN:27 MS:28 MO:29 MT:30 NE:31 NV:32 NH:33 NJ:34 NM:35 NY:36 NC:37 ND:38 OH:39 OK:40 OR:41 PA:42 RI:44 SC:45 SD:46 TN:47 TX:48 UT:49 VT:50 VA:51 WA:53 WV:54 WI:55 WY:56'.split(' ').map(row => row.split(':')),
);

export function canonicalImportPreview(
  state: string, observations: ProviderImportObservation[], agencies: Agency[], countyNames: Record<string, string>,
  identityClaims: SavedRegistryIdentityClaim[] = [],
): RegistryImportStatePreview {
  if (!stateFips[state] || observations.some(x => x.row.ref.state !== state)) throw Error('Source state mismatch. Refresh the import review.');
  const counties: CountyIdentityMap = Object.fromEntries(Object.entries(countyNames)
    .filter(([fips]) => /^\d{5}$/.test(fips) && fips.startsWith(stateFips[state]))
    .map(([fips, name]) => [fips, { state, name }]));
  const plans = prepareProviderImport(observations, agencies, counties, identityClaims);
  const bySource = Object.fromEntries(registryImportSources.map(source => [source, counts()])) as Record<RegistryImportSource, RegistryImportCounts>;
  const result: RegistryImportStatePreview = { stateCode: state, bySource, totals: counts(), candidates: [], countyTotals: {}, locationSnapshotUnavailable: false };
  plans.forEach((plan, i) => {
    const { row, profile } = observations[i];
    const source: RegistryImportSource = row.ref.source === 'regional-ems' ? 'Regional EMS' : row.ref.source === 'neris' ? 'NERIS'
      : row.ref.source === 'state-ems' ? 'State EMS' : row.ref.id.startsWith('nppes:') ? 'NPPES' : 'USFA';
    const disposition = plan.disposition === 'propose' ? 'eligible' : plan.disposition === 'duplicate' ? 'duplicate'
      : /county|address|ZIP/i.test(plan.reason) ? 'unassigned' : /existing|Multiple|Repeated|occupied|conflict/i.test(plan.reason) ? 'ambiguous' : 'excluded';
    const candidate: RegistryImportCandidate = {
      id: [row.ref.state, row.ref.source, row.ref.id].join('/'), source, name: row.name,
      stateCode: state, city: row.city, postalCode: row.zip, address: row.address ?? '',
      sourceUrl: profile?.source.url ?? '', sourceDate: profile?.identity?.sourceDate ?? undefined,
      countyFips: plan.countyFips ?? undefined, countyName: plan.countyFips ? countyNames[plan.countyFips] : undefined,
      countyAssignmentBasis: plan.identity?.countyAssignmentBasis, identifier: profile?.identity?.identifier,
      identity: plan.identity, disposition, reason: plan.reason,
    };
    result.candidates.push(candidate);
    for (const counter of [result.totals, bySource[source]]) { counter.total++; counter[disposition]++; }
    if (disposition === 'eligible' && plan.countyFips) {
      const county = result.countyTotals[plan.countyFips] ?? { countyName: countyNames[plan.countyFips], total: 0, USFA: 0, NPPES: 0, NERIS: 0, 'State EMS': 0, 'Regional EMS': 0 };
      county.total++; county[source] = (county[source] ?? 0) + 1; result.countyTotals[plan.countyFips] = county;
    }
  });
  return result;
}

/** Uses the very same canonical catalog and native profile loaders as county discovery. No writes. */
export async function loadCanonicalStatePreview(input: {
  stateCode: string; manifest: SourceDirectoryManifest; agencies: Agency[];
  identityClaims?: SavedRegistryIdentityClaim[]; refreshCatalog?: boolean; onRetry?: (source: string) => void;
}) {
  await verifyRuntimeSourceRevision();
  const rows = await withBoundedProviderRetry(
    () => loadProviderCatalog(input.stateCode, input.refreshCatalog),
    `${input.stateCode} provider directory`,
    () => input.onRetry?.(`${input.stateCode} provider directory`),
  );
  const observations: ProviderImportObservation[] = new Array(rows.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, rows.length) }, async () => {
    while (next < rows.length) {
      const i = next++, row = rows[i];
      // A failed source must fail this review, not silently turn eligible records into exclusions.
      const sourceLabel = row.ref.source === 'neris' ? 'NERIS' : row.ref.source === 'state-ems' ? 'State EMS'
        : row.ref.source === 'regional-ems' ? 'Regional EMS' : row.ref.id.startsWith('nppes:') ? 'NPPES' : 'USFA';
      const profile = await withBoundedProviderRetry(
        () => loadPublicProviderProfile(row.ref),
        `${input.stateCode} ${sourceLabel} provider evidence`,
        () => input.onRetry?.(`${sourceLabel} evidence`),
      );
      observations[i] = { row, profile: profile ?? undefined };
    }
  }));
  return canonicalImportPreview(input.stateCode, observations, input.agencies, input.manifest.countyNames, input.identityClaims);
}

export async function loadCanonicalNationalPreview(input: {
  manifest: SourceDirectoryManifest; agencies: Agency[]; identityClaims?: SavedRegistryIdentityClaim[];
  onProgress?: (p: RegistryImportProgress) => void;
}) {
  const states = Object.keys(input.manifest.stateNames).sort(), previews: RegistryImportStatePreview[] = [];
  for (const stateCode of states) {
    input.onProgress?.({ completedStates: previews.length, totalStates: states.length, stateCode, status: 'loading' });
    const preview = await loadCanonicalStatePreview({
      ...input,
      stateCode,
      refreshCatalog: true,
      onRetry: (retrySource) => input.onProgress?.({
        completedStates: previews.length,
        totalStates: states.length,
        stateCode,
        status: 'retrying',
        retrySource,
      }),
    });
    // Keep nationwide summaries bounded; reload the selected state's candidates on demand.
    previews.push({ ...preview, candidates: [] });
    input.onProgress?.({ completedStates: previews.length, totalStates: states.length, stateCode, status: 'complete' });
  }
  return aggregateRegistryNationalPreview(previews, input.manifest);
}
