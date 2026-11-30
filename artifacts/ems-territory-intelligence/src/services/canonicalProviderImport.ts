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

const counts = (): RegistryImportCounts => ({ total: 0, eligible: 0, excluded: 0, duplicate: 0, ambiguous: 0, unassigned: 0 });
// Census state identities; county membership is checked against the shipped county manifest.
const stateFips = Object.fromEntries(
  'AL:01 AK:02 AZ:04 AR:05 CA:06 CO:08 CT:09 DE:10 DC:11 FL:12 GA:13 HI:15 ID:16 IL:17 IN:18 IA:19 KS:20 KY:21 LA:22 ME:23 MD:24 MA:25 MI:26 MN:27 MS:28 MO:29 MT:30 NE:31 NV:32 NH:33 NJ:34 NM:35 NY:36 NC:37 ND:38 OH:39 OK:40 OR:41 PA:42 RI:44 SC:45 SD:46 TN:47 TX:48 UT:49 VT:50 VA:51 WA:53 WV:54 WI:55 WY:56'.split(' ').map(row => row.split(':')),
);

export function canonicalImportPreview(
  state: string, observations: ProviderImportObservation[], agencies: Agency[], countyNames: Record<string, string>,
): RegistryImportStatePreview {
  if (!stateFips[state] || observations.some(x => x.row.ref.state !== state)) throw Error('Source state mismatch. Refresh the import review.');
  const counties: CountyIdentityMap = Object.fromEntries(Object.entries(countyNames)
    .filter(([fips]) => /^\d{5}$/.test(fips) && fips.startsWith(stateFips[state]))
    .map(([fips, name]) => [fips, { state, name }]));
  const plans = prepareProviderImport(observations, agencies, counties);
  const bySource = Object.fromEntries(registryImportSources.map(source => [source, counts()])) as Record<RegistryImportSource, RegistryImportCounts>;
  const result: RegistryImportStatePreview = { stateCode: state, bySource, totals: counts(), candidates: [], countyTotals: {}, locationSnapshotUnavailable: false };
  plans.forEach((plan, i) => {
    const { row, profile } = observations[i];
    const source: RegistryImportSource = row.ref.source === 'regional-ems' ? 'Regional EMS' : row.ref.source === 'neris' ? 'NERIS'
      : row.ref.source === 'state-ems' ? 'State EMS' : row.ref.id.startsWith('nppes:') ? 'NPPES' : 'USFA';
    const disposition = plan.disposition === 'propose' ? 'eligible' : plan.disposition === 'duplicate' ? 'duplicate'
      : /county|address|ZIP/i.test(plan.reason) ? 'unassigned' : /existing|Multiple|Repeated|occupied/i.test(plan.reason) ? 'ambiguous' : 'excluded';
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
  stateCode: string; manifest: SourceDirectoryManifest; agencies: Agency[]; refreshCatalog?: boolean;
}) {
  const rows = await loadProviderCatalog(input.stateCode, input.refreshCatalog);
  const observations: ProviderImportObservation[] = new Array(rows.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, rows.length) }, async () => {
    while (next < rows.length) {
      const i = next++, row = rows[i];
      // A failed source must fail this review, not silently turn eligible records into exclusions.
      const profile = await loadPublicProviderProfile(row.ref);
      observations[i] = { row, profile: profile ?? undefined };
    }
  }));
  return canonicalImportPreview(input.stateCode, observations, input.agencies, input.manifest.countyNames);
}

export async function loadCanonicalNationalPreview(input: {
  manifest: SourceDirectoryManifest; agencies: Agency[]; onProgress?: (p: RegistryImportProgress) => void;
}) {
  const states = Object.keys(input.manifest.stateNames).sort(), previews: RegistryImportStatePreview[] = [];
  for (const stateCode of states) {
    const preview = await loadCanonicalStatePreview({ ...input, stateCode });
    // Keep nationwide summaries bounded; reload the selected state's candidates on demand.
    previews.push({ ...preview, candidates: [] });
    input.onProgress?.({ completedStates: previews.length, totalStates: states.length, stateCode });
  }
  return aggregateRegistryNationalPreview(previews, input.manifest);
}
