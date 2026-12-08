import test from 'node:test';
import assert from 'node:assert/strict';
import {checkPublishedCommit} from './check-published-commit.mjs';

const expectedSha = 'a'.repeat(40);
const otherSha = 'b'.repeat(40);
const appUrl = 'https://territory.example/ems/';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {'content-type': 'application/json; charset=utf-8'},
  });
}

test('matches the reported published commit using a no-store GET to the version file', async () => {
  let request;
  const result = await checkPublishedCommit({
    appUrl,
    expectedSha,
    fetchImpl: async (url, options) => {
      request = {url, options};
      return jsonResponse({schemaVersion: 1, sourceCommitSha: expectedSha.toUpperCase()});
    },
  });

  assert.deepEqual(result, {status: 'match', reportedSha: expectedSha});
  assert.equal(request.url.origin, 'https://territory.example');
  assert.equal(request.url.pathname, '/ems/source-revision.json');
  assert.ok(request.url.searchParams.has('release-check'));
  assert.equal(request.options.method, 'GET');
  assert.equal(request.options.cache, 'no-store');
  assert.equal(request.options.redirect, 'error');
});

test('reports a different published commit as a mismatch', async () => {
  const result = await checkPublishedCommit({
    appUrl,
    expectedSha,
    fetchImpl: async () => jsonResponse({schemaVersion: 1, sourceCommitSha: otherSha}),
  });
  assert.deepEqual(result, {status: 'mismatch', expectedSha, reportedSha: otherSha});
});

test('accepts full SHA-256 commit identifiers', async () => {
  const sha256 = 'c'.repeat(64);
  const result = await checkPublishedCommit({
    appUrl,
    expectedSha: sha256,
    fetchImpl: async () => jsonResponse({schemaVersion: 1, sourceCommitSha: sha256}),
  });
  assert.deepEqual(result, {status: 'match', reportedSha: sha256});
});

test('distinguishes missing metadata from an unreachable version surface', async () => {
  const missing = await checkPublishedCommit({
    appUrl,
    expectedSha,
    fetchImpl: async () => jsonResponse({schemaVersion: 1, sourceCommitSha: null}),
  });
  assert.equal(missing.status, 'missing_metadata');

  const unavailable = await checkPublishedCommit({
    appUrl,
    expectedSha,
    fetchImpl: async () => new Response('', {status: 503}),
  });
  assert.equal(unavailable.status, 'unavailable');
});

test('rejects an HTML app shell and invalid expected SHAs without using customer endpoints', async () => {
  const html = await checkPublishedCommit({
    appUrl,
    expectedSha,
    fetchImpl: async () => new Response('<html></html>', {headers: {'content-type': 'text/html'}}),
  });
  assert.equal(html.status, 'missing_metadata');

  await assert.rejects(
    checkPublishedCommit({appUrl, expectedSha: 'not-a-sha', fetchImpl: async () => assert.fail('must not fetch')}),
    /full 40- or 64-character commit SHA/,
  );
});

test('does not accept insecure or credential-bearing published URLs', async () => {
  const result = await checkPublishedCommit({
    appUrl: 'http://territory.example',
    expectedSha,
    fetchImpl: async () => assert.fail('must not fetch'),
  });
  assert.equal(result.status, 'unavailable');
});
