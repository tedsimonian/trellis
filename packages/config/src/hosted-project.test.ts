import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  askWhetherProjectAnswers,
  existenceFromLookupFailure,
  projectAddress,
  projectHostname,
  projectRefIn,
  refuseAProjectThatIsGone,
  type LookUpHost,
} from './hosted-project.js';

/** A well-formed project reference, which is twenty lower-case letters. */
const REF = 'abcdefghijklmnopqrst';

/** A lookup that says the name is there. */
const FOUND: LookUpHost = () => Promise.resolve(['203.0.113.1']);

/**
 * A lookup that fails the way a resolver does, carrying a code.
 *
 * @param code - The resolver code to reject with.
 * @returns A lookup that rejects with it.
 */
function failingWith(code: string): LookUpHost {
  return () => Promise.reject(Object.assign(new Error(`queryA ${code} host`), { code }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('projectRefIn', () => {
  it('reads the reference out of a project address', () => {
    expect(projectRefIn(projectAddress(REF))).toBe(REF);
    expect(projectHostname(REF)).toBe(`${REF}.supabase.co`);
  });

  it('answers nothing for an address that names no project', () => {
    expect(projectRefIn('https://example.com')).toBeNull();
    expect(projectRefIn('https://supabase.co')).toBeNull();
    expect(projectRefIn('https://TOOSHORT.supabase.co')).toBeNull();
    expect(projectRefIn('not an address at all')).toBeNull();
  });
});

describe('existenceFromLookupFailure', () => {
  it('takes NXDOMAIN as proof the project is gone', () => {
    expect(
      existenceFromLookupFailure(Object.assign(new Error('x'), { code: 'ENOTFOUND' })),
    ).toEqual({ kind: 'gone' });
  });

  /**
   * Every other way a lookup ends, and none of them is proof of anything.
   *
   * This list is the guard on the guard. A resolver that timed out, refused the
   * connection, served a failure, answered with no address or was cancelled has
   * said nothing about whether the project is there, and neither has an error
   * carrying no code at all. Anything moved out of this list and into the proof
   * branch above would start locking a developer with no network out of their
   * own tooling, which is the failure the whole check is written around.
   */
  const CANNOT_TELL = [
    'EAI_AGAIN',
    'ETIMEOUT',
    'ETIMEDOUT',
    'ECONNREFUSED',
    'ESERVFAIL',
    'EREFUSED',
    'ENODATA',
    'ECANCELLED',
    'EBADRESP',
    'ENOTIMP',
    'ENOMEM',
    'EFORMERR',
  ];

  it.each(CANNOT_TELL)('cannot tell from %s, which is not an answer about the project', (code) => {
    const failure = Object.assign(new Error(`queryA ${code}`), { code });
    expect(existenceFromLookupFailure(failure).kind).toBe('cannot-tell');
  });

  it('cannot tell from a failure carrying no code at all', () => {
    expect(existenceFromLookupFailure(new Error('the check itself broke')).kind).toBe(
      'cannot-tell',
    );
    expect(existenceFromLookupFailure('not even an error').kind).toBe('cannot-tell');
  });

  it('carries the reason, so a warning can say what happened', () => {
    const existence = existenceFromLookupFailure(
      Object.assign(new Error('queryA ETIMEOUT host'), { code: 'ETIMEOUT' }),
    );
    expect(existence).toEqual({ kind: 'cannot-tell', reason: 'queryA ETIMEOUT host' });
  });
});

describe('askWhetherProjectAnswers', () => {
  it('asks about the project reference as a hostname', async () => {
    const lookUp = vi.fn(FOUND);

    await expect(askWhetherProjectAnswers(REF, lookUp)).resolves.toEqual({ kind: 'answers' });

    expect(lookUp.mock.calls).toStrictEqual([[`${REF}.supabase.co`]]);
  });

  it('answers gone where the name server says the name is not there', async () => {
    await expect(askWhetherProjectAnswers(REF, failingWith('ENOTFOUND'))).resolves.toEqual({
      kind: 'gone',
    });
  });

  it('answers cannot-tell where the lookup itself did not land', async () => {
    const existence = await askWhetherProjectAnswers(REF, failingWith('EAI_AGAIN'));
    expect(existence.kind).toBe('cannot-tell');
  });
});

describe('refuseAProjectThatIsGone', () => {
  it('says nothing about a project that is there', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await expect(refuseAProjectThatIsGone(REF, '.env', FOUND)).resolves.toBeUndefined();

    expect(warn).not.toHaveBeenCalled();
  });

  it('refuses a project a name server says is not there, naming it and the file', async () => {
    await expect(
      refuseAProjectThatIsGone(REF, '.env.production', failingWith('ENOTFOUND')),
    ).rejects.toThrow(new RegExp(`${REF}[\\s\\S]*\\.env\\.production`));
  });

  it('carries on with a warning where the lookup could not be made', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await expect(
      refuseAProjectThatIsGone(REF, '.env.production', failingWith('EAI_AGAIN')),
    ).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('not proof a project is gone');
  });

  /**
   * The two failures side by side, which is the pair that has to stay two.
   *
   * A refusal and a warning look alike from a distance and are opposite
   * answers: one stops the command and one lets it through. Holding them in one
   * test is what fails the day somebody folds the three answers into two,
   * whichever way round they fold them.
   */
  it('refuses on proof of absence and never on absence of proof', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const refused = await refuseAProjectThatIsGone(REF, '.env', failingWith('ENOTFOUND')).then(
      () => 'proceeded',
      () => 'refused',
    );
    const unreachable = await refuseAProjectThatIsGone(REF, '.env', failingWith('ETIMEOUT')).then(
      () => 'proceeded',
      () => 'refused',
    );

    expect([refused, unreachable]).toStrictEqual(['refused', 'proceeded']);
  });
});
