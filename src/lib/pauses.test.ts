import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPausedAt, openPause } from './pauses.js';

const closed = { start: new Date('2026-12-01T10:00:00'), end: new Date('2026-12-03T10:00:00') };
const open = { start: new Date('2026-12-05T10:00:00'), end: null };

test('isPausedAt covers [start, end) of a finished pause', () => {
  assert.equal(isPausedAt([closed], new Date('2026-12-01T09:59:00')), false);
  assert.equal(isPausedAt([closed], new Date('2026-12-01T10:00:00')), true);
  assert.equal(isPausedAt([closed], new Date('2026-12-03T09:59:00')), true);
  assert.equal(isPausedAt([closed], new Date('2026-12-03T10:00:00')), false);
});

test('isPausedAt treats an open pause as running forever', () => {
  assert.equal(isPausedAt([open], new Date('2027-06-01T00:00:00')), true);
  assert.equal(isPausedAt(undefined, new Date()), false);
});

test('openPause finds the running pause', () => {
  assert.equal(openPause([closed]), null);
  assert.equal(openPause([closed, open]), open);
});
