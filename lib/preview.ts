// Both entry points run on the server. Only a boolean reaches the browser.
export function moreLikePreview(env: Record<string, string | undefined> = process.env) {
  return env.VERCEL_ENV === 'preview'
    && env.VERCEL_GIT_COMMIT_REF === 'preview/more-like-25-c41';
}
