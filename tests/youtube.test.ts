import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addShow, changeDecision, decodeHousehold, emptyHousehold, manualChannel, manualShow,
  rankedShows, removeShow, shelfShows
} from '../lib/household.ts';
import { watchSeriesId } from '../lib/watch-availability.ts';

const day = '2026-12-17';

function channel(name: string, link?: string) {
  const result = manualChannel(name, link);
  assert(typeof result !== 'string');
  return result;
}

test('channels need only a name and share viewer preferences, decisions and backup storage', () => {
  const first = channel('  Science   Lab ', '  ');
  assert.equal(first.title, 'Science Lab');
  assert.equal(first.channelUrl, undefined);
  const second = channel('Space', '@Space');
  assert.equal(second.channelUrl, 'https://www.youtube.com/@space');
  assert.equal(watchSeriesId(second), undefined);
  const state = addShow(addShow(emptyHousehold(day), first), second);
  assert.deepEqual(state.shelf[first.id], { preferences: {}, progress: {} });
  state.shelf[second.id] = { preferences: { 1: 'love', 2: 'okay' }, progress: { 1: 'started' } };
  assert.equal(rankedShows(state)[0].show, second);
  const passed = changeDecision(state, { action: 'pass', id: first.id }, day);
  const picked = changeDecision(passed, { action: 'confirm', id: second.id }, day);
  assert.equal(picked.tonight.pick, second.id);
  assert.deepEqual(decodeHousehold(JSON.stringify(picked), day), picked);
  assert.equal(removeShow(picked, second.id).tonight.pick, null);
});

test('duplicate names and equivalent channel links preserve entries, including legacy channels', () => {
  const state = emptyHousehold(day);
  state.shelf['sample-scishow'] = { preferences: { 1: 'love' }, progress: { 2: 'finished' } };
  assert.equal(addShow(state, channel('scishow  KIDS')), state);
  const saved = addShow(state, channel('Nature', '@Earth'));
  assert.equal(addShow(saved, channel('Nature TV', 'https://m.youtube.com/@EARTH/?si=abc')), saved);
  assert.equal(addShow(saved, channel('NATURE')), saved);
  const tv = manualShow('Nature')!;
  assert.equal(shelfShows(addShow(saved, tv)).length, 3);
  assert.equal(shelfShows(addShow(addShow(state, tv), channel('Nature'))).length, 3);
});

test('channel links accept handles and channel paths and discard sharing parameters', () => {
  for (const path of ['channel/UCAbcdefghijklmnopqrstuv', 'c/Science', 'user/Science']) {
    assert.equal(channel('Science', 'youtube.com/' + path + '?si=test').channelUrl,
      'https://www.youtube.com/' + path);
  }
  assert.equal(channel('Café', 'https://youtube.com/@caf%C3%A9').channelUrl, 'https://www.youtube.com/@café');
});

test('invalid names, videos and untrusted links cannot enter through forms or backups', () => {
  for (const name of ['  ', 'x'.repeat(121)]) assert.equal(typeof manualChannel(name), 'string');
  const show = channel('Science');
  const state = addShow(emptyHousehold(day), show);
  for (const link of ['@', '@bad/path', 'javascript:alert(1)', 'https://youtube.com.evil.org/@abc',
    'https://youtube.com/@abc%2Fvideos', 'youtube.com/@bad%', 'https://youtube.com/watch?v=abc',
    'https://youtube.com/shorts/abc', 'https://youtu.be/abc']) {
    assert.equal(typeof manualChannel('Science', link), 'string');
    state.titles[show.id] = { ...show, channelUrl: link };
    assert.equal(decodeHousehold(JSON.stringify(state), day), null);
  }
});
