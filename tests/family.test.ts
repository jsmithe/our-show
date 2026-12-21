import assert from 'node:assert/strict';
import { test } from 'node:test';
import { familyPreview } from '../lib/family-preview.ts';
import { createSearchHandler } from '../lib/tmdb.ts';

test('family browsing is limited to one exact preview branch', () => {
  const branch = 'preview/family-browse-38-a6d';
  assert.equal(familyPreview({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: branch }), true);
  assert.equal(familyPreview({ VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: branch }), false);
  assert.equal(familyPreview({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: branch + '-other' }), false);
});

test('one fixed Discover query yields six unique non-flagged series and keeps remakes distinct', async () => {
  const calls: string[] = [];
  const first = { id: 11, name: 'River Kite', first_air_date: '2005-02-01', overview: 'A lost kite.' };
  const browse = createSearchHandler({
    token: () => 'fixture',
    fetcher: async (url, options) => {
      calls.push(String(url));
      assert.ok(options?.signal);
      assert.equal(options.next?.revalidate, 900);
      return Response.json({ results: [
        { id: 8, name: 'Movie', media_type: 'movie' }, { id: 9, name: 'Flagged', adult: true },
        { id: 10, name: '' }, first, first, { ...first, id: 12, first_air_date: '2024-01-01' },
        ...[13, 14, 15, 16, 17].map(id => ({ id, name: 'Show ' + id }))
      ] });
    }
  }, 'family');
  const response = await browse(new Request('http://localhost/api/tv/family?q=ignored&page=2'));
  assert.deepEqual(calls, ['https://api.themoviedb.org/3/discover/tv?with_genres=10762%7C10751&sort_by=vote_count.desc&include_adult=false&language=en-US&page=1']);
  const { results } = await response.json();
  assert.deepEqual(results.map((s: { id: string }) => s.id), [11, 12, 13, 14, 15, 16].map(n => 'tmdb:' + n));
  assert.deepEqual(results.slice(0, 2).map((s: { firstAirYear: string }) => s.firstAirYear), ['2005', '2024']);
  assert.equal(results[0].overview, 'A lost kite.');
});
