// One isolated research build. Public TV metadata only, no app route or output files.
if (process.env.VERCEL_ENV !== 'preview' ||
    process.env.VERCEL_GIT_COMMIT_REF !== 'research/discover38-727ce') process.exit(0);
const report = result => console.log('DISC38 ' + JSON.stringify(result));
if (!process.env.TMDB_READ_ACCESS_TOKEN) {
  report({ status: 'unavailable' });
  process.exit(0);
}

const text = (value, n) => typeof value === 'string'
  ? value.replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, n) : '';
for (const [genres, sort] of [
  ['10762', 'popularity.desc'], ['10751', 'popularity.desc'],
  ['10762|10751', 'popularity.desc'], ['10762|10751', 'vote_count.desc']
]) {
  const query = new URLSearchParams({
    with_genres: genres, sort_by: sort, include_adult: 'false', page: '1', language: 'en-US'
  });
  const start = Date.now();
  try {
    const response = await fetch('https://api.themoviedb.org/3/discover/tv?' + query, {
      headers: { Authorization: 'Bearer ' + process.env.TMDB_READ_ACCESS_TOKEN },
      redirect: 'error', signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) {
      report({ genres, sort, status: response.status });
      break;
    }
    const { results } = await response.json();
    if (!Array.isArray(results)) throw new Error();
    const unique = new Map();
    for (const item of results) {
      const id = item?.id;
      if (!Number.isSafeInteger(id) || id < 1 || unique.has(id) || item.adult === true ||
          !text(item.name, 80) || (item.media_type && item.media_type !== 'tv')) continue;
      const tags = Array.isArray(item.genre_ids) ? item.genre_ids.filter(Number.isSafeInteger) : [];
      unique.set(id, {
        id, name: text(item.name, 80), year: /^\d{4}-/.test(item.first_air_date) ? item.first_air_date.slice(0,4) : null,
        poster: !!text(item.poster_path, 10), language: text(item.original_language, 6),
        tags, premise: text(item.overview, 125)
      });
    }
    report({ genres, sort, status: response.status, ms: Date.now() - start, eligible: unique.size });
    for (const item of [...unique.values()].slice(0, 6)) report({ genres, sort, item });
  } catch {
    report({ genres, sort, status: 'failed' });
    break;
  }
}
