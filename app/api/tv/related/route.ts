import { moreLikePreview } from '../../../../lib/preview';
import { createSearchHandler, tmdbClientKey } from '../../../../lib/tmdb';

const recommendations = createSearchHandler({
  token: () => process.env.TMDB_READ_ACCESS_TOKEN,
  clientKey: tmdbClientKey
}, 'recommendations');

export async function GET(request: Request) {
  if (!moreLikePreview()) return new Response(null, { status: 404 });
  return recommendations(request);
}
