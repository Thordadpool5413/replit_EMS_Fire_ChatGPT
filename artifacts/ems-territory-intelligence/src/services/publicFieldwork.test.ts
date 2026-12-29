import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPublicFieldworkRepository,
  PUBLIC_FIELDWORK_STORAGE_KEY,
  type PublicFieldworkStorage,
} from './publicFieldwork';

class MemoryStorage implements PublicFieldworkStorage {
  readonly values = new Map<string, string>();

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

const provider = {
  id: 'directory-route-1',
  name: 'Test County EMS',
  stateCode: 'XY',
  city: 'Sample City',
  county: 'Sample County',
  kind: 'EMS provider',
};

test('device work, notes, and follow-ups survive a new repository instance', () => {
  const storage = new MemoryStorage();
  let id = 0;
  const repository = createPublicFieldworkRepository(storage, {
    now: () => new Date('2026-12-29T12:00:00.000Z'),
    makeId: () => `test-${++id}`,
  });

  assert.equal(repository.addProvider(provider).ok, true);
  assert.equal(repository.addNote(provider.id, 'Called the public office.', 'Send the public service overview.').ok, true);
  assert.equal(repository.addFollowUp(provider.id, 'Call back', '2027-01-15').ok, true);
  const followUp = repository.read().ok && repository.read().items[0]?.followUps[0];
  assert.ok(followUp);
  assert.equal(repository.toggleFollowUp(provider.id, followUp.id).ok, true);

  const reopened = createPublicFieldworkRepository(storage);
  const result = reopened.read();
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].notes[0]?.text, 'Called the public office.');
  assert.equal(result.items[0].notes[0]?.nextAction, 'Send the public service overview.');
  assert.equal(result.items[0].followUps[0]?.status, 'done');
  assert.deepEqual([...storage.values.keys()], [PUBLIC_FIELDWORK_STORAGE_KEY]);
});

test('provider add is idempotent and stores only the public provider contract', () => {
  const storage = new MemoryStorage();
  const repository = createPublicFieldworkRepository(storage);
  const unexpected = { ...provider, privateWorkspaceNotes: 'must not be copied' } as typeof provider;

  assert.equal(repository.addProvider(unexpected).ok, false);
  assert.equal(storage.getItem(PUBLIC_FIELDWORK_STORAGE_KEY), null);
  assert.equal(repository.addProvider(provider).ok, true);
  assert.equal(repository.addProvider(provider).ok, true);
  const raw = storage.getItem(PUBLIC_FIELDWORK_STORAGE_KEY);
  assert.ok(raw);
  assert.equal(raw.includes('privateWorkspaceNotes'), false);
  const result = repository.read();
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.items.length, 1);
});

test('invalid notes, dates, and identifiers do not create device records', () => {
  const storage = new MemoryStorage();
  let id = 0;
  const repository = createPublicFieldworkRepository(storage, { makeId: () => `id-${++id}` });
  assert.equal(repository.addProvider(provider).ok, true);
  assert.equal(repository.addNote(provider.id, '   ', '').ok, false);
  assert.equal(repository.addNote(provider.id, 'x'.repeat(2001), '').ok, false);
  assert.equal(repository.addFollowUp(provider.id, 'Call', '2026-02-30').ok, false);
  assert.equal(repository.addFollowUp('another-route', 'Call', '2027-01-15').ok, false);
  const result = repository.read();
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.items[0]?.notes, []);
    assert.deepEqual(result.items[0]?.followUps, []);
  }
});

test('unreadable local data is preserved and blocks writes', () => {
  const storage = new MemoryStorage();
  const original = '{broken-device-data';
  storage.setItem(PUBLIC_FIELDWORK_STORAGE_KEY, original);
  const repository = createPublicFieldworkRepository(storage);

  const read = repository.read();
  assert.equal(read.ok, false);
  assert.equal(repository.addProvider(provider).ok, false);
  assert.equal(storage.getItem(PUBLIC_FIELDWORK_STORAGE_KEY), original);
});

test('browser storage failures are surfaced without creating a fallback store', () => {
  const failingStorage: PublicFieldworkStorage = {
    getItem() {
      throw new Error('storage unavailable');
    },
    setItem() {
      throw new Error('storage unavailable');
    },
  };
  const repository = createPublicFieldworkRepository(failingStorage);
  assert.equal(repository.read().ok, false);
  assert.equal(repository.addProvider(provider).ok, false);
});

test('device backup restores missing providers and cannot replace new work or import another schema',()=>{
 const first=createPublicFieldworkRepository(new MemoryStorage());
 first.addProvider(provider);
 const text=first.backup()!;
 const next=createPublicFieldworkRepository(new MemoryStorage());
 assert.equal(next.restore(text).ok,true);
 next.addProvider({...provider,id:'other'});
 const before=next.backup();
 assert.equal(next.restore(text).items.length,2);
 assert.equal(next.backup(),before);
 for(const invalid of ['{}','null','',text.replace('"schemaVersion":1','"schemaVersion":2')]){
   assert.equal(next.restore(invalid).ok,false);
   assert.equal(next.backup(),before);
 }
});
