import assert from 'node:assert/strict';
import test from 'node:test';
import { startWorkspace, workspaceId, workspaceRole, workspaceStore } from './privateSession';

test('switching accounts ends the old member session before private memory is reused', async () => {
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    location: globalThis.location,
    fetch: globalThis.fetch,
    channel: globalThis.BroadcastChannel,
  };
  const listeners = new Map<string, Array<{ callback: EventListener; once: boolean }>>();
  let disposed = 0;
  const fakeWindow = {
    localStorage: {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => undefined,
      clear: () => undefined,
      key: () => null,
      length: 0,
    },
    addEventListener: (name: string, callback: EventListener, options?: boolean | AddEventListenerOptions) => {
      listeners.set(name, [...(listeners.get(name) ?? []), { callback, once: typeof options === 'object' && options.once === true }]);
    },
    removeEventListener: () => undefined,
    dispatchEvent: (event: Event) => {
      const current = listeners.get(event.type) ?? [];
      listeners.set(event.type, current.filter((entry) => !entry.once));
      current.forEach((entry) => entry.callback(event));
      return true;
    },
    setInterval: () => 7,
    clearInterval: () => undefined,
  };
  const fakeDocument = {
    hidden: false,
    addEventListener: () => undefined,
    createElement: () => ({ role: '', textContent: '', href: '', append: () => undefined }),
  };
  class ChannelStub { onmessage: ((event: MessageEvent) => void) | null = null; }
  globalThis.window = fakeWindow as unknown as Window & typeof globalThis;
  globalThis.document = fakeDocument as unknown as Document;
  globalThis.location = { pathname: '/atlas' } as Location;
  globalThis.BroadcastChannel = ChannelStub as unknown as typeof BroadcastChannel;
  globalThis.fetch = (async () => new Response(JSON.stringify({ userId: 'synthetic-viewer', role: 'viewer' }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })) as typeof fetch;

  try {
    const container = { hidden: false, replaceChildren: () => undefined } as unknown as HTMLElement;
    const ready = await startWorkspace(
      container,
      () => { disposed += 1; },
      async () => new Response(JSON.stringify({ userId: 'synthetic-editor', role: 'editor' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    assert.equal(ready, true);
    workspaceStore().setItem('private-profile-cache', 'old account only');

    fakeWindow.dispatchEvent(new Event('focus'));
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    assert.equal(disposed, 1);
    assert.equal(workspaceRole(), undefined);
    assert.equal(workspaceId(), undefined);
    assert.equal(workspaceStore().getItem('private-profile-cache'), null);
    assert.notEqual(workspaceStore(), fakeWindow.localStorage);
  } finally {
    globalThis.window = previous.window;
    globalThis.document = previous.document;
    globalThis.location = previous.location;
    globalThis.fetch = previous.fetch;
    globalThis.BroadcastChannel = previous.channel;
  }
});
