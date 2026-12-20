// Only a boolean crosses the server/client boundary.
export function familyPreview(env: Record<string, string | undefined> = process.env) {
  return env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'preview/family-browse-38-a6d';
}
