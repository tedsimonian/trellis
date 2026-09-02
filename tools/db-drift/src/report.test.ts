import { describe, expect, it } from 'vitest';

import { compareMigrations, type DriftVerdict } from './drift.js';
import {
  formatRepositoryLine,
  formatResult,
  formatSummary,
  isFailure,
  schemaIsBehind,
  type EnvironmentResult,
  type RewrittenAnswer,
  type SchemaAnswer,
} from './report.js';

import type { SchemaGap } from '@trellis/db';

import type { RepositoryMigration } from './migrations.js';

/** Two migrations, standing in for the repository's own. */
const REPOSITORY: readonly RepositoryMigration[] = [
  { version: '0001', file: '0001_one.sql' },
  { version: '0002', file: '0002_two.sql' },
];

/** How many facts the migrations state, in these tests. A real run states over a thousand. */
const STATED_FACTS = 3;

/** A project whose schema holds everything the migrations state. */
const SCHEMA_WHOLE: SchemaAnswer = {
  kind: 'compared',
  comparison: { statedCount: STATED_FACTS, behind: [], different: [], restricting: [] },
  rewritten: { kind: 'read', migrations: [] },
};

/** One applied migration whose file has been rewritten since. */
const REWRITTEN: RewrittenAnswer = {
  kind: 'read',
  migrations: [
    { file: '0001_enums.sql', neverRan: ['create type late_sowing_habit'], noLongerInTheFile: [] },
  ],
};

/**
 * The one gap on the development project that no migration can ever close.
 *
 * Two `plant_archetype` labels were appended by hand on 13 August 2026 where the
 * catalogue places them in the middle, and `ALTER TYPE ... ADD VALUE` moves
 * nothing that has shipped. It is the state that project is left in the moment
 * the pending migrations are applied, so it is the ordinary case here.
 */
const MISORDERED_LABELS: SchemaGap = {
  aspect: 'enum label order',
  lacking: ['enum plant_archetype in order: root, tuber, tree'],
};

/** A project whose schema is level and which restricts one table the migrations never do. */
const SCHEMA_RESTRICTS: SchemaAnswer = {
  kind: 'compared',
  comparison: {
    statedCount: STATED_FACTS,
    behind: [],
    different: [],
    restricting: [
      { aspect: 'row level security', extra: ['row level security is on for climate_cells'] },
    ],
  },
  rewritten: { kind: 'read', migrations: [] },
};

/** A project lacking nothing a migration could add, and holding that one gap. */
const SCHEMA_DIFFERS: SchemaAnswer = {
  kind: 'compared',
  comparison: {
    statedCount: STATED_FACTS,
    behind: [],
    different: [MISORDERED_LABELS],
    restricting: [],
  },
  rewritten: REWRITTEN,
};

/**
 * A project whose ledger is level and whose schema is not.
 *
 * This is the state the development project was really in on 22 August 2026, and
 * the whole reason the schema half of this check exists.
 */
const SCHEMA_BEHIND: SchemaAnswer = {
  kind: 'compared',
  comparison: {
    statedCount: STATED_FACTS,
    behind: [{ aspect: 'enum label', lacking: ['enum late_sowing_habit holds none'] }],
    different: [],
    restricting: [],
  },
  rewritten: REWRITTEN,
};

/** The same project, where the record that would explain the gap could not be read. */
const SCHEMA_BEHIND_UNEXPLAINED: SchemaAnswer = {
  ...SCHEMA_BEHIND,
  rewritten: {
    kind: 'could-not-be-read',
    reason: 'permission denied for schema supabase_migrations',
  },
};

/**
 * One checked environment.
 *
 * @param verdict - What the ledger comparison came to.
 * @param schema - What asking the project about its schema came to.
 * @returns The result a report is written from.
 */
function checked(verdict: DriftVerdict, schema: SchemaAnswer = SCHEMA_WHOLE): EnvironmentResult {
  return { kind: 'checked', verdict, schema };
}

/** A development project holding both of them. */
const LEVEL: EnvironmentResult = checked(
  compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
);

/** A production project holding neither, which is what production really held on 19 August 2026. */
const BEHIND: EnvironmentResult = checked(
  compareMigrations('production', 'zzzzzzzzzzzzzzzzzzzz', REPOSITORY, []),
);

/**
 * A production project a name server says is not there.
 *
 * The state `.env.production` was really in on 1 September 2026, once the
 * project it names had been deleted.
 */
const GONE: EnvironmentResult = {
  kind: 'gone',
  environment: 'production',
  projectRef: 'zzzzzzzzzzzzzzzzzzzz',
};

describe('formatRepositoryLine', () => {
  it('names the count and the newest migration', () => {
    expect(formatRepositoryLine(REPOSITORY)).toBe(
      'The repository holds 2 migrations, up to 0002_two.sql.',
    );
  });
});

