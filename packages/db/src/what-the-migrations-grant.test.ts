import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { PGlite } from '@electric-sql/pglite';
import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { loadAuthShim, loadMigrations } from './migrations.js';
import {
  howTheCountDiffers,
  howTheDocumentDiffers,
  THE_ENGINE_ROLE,
  THE_SIGNED_IN_ROLE,
  whatTheMigrationsGrant,
  WHAT_THE_DOCUMENT_STATES,
} from './what-the-migrations-grant.js';

/**
 * What holds `docs/hosted-schema-drift.md` to the migrations it quotes.
 *
 * The document lists what a follow-up migration has to re-grant, to both roles,
 * and it states two more groups beside them. Those lists were transcribed by
 * hand, and the longest went one entry short within a day of `0051` landing,
 * and nothing failed, because nothing read it.
 *
 * Two kinds of claim are asserted here, and each one is its own test so that a
 * failure says which broke. The first kind is that the reading in
 * `what-the-migrations-grant.ts` really is what the migrations do, asked of the
 * catalogue the migrations themselves built rather than of the text they are
 * written in, group by group, with the groups' arithmetic held against every
 * function in `public` so that a statement written in a shape the reading
 * cannot see fails rather than going quietly missing. The second kind is that
 * every list and every count in the document says the same.
 *
 * The shape is the one `tools/simulator-figures/src/arms.test.ts` already uses
 * for a quoted figure: the document is located by an anchor that has to resolve
 * exactly once, and the comparison names both sides rather than reporting that
 * they differ.
 */

/** The document the lists are written into. */
const THE_DOCUMENT = 'docs/hosted-schema-drift.md';

const derivation = whatTheMigrationsGrant(await loadMigrations());
const markdown = await readFile(path.join(REPO_ROOT, THE_DOCUMENT), 'utf8');

/** One function the applied migrations really grant a role. */
interface CatalogueGrant {
  /** The signature, in Postgres's own spelling of it. */
  readonly signature: string;
  /** The bare name, which is the grain the prose states. */
  readonly name: string;
  /** The function's own identifier, which is what the two readings compare on. */
  readonly identity: string;
}

/** One signature read out of the migrations, and what it names in the catalogue. */
interface WhatASignatureNames {
  readonly signature: string;
  readonly identity: string | null;
}

/**
 * Every function in `public` carrying an `EXECUTE` grant to one role.
 *
 * `aclexplode` rather than `has_function_privilege`, because the question is
 * what a migration granted the role by name. The functions this repository
 * grants to nobody are executable by everybody through `PUBLIC`, so a reading
 * that asked what a role can reach would answer with those as well.
 *
 * @param role - The role to ask about, which is a constant of this repository.
 * @returns The query.
 */
function grantedInTheCatalogue(role: string): string {
  return `
  SELECT held.proname || '(' || oidvectortypes(held.proargtypes) || ')' AS signature,
         held.proname AS name,
         held.oid::text AS identity
    FROM pg_proc held
    JOIN pg_namespace space ON space.oid = held.pronamespace
    CROSS JOIN LATERAL aclexplode(held.proacl) AS granted
   WHERE space.nspname = 'public'
     AND granted.privilege_type = 'EXECUTE'
     AND granted.grantee = '${role}'::regrole;`;
}

/**
 * What each signature read out of the migrations names, if anything.
 *
 * `to_regprocedure` resolves a signature through Postgres's own parser, so
 * `timestamptz` and `timestamp with time zone` are one function rather than two
 * spellings this file would otherwise have to hold a table of. It answers null
 * for a name that resolves to nothing instead of raising, which is what lets a
 * signature the migrations no longer create be reported rather than thrown.
 */
const WHAT_EACH_SIGNATURE_NAMES = `
  SELECT read.signature, to_regprocedure(read.signature)::oid::text AS identity
    FROM unnest($1::text[]) AS read(signature);`;

