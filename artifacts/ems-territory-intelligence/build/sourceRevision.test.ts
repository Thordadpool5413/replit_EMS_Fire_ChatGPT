import assert from 'node:assert/strict';
import test from 'node:test';
import {sourceRevisionMetadata} from './sourceRevision.ts';
import {sourceRevision} from './sourceRevision.ts';

test('stores the full source commit in normalized form', () => {
  assert.deepEqual(sourceRevisionMetadata('A'.repeat(40)), {
    schemaVersion: 1,
    sourceCommitSha: 'a'.repeat(40),
  });
  assert.deepEqual(sourceRevisionMetadata('B'.repeat(64)), {
    schemaVersion: 1,
    sourceCommitSha: 'b'.repeat(64),
  });
});

test('rejects abbreviated and malformed source commit values', () => {
  assert.throws(
    () => sourceRevisionMetadata('short-sha'),
    /full 40- or 64-character commit SHA/,
  );
});

test('development middleware serves the same full revision as the production asset', () => {
  const plugin = sourceRevision('A'.repeat(40));
  let handler: ((req: { url?: string }, res: { statusCode: number; setHeader(name: string, value: string): void; end(body: string): void }, next: () => void) => void) | undefined;
  plugin.configureServer?.({
    config: { base: '/' },
    middlewares: { use(value: typeof handler) { handler = value; } },
  } as never);
  assert.ok(handler);
  const headers = new Map<string, string>();
  let body = '', statusCode = 0, nextCalls = 0;
  handler(
    { url: '/source-revision.json?cache-bust=1' },
    { set statusCode(value: number) { statusCode = value; }, get statusCode() { return statusCode; }, setHeader(name, value) { headers.set(name, value); }, end(value) { body = value; } },
    () => { nextCalls++; },
  );
  assert.equal(statusCode, 200);
  assert.equal(headers.get('Content-Type'), 'application/json; charset=utf-8');
  assert.equal(headers.get('Cache-Control'), 'no-store');
  assert.equal(JSON.parse(body).sourceCommitSha, 'a'.repeat(40));
  assert.equal(nextCalls, 0);
});
