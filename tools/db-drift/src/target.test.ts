import { describe, expect, it } from 'vitest';

import { readDriftTarget } from './target.js';

/** A well-formed environment file, which each case below breaks one way. */
const GOOD = {
  SUPABASE_PROJECT_REF: 'abcdefghijklmnopqrst',
  SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  EXPO_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  SUPABASE_DB_PASSWORD: 'notarealpassword',
};

describe('readDriftTarget', () => {
  it('reads a file whose names agree', () => {
    expect(readDriftTarget('development', GOOD)).toEqual({
      environment: 'development',
      projectRef: 'abcdefghijklmnopqrst',
      databasePassword: 'notarealpassword',
    });
  });

  it('answers nothing when the file records no project at all', () => {
    expect(readDriftTarget('production', {})).toBeNull();
  });

  it('answers nothing when the reference is present and empty, which is a file not filled in', () => {
    expect(readDriftTarget('production', { SUPABASE_PROJECT_REF: '' })).toBeNull();
  });

  it('refuses a reference that is not one, naming the file to go and fix', () => {
    expect(() => readDriftTarget('production', { ...GOOD, SUPABASE_PROJECT_REF: 'nope' })).toThrow(
      /\.env\.production must be a Supabase project reference/,
    );
  });

  it('refuses a file that names a project and no password', () => {
    expect(() =>
      readDriftTarget('development', { ...GOOD, SUPABASE_DB_PASSWORD: undefined }),
    ).toThrow(/SUPABASE_DB_PASSWORD in \.env is empty/);
  });

  it('never quotes the password back in the message it refuses with', () => {
    const attempt = (): unknown => readDriftTarget('development', { ...GOOD, SUPABASE_URL: 'no' });
    expect(attempt).toThrow(/disagrees with itself/);
    expect(attempt).not.toThrow(/notarealpassword/);
  });

  it('refuses when the server-side address names a different project from the reference', () => {
    expect(() =>
      readDriftTarget('development', {
        ...GOOD,
        SUPABASE_URL: 'https://zzzzzzzzzzzzzzzzzzzz.supabase.co',
      }),
    ).toThrow(/SUPABASE_URL is https:\/\/zzzzzzzzzzzzzzzzzzzz\.supabase\.co/);
  });

  it('refuses when the address the app ships with names a different project', () => {
    expect(() =>
      readDriftTarget('development', {
        ...GOOD,
        EXPO_PUBLIC_SUPABASE_URL: 'https://zzzzzzzzzzzzzzzzzzzz.supabase.co',
      }),
    ).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
  });

  it('accepts a file that carries no address at all, because it needs none', () => {
    expect(
      readDriftTarget('development', {
        SUPABASE_PROJECT_REF: GOOD.SUPABASE_PROJECT_REF,
        SUPABASE_DB_PASSWORD: GOOD.SUPABASE_DB_PASSWORD,
      }),
    ).not.toBeNull();
  });
});