/** Every function the migrations put in `public`, whoever holds it. */
const EVERY_FUNCTION = `
  SELECT held.proname AS name
    FROM pg_proc held
    JOIN pg_namespace space ON space.oid = held.pronamespace
   WHERE space.nspname = 'public'
   ORDER BY 1;`;

/**
 * Every function left at Postgres's own default, which hands `PUBLIC` `EXECUTE`.
 *
 * A null access list is the default rather than an empty one, which is the
 * whole reason those functions are open at all.
 */
const AT_POSTGRES_DEFAULT = `
  SELECT held.proname AS name
    FROM pg_proc held
    JOIN pg_namespace space ON space.oid = held.pronamespace
   WHERE space.nspname = 'public' AND held.proacl IS NULL
   ORDER BY 1;`;

/** Every function whose access list names nobody but its owner. */
const REACHABLE_BY_NOBODY = `
  SELECT held.proname AS name
    FROM pg_proc held
    JOIN pg_namespace space ON space.oid = held.pronamespace
   WHERE space.nspname = 'public'
     AND held.proacl IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM aclexplode(held.proacl) AS entry WHERE entry.grantee <> held.proowner
     )
   ORDER BY 1;`;

/** Everything the applied migrations really built, read once. */
interface Catalogue {
  readonly everyFunction: readonly string[];
  readonly toTheSignedInRole: readonly CatalogueGrant[];
  readonly toTheEngineRole: readonly string[];
  readonly atPostgresDefault: readonly string[];
  readonly reachableByNobody: readonly string[];
  readonly whatEachSignatureNames: readonly WhatASignatureNames[];
}

/**
 * Applies the migrations to an in-process PostgreSQL and reads the catalogue.
 *
 * The migrations and the test-only `auth.uid()` shim alone, rather than the
 * probe database `pnpm db:verify` builds, because that one creates a function
 * of its own in `public` to probe a trigger with. A harness's own function
 * would land in the group the migrations grant to nobody and make the
 * arithmetic below answer for something no migration wrote.
 *
 * @param signatures - What the reading says the signed-in role is granted.
 * @returns Every group, as the applied migrations really hold it.
 */
async function readTheCatalogue(signatures: readonly string[]): Promise<Catalogue> {
  const database = new PGlite();
  try {
    await database.exec(await loadAuthShim());
    for (const migration of await loadMigrations()) await database.exec(migration.sql);
    const named = async (sql: string): Promise<readonly string[]> =>
      (await database.query<{ name: string }>(sql)).rows.map((row) => row.name);
    return {
      everyFunction: await named(EVERY_FUNCTION),
      toTheSignedInRole: (
        await database.query<CatalogueGrant>(grantedInTheCatalogue(THE_SIGNED_IN_ROLE))
      ).rows,
      toTheEngineRole: await named(grantedInTheCatalogue(THE_ENGINE_ROLE)),
      atPostgresDefault: await named(AT_POSTGRES_DEFAULT),
      reachableByNobody: await named(REACHABLE_BY_NOBODY),
      whatEachSignatureNames: (
        await database.query<WhatASignatureNames>(WHAT_EACH_SIGNATURE_NAMES, [signatures])
      ).rows,
    };
  } finally {
    await database.close();
  }
}

/** The bare name in a signature, which is the grain every other group states. */
function nameOf(signature: string): string {
  const opened = signature.indexOf('(');
  return opened === -1 ? signature : signature.slice(0, opened);
}

/**
 * How a name-grain reading differs from what the catalogue holds, said in full.
 *
 * @param what - What the group is, named the way a failure should name it.
 * @param read - What the reading answered.
 * @param inTheCatalogue - What the applied migrations really built.
 * @returns One line per difference, naming which side holds what.
 */
function howTheReadingDiffers(
  what: string,
  read: readonly string[],
  inTheCatalogue: readonly string[],
): readonly string[] {
  return [
    ...read
      .filter((name) => !inTheCatalogue.includes(name))
      .map((name) => `${name} is read as ${what} and the catalogue says it is not`),
    ...inTheCatalogue
      .filter((name) => !read.includes(name))
      .map((name) => `${name} is ${what} in the catalogue and no statement was read that says so`),
  ];
}

