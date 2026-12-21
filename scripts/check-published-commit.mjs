import path from 'node:path';
import {fileURLToPath} from 'node:url';

const shaPattern = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;

function publishedRevisionUrl(appUrl) {
  const url = new URL(appUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('PUBLISHED_APP_URL must be an HTTPS app URL without credentials, query, or fragment.');
  }
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/source-revision.json`;
  url.searchParams.set('release-check', String(Date.now()));
  return url;
}

export async function checkPublishedCommit({appUrl, expectedSha, fetchImpl = fetch}) {
  if (!shaPattern.test(expectedSha ?? '')) {
    throw new Error('EXPECTED_MERGED_SHA must be a full 40- or 64-character commit SHA.');
  }

  let endpoint;
  try {
    endpoint = publishedRevisionUrl(appUrl);
  } catch (error) {
    return {status: 'unavailable', reason: error instanceof Error ? error.message : 'Invalid published app URL.'};
  }

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'GET',
      cache: 'no-store',
      headers: {'accept': 'application/json', 'cache-control': 'no-cache'},
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return {status: 'unavailable', reason: 'The published version file could not be reached.'};
  }

  if (!response.ok) {
    return {status: 'unavailable', reason: `The published version file returned HTTP ${response.status}.`};
  }
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return {status: 'missing_metadata', reason: 'The published version URL did not return JSON metadata.'};
  }

  let metadata;
  try {
    metadata = await response.json();
  } catch {
    return {status: 'missing_metadata', reason: 'The published version file was not valid JSON.'};
  }

  const reportedSha = metadata?.schemaVersion === 1 ? metadata.sourceCommitSha : undefined;
  if (reportedSha === null || reportedSha === undefined || reportedSha === '') {
    return {status: 'missing_metadata', reason: 'The published build does not report a source commit SHA.'};
  }
  if (typeof reportedSha !== 'string' || !shaPattern.test(reportedSha)) {
    return {status: 'missing_metadata', reason: 'The published source commit metadata is invalid.'};
  }

  const reported = reportedSha.toLowerCase();
  const expected = expectedSha.toLowerCase();
  return reported === expected
    ? {status: 'match', reportedSha: reported}
    : {status: 'mismatch', expectedSha: expected, reportedSha: reported};
}

async function main() {
  const appUrl = process.env.PUBLISHED_APP_URL;
  const expectedSha = process.env.EXPECTED_MERGED_SHA;
  if (!appUrl || !expectedSha) {
    console.error('Usage: PUBLISHED_APP_URL=https://app.example EXPECTED_MERGED_SHA=<full-commit-sha> pnpm run check:published-commit');
    process.exitCode = 64;
    return;
  }

  const result = await checkPublishedCommit({appUrl, expectedSha});
  if (result.status === 'match') {
    console.log(`PASS: published build reports the expected commit ${result.reportedSha}.`);
    return;
  }
  if (result.status === 'mismatch') {
    console.error(`MISMATCH: expected ${result.expectedSha}; published build reports ${result.reportedSha}.`);
    process.exitCode = 1;
    return;
  }
  console.error(`UNAVAILABLE: ${result.reason}`);
  process.exitCode = 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
