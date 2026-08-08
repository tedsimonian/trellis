import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { resolveProductionEnv } from './build-env';

/** Where `apps/app` sits inside a fake repository, so the `../..` walk lands on the root. */
const APP_DIR_FROM_ROOT = path.join('apps', 'app');

/** Temporary repositories built by the tests, removed afterwards. */
const created: string[] = [];

/**
 * Builds a throwaway repository whose root holds the given `.env`.
 *
 * The real function reads the file two directories above the app, so the test
 * has to reproduce that shape rather than point at a file directly.
 *
 * @param contents - The `.env` to write.
 * @returns The `apps/app` directory inside it.
 */
function repositoryWithEnv(contents: string): string {
  const root = mkdtempSync(path.join(tmpdir(), 'trellis-build-env-'));
  created.push(root);
  const appDir = path.join(root, APP_DIR_FROM_ROOT);
  mkdirSync(appDir, { recursive: true });
  writeFileSync(path.join(root, '.env'), contents, 'utf8');
  return appDir;
}

afterEach(() => {
  for (const root of created.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('resolveProductionEnv', () => {
  it('reads the PROD_ names and nothing else', () => {
    const appDir = repositoryWithEnv(
      [
        'PROD_SUPABASE_URL=https://example-production.supabase.co',
        'PROD_SUPABASE_PUBLISHABLE_KEY=sb_publishable_notarealproductionkey',
        'PROD_GOOGLE_WEB_CLIENT_ID=1-production-web.apps.googleusercontent.com',
        '',
      ].join('\n'),
    );

    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'https://example-production.supabase.co',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_notarealproductionkey',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '1-production-web.apps.googleusercontent.com',
    });
  });

  it('never falls back to a development value, whichever one is missing', () => {
    const appDir = repositoryWithEnv(
      [
        'EXPO_PUBLIC_SUPABASE_URL=https://example-development.supabase.co',
        'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_notarealdevelopmentkey',
        'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1-development-web.apps.googleusercontent.com',
        'PROD_SUPABASE_URL=https://example-production.supabase.co',
        '',
      ].join('\n'),
    );

    // The development database address is right there in the same file, and the
    // production half is three quarters empty. Nothing may cross.
    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'https://example-production.supabase.co',
    });
  });

  it('carries nothing at all when the production half has not been started', () => {
    const appDir = repositoryWithEnv(
      'EXPO_PUBLIC_SUPABASE_URL=https://example-development.supabase.co\n',
    );

    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({});
  });

  it('leaves the secrets in the same file behind', () => {
    const appDir = repositoryWithEnv(
      [
        'PROD_SUPABASE_URL=https://example-production.supabase.co',
        'PROD_SUPABASE_SECRET_KEY=sb_secret_notarealkey',
        'PROD_SUPABASE_DB_PASSWORD=notarealpassword',
        '',
      ].join('\n'),
    );

    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'https://example-production.supabase.co',
    });
  });

  it('rejects a production value that is recorded but wrong', () => {
    const appDir = repositoryWithEnv('PROD_SUPABASE_PUBLISHABLE_KEY=sb_secret_notarealkey\n');

    expect(() => resolveProductionEnv(appDir, 'a test')).toThrow(
      /EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
    );
  });
});