describe('formatResult', () => {
  it('says a level project shortly, because there is nothing to act on', () => {
    expect(formatResult(LEVEL)).toBe(
      'development (abcdefghijklmnopqrst): level. 2 migrations were applied.\n  Its schema holds every one of the 3 facts the migrations state.',
    );
  });

  it('names every file a project behind the repository is missing', () => {
    const lines = formatResult(BEHIND);
    expect(lines).toMatch(/production \(zzzzzzzzzzzzzzzzzzzz\): BEHIND\./);
    expect(lines).toContain('2 migrations were never applied to it');
    expect(lines).toContain('0001_one.sql');
    expect(lines).toContain('0002_two.sql');
  });

  it('counts one missing migration in the singular, because 1 migrations is a sentence nobody trusts', () => {
    const one = checked(
      compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001']),
    );
    expect(formatResult(one)).toContain('1 migration was never applied to it');
  });

  it('reports a version the repository does not hold', () => {
    const ahead = checked(
      compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, [
        '0001',
        '0002',
        '0003',
      ]),
    );
    expect(formatResult(ahead)).toMatch(/does not hold: 0003/);
  });

  it('says out loud that an environment was not checked, rather than passing over it', () => {
    const skipped: EnvironmentResult = { kind: 'not-recorded', environment: 'production' };
    expect(formatResult(skipped)).toMatch(/not checked/);
    expect(formatResult(skipped)).toMatch(/\.env\.production/);
  });

  it('says out loud that a recorded project could not be asked', () => {
    const unreachable: EnvironmentResult = {
      kind: 'unreachable',
      environment: 'production',
      projectRef: 'zzzzzzzzzzzzzzzzzzzz',
      reason: 'password authentication failed',
    };
    expect(formatResult(unreachable)).toMatch(/could not be asked/);
    expect(formatResult(unreachable)).toMatch(/password authentication failed/);
  });

  it('names the project and the file that names it, for a project that is not there', () => {
    const lines = formatResult(GONE);
    expect(lines).toMatch(/not there/);
    expect(lines).toContain('zzzzzzzzzzzzzzzzzzzz');
    expect(lines).toContain('.env.production');
  });

  it('does not say a project that is not there could not be asked', () => {
    // The two are different claims and the weaker one may not be said in the
    // stronger one's words: being unreachable invites another try, and there is
    // nothing here to try again.
    expect(formatResult(GONE)).not.toMatch(/could not be asked/);
  });
});

describe('formatResult, on the schema', () => {
  it('names what a project lacks, and the rewritten migration it came from', () => {
    const lines = formatResult(
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
        SCHEMA_BEHIND,
      ),
    );
    expect(lines).toContain('level');
    expect(lines).toContain('Its schema lacks 1 of the 3 facts the migrations state');
    expect(lines).toContain('enum late_sowing_habit holds none');
    expect(lines).toContain('0001_enums.sql');
  });

  it('says a rewrite has been caught up, rather than reporting it for ever', () => {
    const lines = formatResult(
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
        { ...SCHEMA_WHOLE, rewritten: REWRITTEN },
      ),
    );
    expect(lines).toContain('has been caught up');
  });

  it('says out loud that the schema was not compared, rather than implying it was', () => {
    const lines = formatResult(
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
        { kind: 'not-asked', reason: 'the CLI wrote no connection address' },
      ),
    );
    expect(lines).toContain('Its schema was not compared');
    expect(lines).toContain('the CLI wrote no connection address');
  });

  it('counts what will not fit rather than printing every fact', () => {
    const many = Array.from({ length: 40 }, (_, index) => `column tasks.c${String(index)}`);
    const lines = formatResult(
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
        {
          kind: 'compared',
          comparison: {
            statedCount: many.length,
            behind: [{ aspect: 'column', lacking: many }],
            different: [],
            restricting: [],
          },
          rewritten: { kind: 'read', migrations: [] },
        },
      ),
    );
    expect(lines).toContain('and 28 more');
  });

  it('never says a schema holds every fact while listing one it lacks', () => {
    const lines = formatResult(
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
        SCHEMA_DIFFERS,
      ),
    );
    expect(lines).not.toContain('holds every one of');
    expect(lines).toContain('Its schema lacks 1 of the 3 facts the migrations state');
    expect(lines).toContain('no additive statement could close');
    expect(lines).toContain('enum plant_archetype in order: root, tuber, tree');
  });

  it('never calls a rewrite caught up while the difference it left stands', () => {
    const lines = formatResult(
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
        SCHEMA_DIFFERS,
      ),
    );
    expect(lines).not.toContain('has been caught up');
    expect(lines).toContain('which is where the facts above went');
  });

  it('names a restriction the project holds and the migrations do not', () => {
    // The state every hosted project is really in: the platform's own event
    // trigger switched row level security on, and a table with it on and no
    // policy answers every reader with nothing. Reporting only what a project
    // lacks made that invisible, which is why this one question is asked both
    // ways.
    const lines = formatResult(
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
        SCHEMA_RESTRICTS,
      ),
    );
    expect(lines).toContain('Its schema holds every one of the 3 facts the migrations state');
    expect(lines).toContain('It also holds restrictions a fresh database does not');
    expect(lines).toContain('row level security is on for climate_cells');
  });

  it('says nothing about a restriction where the project holds none', () => {
    const lines = formatResult(
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
      ),
    );
    expect(lines).not.toContain('It also holds restrictions');
  });

  it('says out loud that the record explaining a gap could not be read', () => {
    const lines = formatResult(
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
        SCHEMA_BEHIND_UNEXPLAINED,
      ),
    );
    expect(lines).toContain('Its schema lacks 1 of the 3 facts the migrations state');
    expect(lines).toContain('enum late_sowing_habit holds none');
    expect(lines).toContain('could not be read');
    expect(lines).toContain('permission denied for schema supabase_migrations');
  });
});

