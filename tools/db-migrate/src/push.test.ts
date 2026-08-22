import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { MIGRATIONS_DIR } from '@trellis/config';
import { callSupabase } from '@trellis/db-drift';
import type * as DbDrift from '@trellis/db-drift';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { pushMigrations, stageMigrations } from './push.js';

/** A target that names nothing real, because no test here reaches a network. */
const TARGET = {
  environment: 'production',
  projectRef: 'abcdefghijklmnopqrst',
  databasePassword: 'notarealpassword',
} as const;

// The one call that would reach a network. Everything else in that module is
// the real thing, because the redaction and the target reader are what these
// tests are asserting about.
vi.mock('@trellis/db-drift', async (importOriginal) => ({
  ...(await importOriginal<typeof DbDrift>()),
  callSupabase: vi.fn(),
}));

const calls = vi.mocked(callSupabase);

afterEach(() => {
  calls.mockReset();
});

describe('stageMigrations', () => {
  it('puts every migration where the Supabase CLI reads them', async () => {
    const workdir = await mkdtemp(path.join(tmpdir(), 'trellis-db-migrate-test-'));
    try {
      await stageMigrations(workdir);
      const staged = await readdir(path.join(workdir, 'supabase', 'migrations'));
      expect(staged.toSorted()).toEqual((await readdir(MIGRATIONS_DIR)).toSorted());
      expect(staged.length).toBeGreaterThan(0);
    } finally {
      await rm(workdir, { recursive: true, force: true });
    }
  });
});

describe('pushMigrations', () => {
  it('asks the CLI to apply the linked project, with the password out of the argument vector', () => {
    calls.mockReturnValue({ status: 0, stdout: '{}', stderr: 'Applying migration 0001_enums.sql' });
    pushMigrations('/tmp/somewhere', TARGET);
    const [args, password] = calls.mock.calls[0] ?? [];
    expect(args).toEqual([
      'db',
      'push',
      '--linked',
      '--workdir',
      '/tmp/somewhere',
      '--output-format',
      'json',
    ]);
    expect(password).toBe(TARGET.databasePassword);
  });

  it('returns the progress the CLI wrote, which is what a person watching wants', () => {
    calls.mockReturnValue({
      status: 0,
      stdout: '{}',
      stderr: 'Applying migration 0001_enums.sql\n',
    });
    expect(pushMigrations('/tmp/somewhere', TARGET)).toBe('Applying migration 0001_enums.sql');
  });

  it('fails the run when the CLI exits non-zero, rather than reporting a push that did not happen', () => {
    calls.mockReturnValue({ status: 1, stdout: '', stderr: 'ERROR: relation already exists' });
    expect(() => pushMigrations('/tmp/somewhere', TARGET)).toThrow(/relation already exists/);
    expect(() => pushMigrations('/tmp/somewhere', TARGET)).toThrow(/abcdefghijklmnopqrst/);
  });

  it('never quotes the password back in what it returns', () => {
    calls.mockReturnValue({
      status: 0,
      stdout: '{}',
      stderr: `connected as postgres:${TARGET.databasePassword}@pooler`,
    });
    expect(pushMigrations('/tmp/somewhere', TARGET)).not.toContain(TARGET.databasePassword);
  });
});
