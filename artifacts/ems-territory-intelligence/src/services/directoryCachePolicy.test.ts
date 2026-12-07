import assert from 'node:assert/strict';
import test from 'node:test';
import type { Agency } from '../types';
import { cacheDirectoryRefresh } from './directoryCachePolicy';

test('national directory refresh stays online without truncating or replacing local recovery', () => {
  const profiles = Array.from({ length: 34533 }, (_, n) => ({ id: String(n) })) as Agency[];
  let prior = 'existing private recovery and outbox';
  assert.equal(cacheDirectoryRefresh(profiles, () => { prior = 'replaced'; }), 'online-only');
  assert.equal(prior, 'existing private recovery and outbox');
  assert.equal(profiles.length, 34533);
});
test('small refresh caches the full snapshot and oversized individual payloads do not write', () => {
  const profiles = [{ id: 'source-1', fieldNotes: [] }] as unknown as Agency[];
  let written: Agency[] | undefined;
  assert.equal(cacheDirectoryRefresh(profiles, rows => { written = rows; }), 'cached');
  assert.equal(written, profiles);
  assert.equal(cacheDirectoryRefresh([{ id: 'large', name: 'x'.repeat(260000) }] as Agency[],
    () => { throw Error('must not write'); }), 'online-only');
});
test('small-snapshot storage errors remain explicit and cannot be mistaken for successful caching', () => {
  assert.throws(() => cacheDirectoryRefresh([], () => { throw Error('storage unavailable'); }), /storage unavailable/);
});