describe('schemaIsBehind', () => {
  it('is false for a schema that could not be asked, because saying less is not being wrong', () => {
    expect(schemaIsBehind({ kind: 'not-asked', reason: 'no route to the pooler' })).toBe(false);
  });

  it('is false for a label order no additive statement could repair', () => {
    expect(
      schemaIsBehind({
        kind: 'compared',
        comparison: {
          statedCount: STATED_FACTS,
          behind: [],
          different: [
            { aspect: 'enum label order', lacking: ['enum plant_archetype in order: a, b'] },
          ],
          restricting: [],
        },
        rewritten: { kind: 'read', migrations: [] },
      }),
    ).toBe(false);
  });

  it('is true for a fact a migration could give the project', () => {
    expect(schemaIsBehind(SCHEMA_BEHIND)).toBe(true);
  });
});

describe('isFailure', () => {
  it('passes a level project', () => {
    expect(isFailure(LEVEL)).toBe(false);
  });

  it('fails a project that is behind', () => {
    expect(isFailure(BEHIND)).toBe(true);
  });

  it('fails a project whose ledger is level and whose schema is not', () => {
    expect(
      isFailure(
        checked(
          compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
          SCHEMA_BEHIND,
        ),
      ),
    ).toBe(true);
  });

  it('fails a project that is not there', () => {
    expect(isFailure(GONE)).toBe(true);
  });

  it('fails a project that could not be asked, because that is not an assurance either', () => {
    expect(
      isFailure({
        kind: 'unreachable',
        environment: 'production',
        projectRef: 'zzzzzzzzzzzzzzzzzzzz',
        reason: 'timed out',
      }),
    ).toBe(true);
  });

  it('passes an environment nothing is recorded for, because there is no project to be wrong', () => {
    expect(isFailure({ kind: 'not-recorded', environment: 'production' })).toBe(false);
  });
});

describe('formatSummary', () => {
  it('says so in one line when everything asked is level', () => {
    expect(formatSummary([LEVEL, { kind: 'not-recorded', environment: 'production' }])).toBe(
      'Every hosted project this machine could ask holds every migration the repository does, and a schema that lacks nothing the migrations state.',
    );
  });

  it('names each environment that does not match', () => {
    expect(formatSummary([LEVEL, BEHIND])).toMatch(/^production does not match the repository\./);
  });

  it('never claims a schema lacks nothing where one differs in a way nothing can close', () => {
    const differing = checked(
      compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
      SCHEMA_DIFFERS,
    );
    const summary = formatSummary([differing]);
    expect(summary).not.toContain('lacks nothing');
    expect(summary).toContain(
      'development differs from the schema the migrations produce in ways no additive statement could close',
    );
    // Reported and not failed stays exactly as it was: a gate that cannot be
    // made green is a gate that gets ignored.
    expect(isFailure(differing)).toBe(false);
  });

  it('never gives the all clear to a project holding a restriction the migrations never wrote', () => {
    const restricting = checked(
      compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
      SCHEMA_RESTRICTS,
    );
    const summary = formatSummary([restricting]);
    expect(summary).not.toContain('lacks nothing');
    expect(summary).toContain('development holds row level security the migrations do not state');
    // Reported and not failed, for the reason a difference no additive statement
    // could close is not failed either: no migration here could take the
    // platform's trigger back off the eight tables it also reached.
    expect(isFailure(restricting)).toBe(false);
  });

  it('names the command that catches a project up, and the document behind it', () => {
    expect(formatSummary([BEHIND])).toMatch(/pnpm db:migrate --environment <name>/);
    expect(formatSummary([BEHIND])).toMatch(/tools\/db-migrate\/README\.md/);
  });

  it('never claims a schema lacks nothing where the schema was never asked', () => {
    // A level ledger and a pooler that would not answer. Not a failure, and not
    // grounds for the all-clear either: the strongest claim this command makes
    // is said only where every part of it was measured.
    const summary = formatSummary([
      checked(
        compareMigrations('development', 'abcdefghijklmnopqrst', REPOSITORY, ['0001', '0002']),
        {
          kind: 'not-asked',
          reason: 'the CLI wrote no connection address',
        },
      ),
    ]);
    expect(summary).not.toContain('lacks nothing');
    expect(summary).toContain('development answered the migration ledger and not the schema');
  });
});
