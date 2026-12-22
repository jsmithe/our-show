// Evaluated by the server page at build time. Only the boolean reaches the client.
export function tonightTiesPreview(env: Record<string, string | undefined> = process.env) {
  return env.VERCEL_ENV === 'preview'
    && env.VERCEL_GIT_COMMIT_REF === 'preview/tonight-ties-61-b7a';
}
