import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  NERIS_DEPARTMENT_LAYER, NERIS_DEPARTMENT_REFERENCE, departmentFactsFields, parseDepartmentFacts,
  type DepartmentFactsRow, type DepartmentFactsIndex,
} from '../artifacts/ems-territory-intelligence/src/services/nerisDepartmentFactsContract';

const root = fileURLToPath(new URL('../artifacts/ems-territory-intelligence/public/registry/', import.meta.url));
const output = resolve(root, 'neris-department-facts');
if (process.argv.slice(2).some((arg) => arg !== '--write')) throw Error('Use --write or no arguments for a dry run');
const write = process.argv.includes('--write');
const directory = JSON.parse(await readFile(resolve(root, 'neris-stations/index.json'), 'utf8')) as {
  chunks: { state: string; file: string; sha256: string }[];
};
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
async function get(query: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(NERIS_DEPARTMENT_LAYER + query, {
        signal: AbortSignal.timeout(60_000), headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw Error('NERIS department source HTTP ' + response.status);
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 3_000_000) throw Error('NERIS department page exceeded size limit');
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (!data || data.error) throw Error('NERIS department query failed');
      return data;
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((done) => setTimeout(done, 1000 * (attempt + 1)));
    }
  }
  throw Error('Unreachable');
}
const metadata = await get('?f=json');
const modified = metadata.editingInfo?.dataLastEditDate;
if (!Number.isSafeInteger(modified) || !metadata.advancedQueryCapabilities?.supportsPagination)
  throw Error('NERIS department version/pagination unavailable');
const index: DepartmentFactsIndex = {
  schemaVersion: 1, sourceUrl: NERIS_DEPARTMENT_LAYER, referenceUrl: NERIS_DEPARTMENT_REFERENCE,
  retrievedAt: new Date().toISOString(), sourceModifiedAt: new Date(modified).toISOString(), states: {},
};
const payloads = new Map<string, Uint8Array>();
for (let batch = 0; batch < directory.chunks.length; batch += 3) {
  await Promise.all(directory.chunks.slice(batch, batch + 3).map(async (chunk) => {
    if (!/^[A-Z]{2}$/.test(chunk.state)) throw Error('Invalid department state');
    const catalogBytes = await readFile(resolve(root, 'neris-stations', chunk.file));
    if (hash(catalogBytes) !== chunk.sha256) throw Error('Department directory checksum mismatch');
    const catalog = JSON.parse(catalogBytes.toString()) as { id: string; state: string }[];
    const known = new Set(catalog.filter((row) => row.state === chunk.state).map((row) => row.id));
    const rows: Record<string, DepartmentFactsRow> = {};
    let completed = false;
    for (let page = 0; page < 100; page++) {
      const params = new URLSearchParams({
        f: 'json', where: "state = '" + chunk.state + "'", outFields: departmentFactsFields.join(','),
        returnGeometry: 'false', resultOffset: String(page * 1000), resultRecordCount: '1000', orderByFields: 'OBJECTID',
      });
      const data = await get('/query?' + params);
      if (!Array.isArray(data.features) || data.features.length > 1000 ||
          data.exceededTransferLimit !== undefined && typeof data.exceededTransferLimit !== 'boolean')
        throw Error('Invalid department facts page');
      for (const feature of data.features) {
        if (!feature?.attributes) throw Error('Invalid department feature');
        const { id, row } = parseDepartmentFacts(feature.attributes, chunk.state);
        if (Object.hasOwn(rows, id)) throw Error('Duplicate department facts ID across pages');
        rows[id] = row;
      }
      if (!data.exceededTransferLimit && data.features.length < 1000) { completed = true; break; }
      if (!data.features.length) throw Error('Department facts pagination made no progress');
    }
    if (!completed) throw Error('Department facts page cap exceeded');
    const count = await get('/query?' + new URLSearchParams({
      f: 'json', where: "state = '" + chunk.state + "'", returnCountOnly: 'true', returnGeometry: 'false',
    }));
    const entries = Object.entries(rows);
    if (count.count !== entries.length) throw Error('Incomplete department acquisition: ' + chunk.state);
    const json = JSON.stringify(Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)))) + '\n';
    const packed = gzipSync(json), sha256 = hash(packed);
    const file = chunk.state + '-' + sha256.slice(0, 12) + '.json.gz';
    payloads.set(file, packed);
    const linked = entries.filter(([id]) => known.has(id));
    index.states[chunk.state] = {
      file, sha256, decodedSha256: hash(json), directorySha256: chunk.sha256,
      sourceRows: entries.length, matchedRows: linked.length,
      withCounts: linked.filter(([, row]) => Object.keys(row.counts).length > 0).length,
      withCapabilities: linked.filter(([, row]) => Object.keys(row.capabilities).length > 0).length,
      withWebsite: linked.filter(([, row]) => row.website).length,
    };
    console.log(JSON.stringify({ state: chunk.state, ...index.states[chunk.state] }));
  }));
}
if ((await get('?f=json')).editingInfo?.dataLastEditDate !== modified)
  throw Error('NERIS department source changed during acquisition; prior snapshot preserved');
index.states = Object.fromEntries(Object.entries(index.states).sort(([a], [b]) => a.localeCompare(b)));
if (write) {
  await mkdir(output, { recursive: true });
  for (const [file, bytes] of payloads) await writeFile(resolve(output, file), bytes);
  const pending = resolve(output, 'index.pending.json');
  await writeFile(pending, JSON.stringify(index, null, 2) + '\n');
  await rename(pending, resolve(output, 'index.json'));
}
const scopes = Object.values(index.states);
console.log(JSON.stringify({
  written: write, states: scopes.length, sourceRows: scopes.reduce((n, s) => n + s.sourceRows, 0),
  matchedRows: scopes.reduce((n, s) => n + s.matchedRows, 0),
  withCounts: scopes.reduce((n, s) => n + s.withCounts, 0),
  withCapabilities: scopes.reduce((n, s) => n + s.withCapabilities, 0),
  withWebsite: scopes.reduce((n, s) => n + s.withWebsite, 0),
  compressedBytes: [...payloads.values()].reduce((n, bytes) => n + bytes.byteLength, 0),
}));
