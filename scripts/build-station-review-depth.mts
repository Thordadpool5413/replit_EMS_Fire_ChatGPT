// From repository root after the production build:
// node --import ./scripts/node_modules/tsx/dist/loader.mjs scripts/build-station-review-depth.mts [--check]
// Offline review only. Never write to the ledger, provider directory or a database.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {archivedContacts} from '../artifacts/ems-territory-intelligence/build/archivedContacts.ts';
import {
  historicSites, historicStationObservation, OperatorIndex, nativeHeadquartersSiteKey, publicLine,
  words, siteKey, exactHeadquartersOperator, historicOperator, distinctiveFireOperator, fireFamily, firePlace,
  type NativeUsfaHeadquarters,
} from '../artifacts/ems-territory-intelligence/build/stationHistory.ts';
import {departmentProfile, profileSourceKey} from '../artifacts/ems-territory-intelligence/src/services/departmentIdentity.ts';
import {validateNerisShard} from '../artifacts/ems-territory-intelligence/src/services/nerisStationCatalog.ts';
import {validateLegacyStationShard} from '../artifacts/ems-territory-intelligence/src/services/usfaStationCatalog.ts';
import {stationReviewKey} from '../artifacts/ems-territory-intelligence/src/services/stationReviewKey.ts';
import type {DirectoryProvider} from '../artifacts/ems-territory-intelligence/src/services/providerCatalog.ts';
import type {LedgerRecord} from '../artifacts/ems-territory-intelligence/src/services/reconciliationRecord.ts';

const root = 'artifacts/ems-territory-intelligence';
const dir = root + '/dist/public/data/providers/';
const output = root + '/src/data/stationReviewDepth.json';
const json = (path:string) => JSON.parse(readFileSync(path,'utf8'));
const states = readdirSync(dir).filter(f => /^[A-Z]{2}\.json$/.test(f)).map(f => f.slice(0,2)).sort();
assert.equal(states.length, 51);
const ledger:LedgerRecord[] = json(dir + 'reconciliation-source-historical-stations.json').records;
const byId = new Map(ledger.map(r => [r.id, r]));
assert.equal(byId.size, ledger.length);
const sites = await historicSites();
const index = new OperatorIndex();
const headquarters = new Map<string, NativeUsfaHeadquarters>();
await archivedContacts(undefined, headquarters, index);
const bySite = new Map<string,string>();
for (const [key,hq] of headquarters) {
  const site = nativeHeadquartersSiteKey(hq);
  assert.ok(site && !bySite.has(site));
  bySite.set(site,key);
}

// Include conflicting and out-of-state parents when vetoing a shared address.
// Neither the legacy station files nor NERIS can establish a new association.
const occupants = new Map<string,Set<string>>();
function observe(key:string, [street,,city,state,zip]: (string|null)[]) {
  const site = siteKey(street,city,zip);
  if (!site || !state) return;
  const address = state + '/' + site;
  const keys = occupants.get(address) ?? new Set<string>();
  keys.add(key);
  occupants.set(address,keys);
}
for (const source of ['neris-stations','usfa-stations']) {
  const path = root + '/public/registry/' + source + '/';
  const chunks = json(path + 'index.json').chunks;
  const expected = states.filter(s => source === 'neris-stations' || !['DC','HI'].includes(s));
  assert.deepEqual(chunks.map((c:{state:string})=>c.state).sort(), expected);
  for (const chunk of chunks) {
    assert.equal(chunk.file,chunk.state + '.json');
    const bytes = readFileSync(path + chunk.file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),chunk.sha256);
    const raw = JSON.parse(bytes.toString('utf8'));
    if (source === 'neris-stations') {
      for (const p of validateNerisShard(raw,chunk)) {
        const key = profileSourceKey(departmentProfile({state:p.state,source:'neris',id:p.id}));
        observe(key,p.address);
        for (const s of p.stations) observe(s.parentNameConflict ? 'conflict' : key,s.address);
      }
    } else {
      for (const p of validateLegacyStationShard(raw,chunk)) {
        for (const s of p.stations) observe(s.duplicateSourceFields ? 'conflict' : p.key,s.address);
      }
    }
  }
}
function count(map:Map<string,number>, key:string|undefined) {
  if (key) map.set(key,(map.get(key) ?? 0) + 1);
}
const archiveSites = new Map<string,number>();
const archiveLines = new Map<string,number>();
for (const rows of sites.values()) {
  for (const s of rows) {
    const address = siteKey(s.ADDRESS,s.CITY,s.ZIP);
    if (address) count(archiveSites,s.STATE + '/' + address);
    count(archiveLines,publicLine(s.TELEPHONE));
  }
}

