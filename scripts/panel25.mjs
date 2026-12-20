// Disposable research build only. No endpoint, output files or household input.
if (process.env.VERCEL_ENV !== 'preview' ||
    process.env.VERCEL_GIT_COMMIT_REF !== 'research/tv25-41c89b') process.exit(0);

const seeds = [82456, 246, 82452, 40075, 33880, 95599, 65334, 60572];
const saved = new Set([82728, 69926, 65047, 40050, 57532, 107113]);
const report = result => console.log('PANEL25 ' + JSON.stringify(result));
if (!process.env.TMDB_READ_ACCESS_TOKEN) {
  report({ status: 'unavailable' });
  process.exit(0);
}

for (const [i, seed] of seeds.entries()) {
  const methods = ['recommendations', 'similar'];
  if (i % 2) methods.reverse();
  for (const method of methods) {
    const start = Date.now();
    const base = { seed, method };
    try {
      const response = await fetch('https://api.themoviedb.org/3/tv/' + seed + '/' + method + '?language=en-US&page=1', {
        headers: { Authorization: 'Bearer ' + process.env.TMDB_READ_ACCESS_TOKEN },
        redirect: 'error', signal: AbortSignal.timeout(6000)
      });
      if (!response.ok) {
        report({ ...base, status: response.status, ms: Date.now() - start });
        process.exit(0);
      }
      const { results } = await response.json();
      const ms = Date.now() - start;
      if (!Array.isArray(results)) throw new Error();
      const unique = new Map();
      for (const item of results) {
        const id = item?.id;
        if (!Number.isSafeInteger(id) || id <= 0 || id === seed || saved.has(id) || unique.has(id) ||
            item.adult === true || (item.media_type && item.media_type !== 'tv') ||
            typeof item.name !== 'string' || !item.name.trim()) continue;
        const title = item.name.replace(/[\p{C}\p{Z}]/gu, ' ').slice(0, 72);
        const year = /^\d{4}-/.test(item.first_air_date) ? item.first_air_date.slice(0, 4) : null;
        unique.set(id, [id, title, year, !!item.poster_path]);
      }
      report({ ...base, status: response.status, ms, eligible: unique.size,
        rejected: results.length - unique.size, top: [...unique.values()].slice(0, 6) });
    } catch {
      report({ ...base, status: 'failed', ms: Date.now() - start });
      process.exit(0);
    }
  }
}
