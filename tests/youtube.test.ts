import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addShow, changeDecision, decodeHousehold, emptyHousehold, linkChannel, manualChannel, manualShow,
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
  assert.deepEqual(rankedShows(state)[0].show, second);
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

test('v2 stores plain manual titles, preserves links through old edits and prunes orphan links', () => {
  const show = channel('River');
  const state = addShow(emptyHousehold(day), show);
  assert.deepEqual(state.titles[show.id], { id: show.id, title: show.title });
  assert.equal(state.youtubeChannels?.[show.id], null);
  state.shelf[show.id] = { preferences: { 2: 'love' }, progress: { 1: 'started' } };
  const picked = changeDecision(state, { action: 'confirm', id: show.id }, day);
  const linked = linkChannel(picked, show.id, '@RiverTV');
  assert(typeof linked !== 'string');
  assert.deepEqual(linked, { ...picked, youtubeChannels: { [show.id]: 'https://www.youtube.com/@rivertv' } });
  const edited = { ...linked, watching: [2] };
  const restored = decodeHousehold(JSON.stringify(edited), day)!;
  assert.deepEqual(restored, edited);
  assert.equal(shelfShows(restored)[0].channelUrl, 'https://www.youtube.com/@rivertv');
  const removed = removeShow(restored, show.id);
  assert.equal(removed.youtubeChannels, undefined);
  assert.deepEqual(decodeHousehold(JSON.stringify({ ...removed, youtubeChannels: linked.youtubeChannels }), day), removed);
});

test('legacy channel links reject collisions and invalid destinations', () => {
  const state = addShow(emptyHousehold(day), channel('River', '@RiverTV'));
  const id = 'sample-scishow';
  state.shelf[id] = { preferences: { 1: 'love' }, progress: { 2: 'finished' } };
  assert.equal(typeof linkChannel(state, id, '@rivertv'), 'string');
  assert.equal(typeof linkChannel(state, id, 'https://example.com'), 'string');
  const linked = linkChannel(state, id, '@SciShowKids');
  assert(typeof linked !== 'string');
  assert.deepEqual(linked.shelf, state.shelf);
  assert.deepEqual(decodeHousehold(JSON.stringify(linked), day), linked);
});

test('inline PR backups keep viewer history across the daily decision reset', () => {
  const show = channel('River', '@RiverTV');
  const state = addShow(emptyHousehold(day), show);
  state.shelf[show.id] = { preferences: { 1: 'love' }, progress: { 2: 'finished' } };
  state.shelf['mock-1'] = { preferences: {}, progress: {} };
  state.tonight = { day, passed: ['mock-1'], pick: show.id };
  const inline = JSON.stringify({ ...state, titles: { [show.id]: show }, youtubeChannels: undefined });
  assert.deepEqual(decodeHousehold(inline, day), state);
  const tomorrow = '2026-12-18';
  assert.deepEqual(decodeHousehold(inline, tomorrow), {
    ...state, tonight: { day: tomorrow, passed: [], pick: null }
  });
});

test('damaged optional metadata never hides valid titles, history or decisions', () => {
  const show = channel('River');
  const other = channel('Sky', '@Sky');
  const state = addShow(addShow(emptyHousehold(day), show), other);
  state.shelf[show.id] = { preferences: { 1: 'love' }, progress: { 2: 'started' } };
  state.shelf['mock-1'] = { preferences: {}, progress: {} };
  state.tonight = { day, passed: ['mock-1'], pick: show.id };
  const restore = (youtubeChannels: unknown) => decodeHousehold(JSON.stringify({ ...state, youtubeChannels }), day);
  const { youtubeChannels, ...base } = state;
  for (const broken of [null, [], 'invalid', 42]) assert.deepEqual(restore(broken), base);
  for (const bad of [false, {}, 'javascript:alert(1)', 'https://youtube.com.evil.org/@abc', 'youtube.com/watch?v=abc']) {
    const restored = restore({ ...youtubeChannels, [show.id]: bad, 'mock-1': other.channelUrl })!;
    assert.deepEqual(restored, state);
    assert.deepEqual(shelfShows(restored).find(item => item.id === show.id), show);
  }
  assert.equal(decodeHousehold(JSON.stringify({ ...state, viewers: [] }), day), null);
});

test('Unicode handles survive save, reload, legacy spelling and duplicate checks', () => {
  const show = channel('River', '@T\u0308');
  assert.equal(show.channelUrl, 'https://www.youtube.com/@\u1e97');
  const saved = addShow(emptyHousehold(day), show);
  const restored = decodeHousehold(JSON.stringify(saved), day)!;
  assert.deepEqual(restored, saved);
  assert.equal(addShow(restored, channel('Other', '@\u1e97')), restored);
  const backup = { ...saved, youtubeChannels: { [show.id]: 'https://www.youtube.com/@t\u0308' } };
  assert.deepEqual(decodeHousehold(JSON.stringify(backup), day), saved);
});
