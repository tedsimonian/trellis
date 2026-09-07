import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveBuildEnv, resolveProductionEnv } from './build-env';
import { PUBLIC_ENV_KEYS } from './src/env-contract';

/** The real repository root, two directories above this file. */
const REPO_ROOT = path.join(import.meta.dirname, '..', '..');

/** Where `apps/app` sits inside a fake repository, so the `../..` walk lands on the root. */
const APP_DIR_FROM_ROOT = path.join('apps', 'app');

/** A complete development environment, in the shape a `.env` writes it. */
const DEVELOPMENT_LINES = [
  'EXPO_PUBLIC_SUPABASE_URL=https://example-development.supabase.co',
  'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_notarealdevelopmentkey',
  'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1-development-web.apps.googleusercontent.com',
  '',
].join('\n');

/** The same values, as the contract hands them back. */
const DEVELOPMENT_ENV = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://example-development.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_notarealdevelopmentkey',
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '1-development-web.apps.googleusercontent.com',
} as const;

/** Temporary repositories built by the tests, removed afterwards. */
const created: string[] = [];

/**
 * Builds a throwaway repository whose root holds the given environment files.
 *
 * The real functions read a file two directories above the app, so the test has
 * to reproduce that shape rather than point at a file directly. A file whose
 * contents are left out is not written at all, which is how the tests tell
 * "there is no such file" from "the file is there and empty".
 *
 * @param files - Each file name at the repository root, against its contents.
 * @returns The `apps/app` directory inside it.
 */
function repositoryWith(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'trellis-build-env-'));
  created.push(root);
  const appDir = path.join(root, APP_DIR_FROM_ROOT);
  mkdirSync(appDir, { recursive: true });
  for (const [name, contents] of Object.entries(files)) {
    writeFileSync(path.join(root, name), contents, 'utf8');
  }
  return appDir;
}

afterEach(() => {
  vi.unstubAllEnvs();
  for (const root of created.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('resolveBuildEnv', () => {
  it('reads the development values out of .env', () => {
    const appDir = repositoryWith({ '.env': DEVELOPMENT_LINES });

    expect(resolveBuildEnv(appDir, 'a test')).toStrictEqual(DEVELOPMENT_ENV);
  });

  it('lets a shell export win over the file, which is what a developer expects', () => {
    const appDir = repositoryWith({ '.env': DEVELOPMENT_LINES });
    vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://example-exported.supabase.co');

    expect(resolveBuildEnv(appDir, 'a test')).toStrictEqual({
      ...DEVELOPMENT_ENV,
      EXPO_PUBLIC_SUPABASE_URL: 'https://example-exported.supabase.co',
    });
  });

  it('never reads the production file, whatever is missing from the development one', () => {
    const appDir = repositoryWith({
      '.env': 'EXPO_PUBLIC_SUPABASE_URL=https://example-development.supabase.co\n',
      '.env.production': [
        'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_notarealproductionkey',
        'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1-production-web.apps.googleusercontent.com',
        '',
      ].join('\n'),
    });

    // The two values the development file is short of are right there in the
    // next file along. Nothing may cross.
    expect(() => resolveBuildEnv(appDir, 'a test')).toThrow(/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  });
});

describe('resolveProductionEnv', () => {
  it('reads .env.production when it is there', () => {
    const appDir = repositoryWith({
      '.env.production': [
        'EXPO_PUBLIC_SUPABASE_URL=https://example-production.supabase.co',
        'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_notarealproductionkey',
        'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1-production-web.apps.googleusercontent.com',
        '',
      ].join('\n'),
    });

    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'https://example-production.supabase.co',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_notarealproductionkey',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '1-production-web.apps.googleusercontent.com',
    });
  });

  it('never falls back to the development file, whichever value is missing', () => {
    const appDir = repositoryWith({
      '.env': DEVELOPMENT_LINES,
      '.env.production': 'EXPO_PUBLIC_SUPABASE_URL=https://example-production.supabase.co\n',
    });

    // Both files carry the same names now, so this is the whole of the
    // guarantee. The development database address is one file away and the
    // production half is two thirds empty.
    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'https://example-production.supabase.co',
    });
  });

  it('never lets a shell export reach the production environment', () => {
    const appDir = repositoryWith({
      '.env.production': 'EXPO_PUBLIC_SUPABASE_URL=https://example-production.supabase.co\n',
    });
    vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://example-development.supabase.co');
    vi.stubEnv('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_notarealdevelopmentkey');

    // The crossover case. A developer with the development values exported for
    // local work must not be able to poison a push to production.
    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'https://example-production.supabase.co',
    });
  });

  it('reads the real environment when there is no production file, which is the EAS worker', () => {
    const appDir = repositoryWith({ '.env': DEVELOPMENT_LINES });
    vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://example-eas.supabase.co');

    // No repository on an EAS worker, so there is no file for the value to be
    // crossed with and the EAS environment variable is the only source.
    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'https://example-eas.supabase.co',
    });
  });

  it('carries nothing at all when the production half has not been started', () => {
    const appDir = repositoryWith({ '.env.production': '' });

    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({});
  });

  it('leaves the secrets in the same file behind', () => {
    const appDir = repositoryWith({
      '.env.production': [
        'EXPO_PUBLIC_SUPABASE_URL=https://example-production.supabase.co',
        'SUPABASE_SECRET_KEY=sb_secret_notarealkey',
        'SUPABASE_DB_PASSWORD=notarealpassword',
        '',
      ].join('\n'),
    });

    expect(resolveProductionEnv(appDir, 'a test')).toStrictEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'https://example-production.supabase.co',
    });
  });

  it('rejects a production value that is recorded but wrong', () => {
    const appDir = repositoryWith({
      '.env.production': 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_secret_notarealkey\n',
    });

    expect(() => resolveProductionEnv(appDir, 'a test')).toThrow(
      /EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
    );
  });
});

describe('the shipped .env.example', () => {
  it('is a working .env, so a fresh checkout can copy it and start the app', () => {
    // Literally `cp .env.example .env`, put through the reader `app.config.ts`
    // calls at build time. Anything the file gets wrong fails here rather than
    // on the developer who copied it.
    const appDir = repositoryWith({
      '.env': readFileSync(path.join(REPO_ROOT, '.env.example'), 'utf8'),
    });
    // The file has to be the only source, or this measures the machine instead.
    // A developer with a real `EXPO_PUBLIC_POSTHOG_KEY` exported would otherwise
    // read a broken file as green, because `resolveBuildEnv` lays the real
    // environment over the file. The names come off the contract rather than
    // being listed, so a value added to it is covered on the day it lands.
    for (const key of PUBLIC_ENV_KEYS) {
      vi.stubEnv(key, undefined);
    }

    const parsed = resolveBuildEnv(appDir, 'the shipped .env.example');

    // Something real came back, so the file was read rather than skipped.
    expect(parsed.EXPO_PUBLIC_SUPABASE_URL).toBeTruthy();
    // The two the file has no value for are absent rather than empty. An empty
    // value is present-and-malformed to an optional field, so writing
    // `EXPO_PUBLIC_POSTHOG_KEY=` refuses the whole environment and the dev
    // server never listens. AGENTS.md, "The app's environment": a value that has
    // not been recorded yet is commented out rather than left empty.
    expect(parsed).not.toHaveProperty('EXPO_PUBLIC_POSTHOG_KEY');
    expect(parsed).not.toHaveProperty('EXPO_PUBLIC_POSTHOG_HOST');
  });
});
