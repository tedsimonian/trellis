import { describe, expect, it } from 'vitest';

import { parseMigrationList, redact } from './supabase-cli.js';

/**
 * What the CLI printed for the development project on 19 August 2026, cut to
 * three rows. Recorded from a real run rather than written by hand, because the
 * whole worth of this parser is that it reads what the CLI really prints.
 */
const LISTED = JSON.stringify({
  migrations: [
    { local: '', remote: '0001', time: '0001' },
    { local: '', remote: '0002', time: '0002' },
    { local: '', remote: '0003', time: '0003' },
  ],
  message: 'Migrations listed',
});

/** What the CLI printed for the same project with a wrong password, cut to its two fields. */
const REFUSED = JSON.stringify({
  _tag: 'Error',
  error: {
    code: 'LegacyDbConnectError',
    message: 'failed to connect to postgres: password authentication failed',
    suggestion: 'Connect to your database by setting the env var correctly: SUPABASE_DB_PASSWORD',
  },
});

describe('parseMigrationList', () => {
  it('reads the versions a project reported', () => {
    expect(parseMigrationList(LISTED)).toEqual(['0001', '0002', '0003']);
  });

  it('reads a project with nothing applied as an empty list, which is a real answer', () => {
    expect(
      parseMigrationList(JSON.stringify({ migrations: [], message: 'Migrations listed' })),
    ).toEqual([]);
  });

  it('never counts a row the project has not applied', () => {
    const listed = JSON.stringify({ migrations: [{ remote: '' }, { remote: '0004' }] });
    expect(parseMigrationList(listed)).toEqual(['0004']);
  });

  it('throws on a refusal rather than reading it as a project with nothing applied', () => {
    expect(() => parseMigrationList(REFUSED)).toThrow(/password authentication failed/);
  });

  it("carries the CLI's own suggestion through, because it names the fix", () => {
    expect(() => parseMigrationList(REFUSED)).toThrow(/SUPABASE_DB_PASSWORD/);
  });

  it('says so plainly when the output is not JSON at all', () => {
    expect(() => parseMigrationList('Killed')).toThrow(/printed nothing this command could read/);
  });

  it('says so plainly when the output is JSON in an unknown shape', () => {
    expect(() => parseMigrationList('{"something":"else"}')).toThrow(
      /shape this command does not know/,
    );
  });
});

describe('redact', () => {
  it('takes every occurrence of the secret out', () => {
    expect(redact('host=a pw=hunter2 retry pw=hunter2', 'hunter2')).toBe(
      'host=a pw=<redacted> retry pw=<redacted>',
    );
  });

  it('leaves text alone when there is no secret to take out', () => {
    expect(redact('nothing to hide', '')).toBe('nothing to hide');
  });
});
