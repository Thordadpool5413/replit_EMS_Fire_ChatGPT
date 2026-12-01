import assert from 'node:assert/strict';
import test from 'node:test';
import {sourceRevisionMetadata} from './sourceRevision.ts';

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
