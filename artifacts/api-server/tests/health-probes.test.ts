import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';

test('public probes are independent of session lookup while readiness still checks storage', async () => {
  // This test runs in its own test process. Never connect to a workspace database.
  process.env.NODE_ENV = 'production';
  process.env.LOG_LEVEL = 'silent';
  process.env.DATABASE_URL = 'postgresql://fixture@127.0.0.1:1/unavailable?connect_timeout=1';
  process.env.AI_INTEGRATIONS_GEMINI_BASE_URL = 'http://127.0.0.1:1';
  process.env.AI_INTEGRATIONS_GEMINI_API_KEY = 'local-fixture';
  const { default: app } = await import('../src/app');
  const { pool } = await import('@workspace/db');
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = 'http://127.0.0.1:' + address.port;
    for (const headers of [new Headers(), new Headers({ Cookie: 'sid=fixture' }), new Headers({ Authorization: 'Bearer fixture' })]) {
      for (const path of ['/', '/api', '/api/', '/api/healthz', '/api/readyz', '/api/readyz/workspace']) {
        const readiness = path.includes('/readyz');
        for (const method of ['GET', 'HEAD']) {
          const response = await fetch(base + path, { headers, method, signal: AbortSignal.timeout(5000) });
          assert.equal(response.status, readiness ? 503 : 200, method + ' ' + path);
          assert.equal(response.headers.get('set-cookie'), null);
          assert.equal(response.headers.get('cache-control'), 'no-store');
          if (method === 'GET') assert.deepEqual(await response.json(), { status: readiness ? 'unavailable' : 'ok' });
        }
      }
    }
    const privateResponse = await fetch(base + '/api/agencies/example/working-pipeline');
    assert.equal(privateResponse.status, 401);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await pool.end();
  }
});
