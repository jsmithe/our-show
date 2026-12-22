import assert from 'node:assert/strict';
import test from 'node:test';
import { tonightTiesPreview } from '../lib/tonight-preview.ts';

test('Tonight alternatives require the exact pilot branch and Preview environment', () => {
  const branch = 'preview/tonight-ties-61-b7a';
  assert.equal(tonightTiesPreview({}), false);
  assert.equal(tonightTiesPreview({ VERCEL_ENV: 'preview' }), false);
  assert.equal(tonightTiesPreview({ VERCEL_GIT_COMMIT_REF: branch }), false);
  assert.equal(tonightTiesPreview({ VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: branch }), false);
  assert.equal(tonightTiesPreview({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: branch + '-other' }), false);
  assert.equal(tonightTiesPreview({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: branch }), true);
});
