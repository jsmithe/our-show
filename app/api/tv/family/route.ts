import { familyPreview } from '../../../../lib/family-preview';
import { createSearchHandler, tmdbClientKey } from '../../../../lib/tmdb';

const family = createSearchHandler({
  token: () => process.env.TMDB_READ_ACCESS_TOKEN,
  clientKey: tmdbClientKey
}, 'family');

export async function GET(request: Request) {
  if (!familyPreview()) return new Response(null, { status: 404 });
  return family(request);
}
