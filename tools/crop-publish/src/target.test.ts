import { describe, expect, it } from 'vitest';

import { checkPublishTarget } from './target.js';

/** A well-formed development environment, which each case below breaks one way. */
const GOOD = {
  SUPABASE_PROJECT_REF: 'abcdefghijklmnopqrst',
  SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_notarealkey',
};

describe('checkPublishTarget', () => {
  it('accepts an environment whose three values agree', () => {
    expect(checkPublishTarget(GOOD)).toEqual({
      projectRef: 'abcdefghijklmnopqrst',
      url: 'https://abcdefghijklmnopqrst.supabase.co',
      secretKey: 'sb_secret_notarealkey',
    });
  });

  it('refuses an address that names a different project from the reference', () => {
    expect(() =>
      checkPublishTarget({ ...GOOD, SUPABASE_URL: 'https://zzzzzzzzzzzzzzzzzzzz.supabase.co' }),
    ).toThrow(/name different projects/);
  });

  it('refuses the publishable key, which cannot write to the crop tables', () => {
    expect(() =>
      checkPublishTarget({ ...GOOD, SUPABASE_SECRET_KEY: 'sb_publishable_notarealkey' }),
    ).toThrow(/secret key/);
  });

  it('refuses a project reference that is not one', () => {
    expect(() => checkPublishTarget({ ...GOOD, SUPABASE_PROJECT_REF: 'nope' })).toThrow(
      /twenty lower-case letters/,
    );
  });

  it('refuses a run whose caller expected a different project', () => {
    expect(() => checkPublishTarget(GOOD, 'zzzzzzzzzzzzzzzzzzzz')).toThrow(/Refusing to publish/);
  });

  it('reads no production value, whatever the production half of the file holds', () => {
    const withProduction = {
      ...GOOD,
      PROD_SUPABASE_PROJECT_REF: 'zzzzzzzzzzzzzzzzzzzz',
      PROD_SUPABASE_URL: 'https://zzzzzzzzzzzzzzzzzzzz.supabase.co',
      PROD_SUPABASE_SECRET_KEY: 'sb_secret_productionkey',
    };
    expect(checkPublishTarget(withProduction).projectRef).toBe('abcdefghijklmnopqrst');
  });
});
