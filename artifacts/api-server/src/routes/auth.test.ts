import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express, { type Request } from 'express';
import { after, before, test } from 'node:test';
import authRouter from './auth';

let server: Server | undefined;
let origin: string;

before(async () => {
  const app = express();
  app.use((req, _res, next) => {
    const authenticated = req.header('x-test-auth') === 'true';
    Object.defineProperty(req as Request, 'isAuthenticated', { value: () => authenticated, configurable: true });
    next();
  });
  app.use('/api', authRouter);
  const activeServer = createServer(app);
  server = activeServer;
  await new Promise<void>((resolve, reject) => {
    activeServer.once('error', reject);
    activeServer.listen(0, '127.0.0.1', resolve);
  });
  const address = activeServer.address() as AddressInfo;
  origin = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server?.listening) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
});

test('an existing authenticated session returns to the requested local page without starting OIDC', async () => {
  const response = await fetch(`${origin}/api/login?returnTo=%2Freports%3Fview%3Drecent`, {
    headers: { 'x-test-auth': 'true' },
    redirect: 'manual',
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/reports?view=recent');
  assert.match(response.headers.get('cache-control') ?? '', /private/);
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
});

test('an authenticated-session return target cannot redirect off-site', async () => {
  const response = await fetch(`${origin}/api/login?returnTo=https%3A%2F%2Fexample.invalid`, {
    headers: { 'x-test-auth': 'true' },
    redirect: 'manual',
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/');
});

test('the OIDC authorization request does not force a fresh login or consent prompt', () => {
  const source = readFileSync(new URL('./auth.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\bprompt\s*:/);
});
