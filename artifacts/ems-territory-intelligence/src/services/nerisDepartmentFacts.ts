import { gunzipSync, strFromU8 } from 'fflate';
import type { DepartmentMetric, ProviderEvidence } from '../data/providerProfileEvidence';
import { loadNerisStateCatalog } from './nerisStationCatalog';
import {
  NERIS_DEPARTMENT_LAYER, NERIS_DEPARTMENT_REFERENCE, departmentCountFields, departmentTextFields,
  departmentFactsFields, parseDepartmentFacts, type DepartmentFactsIndex, type DepartmentFactsRow,
  type DepartmentCountField, type DepartmentTextField,
} from './nerisDepartmentFactsContract';

const base = () => (import.meta.env?.BASE_URL ?? '/') + 'registry/neris-department-facts/';
let manifestPromise: Promise<DepartmentFactsIndex> | undefined;
const shards = new Map<string, Promise<Record<string, DepartmentFactsRow>>>();
const date = (v: unknown): v is string => typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v));
async function get(file: string) {
  const response = await fetch(base() + file, { cache: 'no-cache', signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw Error('NERIS department facts unavailable');
  return response;
}
function manifest() {
  return manifestPromise ??= get('index.json').then(async (response) => {
    const data = await response.json() as DepartmentFactsIndex;
    if (data?.schemaVersion !== 1 || data.sourceUrl !== NERIS_DEPARTMENT_LAYER ||
        data.referenceUrl !== NERIS_DEPARTMENT_REFERENCE || !date(data.retrievedAt) ||
        !date(data.sourceModifiedAt) || !data.states || typeof data.states !== 'object')
      throw Error('Invalid NERIS department facts manifest');
    return data;
  }).catch((error) => { manifestPromise = undefined; throw error; });
}
function departmentFactsSource(id: string, row: DepartmentFactsRow, retrievedAt: string) {
  const sourceDate = row.exportDate === null ? retrievedAt.slice(0, 10) : new Date(row.exportDate).toISOString().slice(0, 10);
  const source = {
    label: 'NERIS department directory · ' + id, date: sourceDate,
    url: NERIS_DEPARTMENT_LAYER + '/query?' + new URLSearchParams({
      where: "neris_id = '" + id + "'", outFields: departmentFactsFields.join(','), returnGeometry: 'false', f: 'json',
    }),
  };
  return {sourceDate, source};
}
export type NerisNativeDepartmentObservation = {
  nativeKey: string; jurisdiction: string; counts: DepartmentFactsRow['counts'];
  capabilities: DepartmentFactsRow['capabilities']; website?: string;
  exportDateReported: boolean; exportDate?: number; sourceModifiedAt: string;
  retrievedAt: string; sourceLayer: string; referenceUrl: string;
  shard: string; sha256: string; decodedSha256: string; directorySha256: string;
  source: ReturnType<typeof departmentFactsSource>['source'];
};
type LoadedDepartmentFacts = ReturnType<typeof departmentFactsForDisplay> & {native?: NerisNativeDepartmentObservation[]};
export function departmentFactsForDisplay(id: string, row: DepartmentFactsRow, retrievedAt: string) {
  if (!/^FD\d{8}$/.test(id) || !date(retrievedAt)) throw Error('Invalid department facts display identity');
  // Revalidate persisted facts with the same source contract used by acquisition.
  if (!row || !row.counts || !row.capabilities ||
      Object.keys(row.counts).some((key) => !Object.hasOwn(departmentCountFields, key)) ||
      Object.keys(row.capabilities).some((key) => !Object.hasOwn(departmentTextFields, key)))
    throw Error('Invalid department facts row');
  const checked = parseDepartmentFacts({
    neris_id: id, state: 'ZZ', ...row.counts, ...row.capabilities, website: row.website, export_date: row.exportDate,
  }, 'ZZ').row;
  if (row.website && checked.website !== row.website) throw Error('Invalid persisted department website');
  const {sourceDate, source} = departmentFactsSource(id, row, retrievedAt);
  const metrics: DepartmentMetric[] = Object.entries(checked.counts).map(([field, value]) => ({
    label: departmentCountFields[field as DepartmentCountField], value,
    reportingPeriod: (row.exportDate === null ? 'Snapshot retrieved ' : 'Source exported ') + sourceDate,
    context: id + ' · reported department field ' + field + '.' +
      (field === 'unit_count' ? ' All registered unit types; not an AED or monitor inventory.' : '') +
      ' Retrieved ' + retrievedAt.slice(0, 10) + '.',
    source,
  }));
  const capabilities: NonNullable<ProviderEvidence['serviceCapabilities']> =
    Object.entries(checked.capabilities).map(([field, value]) => ({
      label: departmentTextFields[field as DepartmentTextField], value, source,
    }));
  if (checked.website) capabilities.push({
    label: 'NERIS reported department website', value: checked.website, url: checked.website, source,
  });
  return { metrics, capabilities };
}

export async function loadNerisDepartmentFacts(state: string, confirmedKeys: string[]): Promise<LoadedDepartmentFacts> {
  if (!/^[A-Z]{2}$/.test(state)) throw Error('Invalid department facts state');
  const ids = [...new Set(confirmedKeys.filter((key) => /^NERIS:FD\d{8}$/.test(key)).map((key) => key.slice(6)))];
  if (!ids.length) return { metrics: [], capabilities: [] };
  const index = await manifest(), descriptor = index.states[state];
  if (!descriptor) return { metrics: [], capabilities: [] };
  if (!new RegExp('^' + state + '-[a-f0-9]{12}\\.json\\.gz$').test(descriptor.file) ||
      ![descriptor.sha256, descriptor.decodedSha256, descriptor.directorySha256].every((v) => /^[a-f0-9]{64}$/.test(v)) ||
      !Number.isSafeInteger(descriptor.sourceRows) || descriptor.sourceRows < 0)
    throw Error('Invalid department facts shard descriptor');
  const catalog = await loadNerisStateCatalog(state);
  if (catalog.sha256 !== descriptor.directorySha256) throw Error('Department facts and identity editions differ');
  const known = new Set(catalog.departments.map((d) => d.id));
  const key = descriptor.file + ':' + descriptor.sha256;
  if (!shards.has(key)) shards.set(key, get(descriptor.file).then(async (response) => {
    const bytes = new Uint8Array(await response.arrayBuffer());
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hash = Array.from(digest, (n) => n.toString(16).padStart(2, '0')).join('');
    const packed = bytes[0] === 0x1f && bytes[1] === 0x8b;
    if (hash !== (packed ? descriptor.sha256 : descriptor.decodedSha256)) throw Error('Department facts checksum mismatch');
    const rows = JSON.parse(strFromU8(packed ? gunzipSync(bytes) : bytes)) as Record<string, DepartmentFactsRow>;
    if (!rows || Array.isArray(rows) || Object.keys(rows).length !== descriptor.sourceRows)
      throw Error('Department facts row count mismatch');
    return rows;
  }).catch((error) => { shards.delete(key); throw error; }));
  const rows = await shards.get(key)!;
  const linked = ids.filter((id) => known.has(id) && Object.hasOwn(rows, id));
  const facts = linked.map((id) => departmentFactsForDisplay(id, rows[id], index.retrievedAt));
  const native: NerisNativeDepartmentObservation[] = linked.map(id => {
    const row = rows[id], {source} = departmentFactsSource(id, row, index.retrievedAt);
    return {
      nativeKey: 'NERIS:' + id, jurisdiction: state, counts: {...row.counts},
      capabilities: {...row.capabilities}, ...(row.website ? {website: row.website} : {}),
      exportDateReported: row.exportDate !== null, ...(row.exportDate === null ? {} : {exportDate: row.exportDate}),
      sourceModifiedAt: index.sourceModifiedAt, retrievedAt: index.retrievedAt,
      sourceLayer: index.sourceUrl, referenceUrl: index.referenceUrl,
      shard: descriptor.file, sha256: descriptor.sha256, decodedSha256: descriptor.decodedSha256,
      directorySha256: descriptor.directorySha256, source,
    };
  });
  return {
    metrics: facts.flatMap((fact) => fact.metrics),
    capabilities: facts.flatMap((fact) => fact.capabilities),
    ...(native.length ? {native} : {}),
  };
}
