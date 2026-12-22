import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moreLikePreview } from '../lib/preview.ts';
import { addShow, emptyHousehold, rankedShows } from '../lib/household.ts';
import { unsavedMatches } from '../lib/related.ts';
import { createSearchHandler } from '../lib/tmdb.ts';

const request = (id: string) => new Request('http://localhost/api/tv/related?id=' + id);
const page = [
  { id: 82728, name: 'Seed' }, { id: 1, name: 'Saved' }, { id: 2, name: 'Flagged', adult: true },
  { id: 3, name: 'Film', media_type: 'movie' }, { id: -1, name: 'Malformed' },
  { id: 4, name: 'Remake', first_air_date: '2005-01-01' },
  { id: 4, name: 'Duplicate' }, { id: 5, name: 'Remake', first_air_date: '2024-01-01' },
  ...[6, 7, 8, 9, 10].map(id => ({ id, name: 'Example ' + id }))
];

test('recommendations uses one bounded page and keeps the first six eligible shows in order', async () => {
  const calls: string[] = [];
  const get = createSearchHandler({
    token: () => 'fixture',
    fetcher: async (url, init) => {
      calls.push(String(url));
      assert.ok(init?.signal);
      return Response.json({ results: page });
    }
  }, 'recommendations');
  assert.equal((await get(request('0'))).status, 400);
  assert.equal((await get(request('1/other'))).status, 400);
  const response = await get(request('82728'));
  assert.deepEqual(calls, ['https://api.themoviedb.org/3/tv/82728/recommendations?language=en-US&page=1']);
  const state = addShow(emptyHousehold(), { id: 'tmdb:1', title: 'Saved' });
  const before = structuredClone(state);
  const matches = unsavedMatches(state, (await response.json()).results);
  assert.deepEqual(matches.map(s => s.id), [4, 5, 6, 7, 8, 9].map(n => 'tmdb:' + n));
  assert.deepEqual(matches.slice(0, 2).map(s => [s.title, s.firstAirYear]), [['Remake', '2005'], ['Remake', '2024']]);
  assert.deepEqual(state, before);
  assert.deepEqual(rankedShows(state), rankedShows(before));
});

test('related lookup has no automatic fallback request on missing token, error or empty page', async () => {
  let calls = 0;
  const get = createSearchHandler({ token: () => 'fixture', fetcher: async () =>
    ++calls === 1 ? new Response(null, { status: 429 }) : Response.json({ results: [] })
  }, 'recommendations');
  assert.equal((await createSearchHandler({ token: () => undefined }, 'recommendations')(request('1'))).status, 503);
  assert.equal((await get(request('1'))).status, 429);
  assert.equal(calls, 1);
  assert.deepEqual(await (await get(request('1'))).json(), { results: [] });
  assert.equal(calls, 2);
});

test('only the exact preview branch enables related TV', () => {
  const branch = 'preview/more-like-25-c41';
  assert.equal(moreLikePreview({ VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: branch }), false);
  assert.equal(moreLikePreview({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: branch }), true);
  assert.equal(moreLikePreview({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: branch + '-other' }), false);
});
