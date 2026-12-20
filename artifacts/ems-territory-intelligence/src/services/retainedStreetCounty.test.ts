import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { retainedStreetCounty } from '../../build/retainedStreetCounty';
import type { SnapshotLocation } from './nationalLocationSnapshot';

function locations(state: string) {
  const file = new URL('../../public/registry/locations/' + state + '.json', import.meta.url);
  const rows: SnapshotLocation[] = JSON.parse(readFileSync(file, 'utf8'));
  return new Map(rows.map(row => [row.key, row]));
}

for (const [state, key, county, zipDiffers] of [
  ['CA', 'NPI:1902077860', '06029', true],
  ['NE', 'NPI:1851467989', '31025', true],
  ['OH', 'NPI:1679624480', '39065', false],
  ['SD', 'NPI:1518473529', '46127', true],
] as const) {
  test('retained street comparison for ' + key + ' is directory-only', () => {
    const entries = locations(state);
    const source = entries.get(key)!;
    const check = () => retainedStreetCounty(key, state, entries, new Map([[county, state]]), { [county]: 'County' });
    const result = check();
    assert.equal(result?.county, county);
    assert.equal(result?.note.includes('differs'), zipDiffers);
    assert.equal(source.match, null);
    assert.equal(source.countyFips, '');
    assert.deepEqual(Object.keys(result!).sort(), ['county', 'note']);
    for (const status of ['historical', 'review', 'not-eligible'] as const) {
      entries.set(key, { ...source, status });
      assert.equal(check(), undefined);
    }
    entries.set(key, { ...source, address: { ...source.address!, street: source.address!.street + ' UNIT 2' } });
    assert.equal(check(), undefined);
  });
}

test('reject missing, disputed and out-of-state evidence even when another peer matches', () => {
  const entries = locations('OH');
  const check = (state = 'OH') => retainedStreetCounty('NPI:1679624480', 'OH', entries,
    new Map([['39065', state]]), { '39065': 'Hardin County' });
  const peer = entries.get('FDID:OH:33235')!;
  assert.equal(check('NE'), undefined);
  entries.delete(peer.key);
  assert.equal(check(), undefined);
  entries.set(peer.key, { ...peer, sourceCounty: '39001' });
  assert.equal(check(), undefined);
  entries.set(peer.key, peer);
  entries.set('extra', { ...peer, key: 'extra', countyFips: '39001' });
  assert.equal(check(), undefined);
});
