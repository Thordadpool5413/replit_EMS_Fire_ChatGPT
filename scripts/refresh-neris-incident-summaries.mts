import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  incidentQuery, parseIncidentPage, INCIDENT_PAGE_SIZE, NERIS_INCIDENT_LAYER,
  NERIS_INCIDENT_REFERENCE, type NerisIncidentIndex, type NerisIncidentRow,
} from '../artifacts/ems-territory-intelligence/src/services/nerisIncidentContract';

const root = fileURLToPath(new URL('../artifacts/ems-territory-intelligence/public/registry', import.meta.url));
const output = resolve(root, 'neris-incidents');
const commit = process.argv.includes('--write');
if (process.argv.slice(2).some((arg) => arg !== '--write')) throw Error('Use --write or no arguments for dry run');
const directory = JSON.parse(await readFile(resolve(root, 'neris-stations/index.json'), 'utf8')) as {
  chunks: { state: string; file: string; sha256: string }[];
};
const names = JSON.parse(await readFile(resolve(root, 'national/index.json'), 'utf8')).stateNames as Record<string, string>;
const sha = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
async function request(url: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(90_000), headers: { Accept: 'application/json' } });
      if (!response.ok) throw Error('Public NERIS source HTTP ' + response.status);
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 2_000_000) throw Error('Public NERIS aggregate page exceeded size limit');
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (data.error) throw Error('Public NERIS query failed: ' + JSON.stringify(data.error));
      return data;
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((done) => setTimeout(done, 1000 * (attempt + 1)));
    }
  }
  throw Error('Unreachable request state');
}
const metadata = await request(NERIS_INCIDENT_LAYER + '?f=json');
const modified = metadata.editingInfo?.dataLastEditDate;
if (!Number.isSafeInteger(modified) || !metadata.advancedQueryCapabilities?.supportsPaginationOnAggregatedQueries)
  throw Error('NERIS source does not expose a version and aggregate pagination');
const index: NerisIncidentIndex = {
  schemaVersion: 1, sourceUrl: NERIS_INCIDENT_LAYER, referenceUrl: NERIS_INCIDENT_REFERENCE,
  retrievedAt: new Date().toISOString(), sourceModifiedAt: new Date(modified).toISOString(), states: {},
};
const payloads = new Map<string, Uint8Array>();
for (let i = 0; i < directory.chunks.length; i += 3) {
  await Promise.all(directory.chunks.slice(i, i + 3).map(async (chunk) => {
    const stateName = names[chunk.state];
    if (!stateName) throw Error('Missing official jurisdiction label: ' + chunk.state);
    const bytes = await readFile(resolve(root, 'neris-stations', chunk.file));
    if (sha(bytes) !== chunk.sha256) throw Error('NERIS department catalog checksum mismatch');
    const departments = JSON.parse(bytes.toString()) as { id: string; state: string }[];
    const known = new Set(departments.filter((d) => d.state === chunk.state).map((d) => d.id));
    const rows: Record<string, NerisIncidentRow> = {};
    let completed = false;
    for (let page = 0; page < 100; page++) {
      const data = await request(NERIS_INCIDENT_LAYER + '/query?' + incidentQuery(stateName, page * INCIDENT_PAGE_SIZE));
      const result = parseIncidentPage(data, stateName);
      for (const row of result.rows) {
        if (Object.hasOwn(rows, row.neris_id_dept)) throw Error('Duplicate NERIS aggregate across pages');
        rows[row.neris_id_dept] = [row.report_rows, row.first_call, row.last_call];
      }
      // An exactly full page without a flag is followed by an empty-page check.
      if (!result.more && result.rows.length < INCIDENT_PAGE_SIZE) { completed = true; break; }
    }
    if (!completed) throw Error('NERIS pagination exceeded its strict page limit');
    const totalQuery = new URLSearchParams({
      f: 'json', where: "department_state = '" + stateName + "'", returnCountOnly: 'true', returnGeometry: 'false',
    });
    const total = await request(NERIS_INCIDENT_LAYER + '/query?' + totalQuery);
    const reportRows = Object.values(rows).reduce((sum, row) => sum + row[0], 0);
    if (!Number.isSafeInteger(total.count) || total.count !== reportRows)
      throw Error('NERIS aggregate totals do not reconcile for ' + chunk.state);
    const json = JSON.stringify(Object.fromEntries(Object.entries(rows).sort(([a], [b]) => a.localeCompare(b)))) + '\n';
    const compressed = gzipSync(json);
    const digest = sha(compressed);
    const file = chunk.state + '-' + digest.slice(0, 12) + '.json.gz';
    payloads.set(file, compressed);
    index.states[chunk.state] = {
      file, sha256: digest, decodedSha256: sha(json), directorySha256: chunk.sha256,
      departments: Object.keys(rows).length, linkedDepartments: Object.keys(rows).filter((id) => known.has(id)).length, reportRows,
    };
    console.log(JSON.stringify({ state: chunk.state, ...index.states[chunk.state] }));
  }));
}
const endMetadata = await request(NERIS_INCIDENT_LAYER + '?f=json');
if (endMetadata.editingInfo?.dataLastEditDate !== modified)
  throw Error('NERIS source changed during acquisition; existing snapshot was not replaced');
index.states = Object.fromEntries(Object.entries(index.states).sort(([a], [b]) => a.localeCompare(b)));
if (commit) {
  await mkdir(output, { recursive: true });
  // Content-addressed shards keep the old index usable until the final atomic rename.
  for (const [file, bytes] of payloads) await writeFile(resolve(output, file), bytes);
  const pending = resolve(output, 'index.pending.json');
  await writeFile(pending, JSON.stringify(index, null, 2) + '\n');
  await rename(pending, resolve(output, 'index.json'));
}
const states = Object.values(index.states);
console.log(JSON.stringify({
  written: commit, jurisdictions: states.length,
  departments: states.reduce((n, s) => n + s.departments, 0),
  linkedDepartments: states.reduce((n, s) => n + s.linkedDepartments, 0),
  reportRows: states.reduce((n, s) => n + s.reportRows, 0),
  compressedBytes: [...payloads.values()].reduce((n, s) => n + s.byteLength, 0),
  sourceModifiedAt: index.sourceModifiedAt,
}));
