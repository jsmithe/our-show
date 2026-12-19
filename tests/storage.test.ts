import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addShow, changeDecision, emptyHousehold, forLocalDay, legacyKey, loadHousehold,
  starterShows, storageKey, syncHousehold
} from '../lib/household.ts';

const day = '2026-12-19';
const [first, second] = starterShows;
function sharedStorage() {
  const data = new Map<string, string>();
  return {
    data, writes: 0,
    getItem(key: string) { return data.get(key) ?? null; },
    setItem(key: string, value: string) { this.writes++; data.set(key, value); }
  };
}

test('a stale edit cannot replace a newer shelf, viewer history or decision before event delivery', () => {
  const storage = sharedStorage();
  const base = emptyHousehold(day);
  const original = syncHousehold(storage, null, base, day);
  const saved = addShow(addShow(base, first), second);
  saved.shelf[first.id] = { preferences: { 1: 'love' }, progress: { 2: 'started' } };
  const passed = changeDecision(saved, { action: 'pass', id: first.id }, day);
  const picked = changeDecision(passed, { action: 'confirm', id: second.id }, day);
  const latest = syncHousehold(storage, original.current, picked, day);
  const stale = syncHousehold(storage, original.current, addShow(base, second), day);
  assert.deepEqual(stale.incoming, picked);
  assert.equal(stale.current, latest.current);
  assert.equal(storage.writes, 2);
  const edited = { ...stale.incoming!, services: ['Netflix'] };
  syncHousehold(storage, stale.current, edited, day);
  const refreshed = syncHousehold(storage, latest.current, undefined, day);
  assert.deepEqual(refreshed.incoming, edited);
  assert.equal(storage.writes, 3);
});

test('corruption and deletion do not cause a stale save or fallback to a legacy record', () => {
  const storage = sharedStorage();
  const base = emptyHousehold(day);
  storage.data.set(legacyKey, JSON.stringify(addShow(base, first)));
  const original = syncHousehold(storage, null, base, day);
  storage.data.set(storageKey, '{');
  const broken = syncHousehold(storage, original.current, base, day);
  assert.equal(broken.incoming, null);
  assert.equal(storage.getItem(storageKey), '{');
  const restored = syncHousehold(storage, broken.current, addShow(base, second), day);
  assert.deepEqual(loadHousehold(storage, day).state, addShow(base, second));
  storage.data.delete(storageKey);
  assert.deepEqual(syncHousehold(storage, restored.current, base, day).incoming, base);
  assert.equal(storage.getItem(storageKey), null);
});

test('rollover in a stale tab keeps newer additions and clears only yesterday’s decisions', () => {
  const storage = sharedStorage();
  const tomorrow = '2026-12-20';
  const old = changeDecision(addShow(emptyHousehold(day), first), { action: 'confirm', id: first.id }, day);
  const initial = syncHousehold(storage, null, old, day);
  const updated = addShow(old, second);
  syncHousehold(storage, initial.current, updated, day);
  const result = syncHousehold(storage, initial.current, forLocalDay(old, tomorrow), tomorrow);
  assert.deepEqual(result.incoming, forLocalDay(updated, tomorrow));
  assert.equal(storage.writes, 2);
});
