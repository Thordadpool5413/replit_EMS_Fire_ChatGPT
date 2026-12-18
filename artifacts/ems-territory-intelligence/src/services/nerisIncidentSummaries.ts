import { gunzipSync, strFromU8 } from 'fflate';
import type { DepartmentMetric } from '../data/providerProfileEvidence';
import { loadNerisStateCatalog } from './nerisStationCatalog';
import {
  NERIS_INCIDENT_LAYER, NERIS_INCIDENT_REFERENCE, validIncidentRow,
  type NerisIncidentIndex, type NerisIncidentRow,
} from './nerisIncidentContract';

const base = () => (import.meta.env?.BASE_URL ?? '/') + 'registry/neris-incidents/';
let edition: Promise<NerisIncidentIndex> | undefined;
const states = new Map<string, Promise<Record<string, NerisIncidentRow>>>();
const digest = /^[a-f0-9]{64}$/;
const isoDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
async function getFile(file: string) {
  const response = await fetch(base() + file, { cache: 'no-cache', signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw Error('NERIS incident summaries unavailable');
  return response;
}
async function index() {
  return edition ??= getFile('index.json').then(async (response) => {
    const data = await response.json() as NerisIncidentIndex;
    if (data?.schemaVersion !== 1 || data.sourceUrl !== NERIS_INCIDENT_LAYER ||
        data.referenceUrl !== NERIS_INCIDENT_REFERENCE || !isoDate(data.retrievedAt) ||
        !isoDate(data.sourceModifiedAt) || !data.states || typeof data.states !== 'object')
      throw Error('Invalid NERIS incident summary manifest');
    return data;
  }).catch((error) => { edition = undefined; throw error; });
}
export function incidentMetrics(row: NerisIncidentRow, retrievedAt: string): DepartmentMetric[] {
  if (!validIncidentRow(row) || !isoDate(retrievedAt)) throw Error('Invalid NERIS incident observation');
  const [count, first, last] = row;
  const from = first === null ? undefined : new Date(first).toISOString().slice(0, 10);
  const through = last === null ? undefined : new Date(last).toISOString().slice(0, 10);
  return [{
    label: 'NERIS public incident report rows', value: count,
    reportingPeriod: from && through ? from + ' – ' + through : 'Public release retrieved ' + retrievedAt.slice(0, 10),
    context: 'Department-ID matched public report rows in the rolling NERIS release, not unique incidents or complete annual call volume. ' +
      'Participation, revisions and reporting completeness vary. This is not a clinical outcome, service area or station activity measure.',
    source: { label: 'NERIS Public Incident Basics', date: retrievedAt.slice(0, 10), url: NERIS_INCIDENT_REFERENCE },
  }];
}
export async function loadNerisIncidentMetrics(state: string, confirmedKeys: string[]): Promise<DepartmentMetric[]> {
  if (!/^[A-Z]{2}$/.test(state)) throw Error('Invalid NERIS incident state');
  const ids = [...new Set(confirmedKeys.filter((key) => /^NERIS:FD\d{8}$/.test(key)).map((key) => key.slice(6)))];
  if (!ids.length) return [];
  const manifest = await index();
  const shard = manifest.states[state];
  if (!shard) return [];
  if (!new RegExp('^' + state + '-[a-f0-9]{12}\\.json\\.gz$').test(shard.file) ||
      ![shard.sha256, shard.decodedSha256, shard.directorySha256].every((part) => digest.test(part)) ||
      !Number.isSafeInteger(shard.departments) || shard.departments < 0)
    throw Error('Invalid NERIS incident shard descriptor');
  // Only the exact source-native department in the same state's verified catalog may acquire facts.
  const catalog = await loadNerisStateCatalog(state);
  if (catalog.sha256 !== shard.directorySha256) throw Error('NERIS incident and department editions differ');
  const known = new Set(catalog.departments.map((department) => department.id));
  const cacheKey = shard.file + ':' + shard.sha256;
  if (!states.has(cacheKey)) {
    states.set(cacheKey, getFile(shard.file).then(async (response) => {
      const payload = new Uint8Array(await response.arrayBuffer());
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', payload));
      const checksum = Array.from(hash, (n) => n.toString(16).padStart(2, '0')).join('');
      const compressed = payload[0] === 0x1f && payload[1] === 0x8b;
      if (checksum !== (compressed ? shard.sha256 : shard.decodedSha256)) throw Error('NERIS incident checksum mismatch');
      const data = JSON.parse(strFromU8(compressed ? gunzipSync(payload) : payload)) as Record<string, NerisIncidentRow>;
      if (!data || Array.isArray(data) || Object.keys(data).length !== shard.departments ||
          !Object.entries(data).every(([id, row]) => /^FD\d{8}$/.test(id) && validIncidentRow(row)))
        throw Error('Invalid NERIS incident summary rows');
      return data;
    }).catch((error) => { states.delete(cacheKey); throw error; }));
  }
  const rows = await states.get(cacheKey)!;
  // Multiple department identities must not be summed into a fabricated combined total.
  return ids.filter((id) => known.has(id) && Object.hasOwn(rows, id)).flatMap((id) =>
    incidentMetrics(rows[id], manifest.retrievedAt).map((metric): DepartmentMetric => {
      const [reportRows, first, last] = rows[id];
      return {
        ...metric, context: id + ' · ' + metric.context,
        source: { ...metric.source, label: metric.source.label + ' · ' + id },
        nativeOperationalSource: {
          kind: 'neris-incidents', nativeKey: 'NERIS:' + id, jurisdiction: state,
          reportRows, firstCallReported: first !== null, lastCallReported: last !== null,
          ...(first === null ? {} : {firstCallEpochMs: first}),
          ...(last === null ? {} : {lastCallEpochMs: last}),
          sourceModifiedAt: manifest.sourceModifiedAt, retrievedAt: manifest.retrievedAt,
          sourceUrl: manifest.sourceUrl, shard: shard.file, sha256: shard.sha256,
          decodedSha256: shard.decodedSha256, directorySha256: shard.directorySha256,
        },
      };
    }),
  );
}
