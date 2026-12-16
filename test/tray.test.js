import { test } from 'node:test';
import assert from 'node:assert/strict';
import { togglePin, inTray, loadTray, saveTray } from '../public/tray.js';

const a = { id: 'a', thumbUrl: 'ta' };
const b = { id: 'b', thumbUrl: 'tb' };

test('clicking a pin adds it, clicking again removes it', () => {
  let tray = togglePin([], a);
  tray = togglePin(tray, b);
  assert.deepEqual(tray.map((p) => p.id), ['a', 'b']);
  assert.ok(inTray(tray, 'a'));
  tray = togglePin(tray, a);
  assert.deepEqual(tray.map((p) => p.id), ['b']);
  assert.ok(!inTray(tray, 'a'));
});

test('tray round-trips through storage and tolerates bad data', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  saveTray(storage, [a, b]);
  assert.deepEqual(loadTray(storage), [a, b]);
  store.set('pingpt.tray', '{not json');
  assert.deepEqual(loadTray(storage), []);
  assert.deepEqual(loadTray(null), []);
});
