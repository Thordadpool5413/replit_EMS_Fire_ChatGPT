import assert from 'node:assert/strict';
import test from 'node:test';
import { startWorkspace, workspaceAccessRevoked, workspaceRole, workspaceStore } from './privateSession';

test('guest boot does not hydrate browser-persistent workspace data', async () => {
  const priorWindow = globalThis.window;
  const priorBroadcastChannel = globalThis.BroadcastChannel;
  const durable = new Map<string, string>([['atlas-private-agencies', 'old private payload']]);
  const fakeWindow = {
    localStorage: {
      getItem: (key: string) => durable.get(key) ?? null,
      setItem: (key: string, value: string) => durable.set(key, value),
      removeItem: (key: string) => durable.delete(key),
      clear: () => durable.clear(),
      key: (index: number) => [...durable.keys()][index] ?? null,
      get length() { return durable.size; },
    },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => true,
  };
  class ChannelStub {
    onmessage: ((event: MessageEvent) => void) | null = null;
    close() {}
  }
  globalThis.window = fakeWindow as unknown as Window & typeof globalThis;
  globalThis.BroadcastChannel = ChannelStub as unknown as typeof BroadcastChannel;
  try {
    const container = {
      hidden: false,
      replaceChildren: () => undefined,
    } as unknown as HTMLElement;
    const ready = await startWorkspace(
      container,
      () => assert.fail('guest startup must keep the public shell mounted'),
      async () => new Response(null, { status: 401 }),
    );
    assert.equal(ready, true);
    assert.equal(workspaceRole(), undefined);
    assert.notEqual(workspaceStore(), fakeWindow.localStorage);
    assert.equal(workspaceStore().getItem('atlas-private-agencies'), null);
  } finally {
    globalThis.window = priorWindow;
    globalThis.BroadcastChannel = priorBroadcastChannel;
  }
});

test('authorization loss clears private state but a viewer write denial does not end read access', () => {
  assert.equal(workspaceAccessRevoked(401), true);
  assert.equal(workspaceAccessRevoked(403, 'workspace_access_required'), true);
  assert.equal(workspaceAccessRevoked(403, 'sign_in_required'), true);
  assert.equal(workspaceAccessRevoked(403, 'editor_required'), false);
  assert.equal(workspaceAccessRevoked(503), false);
});
