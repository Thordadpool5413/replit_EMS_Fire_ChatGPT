import test from 'node:test';
import assert from 'node:assert/strict';
import { videoRange } from './video-range';

test('video ranges support bounded, open and suffix requests', () => {
  assert.deepEqual(videoRange('bytes=0-99', 1000), { start: 0, end: 99 });
  assert.deepEqual(videoRange('bytes=900-', 1000), { start: 900, end: 999 });
  assert.deepEqual(videoRange('bytes=-100', 1000), { start: 900, end: 999 });
  assert.deepEqual(videoRange('bytes=0-99999', 1000), { start: 0, end: 999 });
});

test('video ranges reject invalid, unsafe and multiple ranges', () => {
  for (const input of ['bytes=-0', 'bytes=-', 'bytes=1000-', 'bytes=5-2',
    'bytes=0-1,5-6', 'bytes=9007199254740992-', 'items=0-1']) {
    assert.equal(videoRange(input, 1000), null, input);
  }
});