const catalogue = await readTheCatalogue(derivation.toTheSignedInRole.map((entry) => entry.stated));

describe('what the migrations grant', () => {
  it(`is what the applied migrations really grant \`${THE_SIGNED_IN_ROLE}\`, signature for signature`, () => {
    const namesNothing = catalogue.whatEachSignatureNames.filter((row) => row.identity === null);
    const readIdentities = new Set(
      catalogue.whatEachSignatureNames
        .map((row) => row.identity)
        .filter((identity) => identity !== null),
    );
    const neverRead = catalogue.toTheSignedInRole.filter(
      (row) => !readIdentities.has(row.identity),
    );
    const notInTheCatalogue = catalogue.whatEachSignatureNames.filter(
      (row) =>
        row.identity !== null &&
        !catalogue.toTheSignedInRole.some((held) => held.identity === row.identity),
    );

    expect([
      ...namesNothing.map((row) => `${row.signature} is read as granted and names no function`),
      ...neverRead.map(
        (row) => `${row.signature} is granted and no GRANT statement was read for it`,
      ),
      ...notInTheCatalogue.map(
        (row) => `${row.signature} is read as granted and the catalogue has no such grant`,
      ),
    ]).toStrictEqual([]);
  });

  it(`is what the applied migrations really grant \`${THE_ENGINE_ROLE}\``, () => {
    expect(
      howTheReadingDiffers(
        `granted to \`${THE_ENGINE_ROLE}\``,
        derivation.toTheEngineRole.map((entry) => entry.stated),
        [...new Set(catalogue.toTheEngineRole)],
      ),
    ).toStrictEqual([]);
  });

  it('is what the applied migrations really leave open to `PUBLIC`', () => {
    expect(
      howTheReadingDiffers(
        "left at Postgres's own default",
        derivation.toNobodyAndSoToPublic.map((entry) => entry.stated),
        catalogue.atPostgresDefault,
      ),
    ).toStrictEqual([]);
  });

  it('is what the applied migrations really leave reachable by nobody', () => {
    expect(
      howTheReadingDiffers(
        'reachable by nobody but its owner',
        derivation.toNobodyAtAll.map((entry) => entry.stated),
        catalogue.reachableByNobody,
      ),
    ).toStrictEqual([]);
  });

  it('accounts for every function the applied migrations create, once each', () => {
    const accountedFor = [
      ...derivation.toTheSignedInRole.map((entry) => nameOf(entry.stated)),
      ...derivation.toTheEngineRoleAlone.map((entry) => entry.stated),
      ...derivation.toNobodyAndSoToPublic.map((entry) => entry.stated),
      ...derivation.toNobodyAtAll.map((entry) => entry.stated),
    ];
    const twice = [
      ...new Set(accountedFor.filter((name, at) => accountedFor.indexOf(name) !== at)),
    ];

    expect([
      ...twice.map((name) => `${name} falls in more than one of the groups, which are disjoint`),
      ...howTheReadingDiffers(
        'a function the migrations create',
        accountedFor,
        catalogue.everyFunction,
      ),
    ]).toStrictEqual([]);
  });
});

describe(`what ${THE_DOCUMENT} states`, () => {
  for (const claim of WHAT_THE_DOCUMENT_STATES) {
    it(`names ${claim.theGroup}, in ${claim.theStatement}, and nothing else`, () => {
      expect(howTheDocumentDiffers(claim, derivation, markdown)).toStrictEqual([]);
    });

    if (claim.countedBy !== null) {
      it(`counts ${claim.theGroup} in the heading over ${claim.theStatement}`, () => {
        expect(howTheCountDiffers(claim, derivation, markdown)).toStrictEqual([]);
      });
    }
  }
});