const selected:Record<string,string> = {};
let leads = 0, conflicts = 0, total = 0;
for (const state of states) {
  const directory:DirectoryProvider[] = json(dir + state + '.json');
  const providers = new Map(directory.map(p => [profileSourceKey(p.ref),p]));
  const families = new Map<string,number>();
  const places = new Map<string,number>();
  for (const p of directory) {
    const name = historicOperator(p.name);
    count(families,fireFamily(name));
    count(places,firePlace(name));
  }
  for (const s of sites.get(state) ?? []) {
    total++;
    const r = byId.get(state + '/' + s.OBJECTID);
    assert.ok(r && r.sourceState === state && s.STATE === state);
    assert.deepEqual(r.stationObservation,historicStationObservation(s),r.id);
    const claim = s.FDID.trim();
    if (r.routes?.length || r.stationIdentity || s.ADDRESS2?.trim() ||
        !r.sourceCounty || r.sourceCounty !== r.sourceCountyReported || r.sourceCounty !== s.FIPS ||
        s.PHONELOC !== 'YES') continue;
    if (claim ? r.status !== 'identity_conflict' || r.stationReviewGap !== 'operator' || r.candidates?.length !== 1
              : r.status !== 'identity_unresolved' || r.stationReviewGap || r.candidates?.length) continue;
    const address = nativeHeadquartersSiteKey({name:s.NAME,state,street:s.ADDRESS,city:s.CITY,zip:s.ZIP});
    const line = publicLine(s.TELEPHONE);
    if (!address || archiveSites.get(address) !== 1 || !line ||
        archiveLines.get(line) !== 1 || index.phones.get(line) !== 1) continue;
    const key = bySite.get(address);
    if (!key || !key.startsWith('FDID:' + state + ':') ||
        [...(index.addresses.get(address) ?? []), ...(occupants.get(address) ?? [])].some(k => k !== key)) continue;
    const hq = index.departments.get(key);
    const p = providers.get(key);
    if (!hq || hq.line !== line || !words(s.COUNTY) || words(s.COUNTY) !== words(hq.county) ||
        !p || p.ref.state !== state || p.county !== r.sourceCounty || p.countyConflict ||
        words(p.city) !== words(s.CITY) || p.zip.slice(0,5) !== s.ZIP.slice(0,5)) continue;
    const owner = historicOperator(p.name);
    const place = firePlace(owner);
    if (!place || places.get(place) !== 1 || families.get(fireFamily(owner)) !== 1 ||
        !distinctiveFireOperator(owner) || historicOperator(hq.name) !== owner) continue;
    const stamp = stationReviewKey(r);
    assert.ok(stamp && !Object.hasOwn(selected,r.id));
    const fdid = key.slice(8);
    assert.ok(/^[-A-Z0-9.]+$/.test(fdid) && p.ref.source === 'registry' && p.ref.id === 'usfa:' + state + ':' + fdid);
    if (claim) {
      // Agreement on the ID, address and phone must never settle a name conflict.
      if (claim !== fdid || r.candidates?.[0].state !== state || r.candidates[0].route !== 'registry/' + p.ref.id) continue;
      selected[r.id] = stamp;
      conflicts++;
    } else {
      // For a missing FDID, require the complete name including volunteer status
      // as well as the normalizer's strictly limited terminal station labels.
      const label = exactHeadquartersOperator(s.NAME);
      const name = exactHeadquartersOperator(hq.name);
      if (exactHeadquartersOperator(p.name) !== name || historicOperator(s.NAME,true) !== owner ||
          !(label === name || label.startsWith(name + ' '))) continue;
      selected[r.id] = stamp + '|' + fdid;
      leads++;
    }
  }
}
let excluded = 0;
for (const [state,rows] of sites) {
  if (states.includes(state)) continue;
  for (const s of rows) {
    const r = byId.get(state + '/' + s.OBJECTID);
    assert.ok(r && r.status === 'excluded' && r.sourceState === state);
    assert.deepEqual(r.stationObservation,historicStationObservation(s),r.id);
    excluded++;
  }
}
assert.equal(total + excluded,ledger.length);
const result = JSON.stringify(selected,null,1) + '\n';
if (process.argv.includes('--check')) {
  assert.ok(readFileSync(output,'utf8') === result, 'Rebuild the station review index for this edition');
} else {
  writeFileSync(output,result);
}
console.log(JSON.stringify({total,excluded,leads,conflicts}));
