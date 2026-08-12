import { describe, expect, it } from 'vitest';

import {
  PRODUCTION_ENV_KEYS,
  PUBLIC_ENV_EXTRA_KEY,
  PUBLIC_ENV_KEYS,
  readPartialPublicEnv,
  readPublicEnv,
} from './env-contract';

/**
 * A plausible environment. Shaped like the real one, with values that are not.
 */
const VALID_ENV = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://example-project.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_notarealkey',
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '1-web.apps.googleusercontent.com',
} as const;

describe('readPublicEnv', () => {
  it('accepts the three values a build needs', () => {
    expect(readPublicEnv(VALID_ENV, 'a test')).toStrictEqual(VALID_ENV);
  });

  it('drops everything it does not declare, so a secret cannot travel with the public values', () => {
    const withSecrets = {
      ...VALID_ENV,
      SUPABASE_SECRET_KEY: 'sb_secret_notarealkey',
      GOOGLE_WEB_CLIENT_SECRET: 'notarealsecret',
      AI_GATEWAY_API_KEY: 'notarealkey',
    };

    const parsed = readPublicEnv(withSecrets, 'a test');

    expect(parsed).toStrictEqual(VALID_ENV);
    expect(Object.keys(parsed)).toStrictEqual(Object.keys(VALID_ENV));
  });

  it('rejects the Supabase secret key pasted where the publishable key belongs', () => {
    expect(() =>
      readPublicEnv(
        { ...VALID_ENV, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_notarealkey' },
        'a test',
      ),
    ).toThrow(/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  });

  it('rejects a Google client id that is not one', () => {
    expect(() =>
      readPublicEnv({ ...VALID_ENV, EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '1-web' }, 'a test'),
    ).toThrow(/EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/);
  });

  it('names where the values came from, so the failing half of the contract is obvious', () => {
    expect(() => readPublicEnv({}, 'the Expo manifest')).toThrow(/the Expo manifest/);
  });

  it('accepts the Android client id once it exists', () => {
    const withAndroid = {
      ...VALID_ENV,
      EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: '1-android.apps.googleusercontent.com',
    };

    expect(readPublicEnv(withAndroid, 'a test')).toStrictEqual(withAndroid);
  });
});

describe('readPartialPublicEnv', () => {
  it('accepts a production half that is only started', () => {
    const started = { EXPO_PUBLIC_SUPABASE_URL: 'https://example-production.supabase.co' };

    expect(readPartialPublicEnv(started, 'a test')).toStrictEqual(started);
  });

  it('accepts nothing at all, because a production project starts empty', () => {
    expect(readPartialPublicEnv({}, 'a test')).toStrictEqual({});
  });

  it('applies the same field rules as the strict reader', () => {
    expect(() =>
      readPartialPublicEnv(
        { EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_notarealkey' },
        'a test',
      ),
    ).toThrow(/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  });

  it('still strips everything it does not declare', () => {
    expect(
      readPartialPublicEnv(
        { ...VALID_ENV, SUPABASE_SECRET_KEY: 'sb_secret_notarealkey' },
        'a test',
      ),
    ).toStrictEqual(VALID_ENV);
  });
});

describe('the shared constants', () => {
  it('lists every declared variable, so the sync to EAS cannot fall behind', () => {
    expect(PUBLIC_ENV_KEYS).toStrictEqual([
      'EXPO_PUBLIC_SUPABASE_URL',
      'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
      'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
      'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID',
    ]);
  });

  it('gives every declared variable a distinct production name', () => {
    expect(PRODUCTION_ENV_KEYS).toStrictEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'PROD_SUPABASE_URL',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'PROD_SUPABASE_PUBLISHABLE_KEY',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'PROD_GOOGLE_WEB_CLIENT_ID',
      EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: 'PROD_GOOGLE_ANDROID_CLIENT_ID',
    });
  });

  it('never names a production value the same as a development one', () => {
    for (const key of PUBLIC_ENV_KEYS) {
      expect(PRODUCTION_ENV_KEYS[key]).not.toBe(key);
    }
  });

  it('names the manifest key both halves agree on', () => {
    expect(PUBLIC_ENV_EXTRA_KEY).toBe('publicEnv');
  });
});
