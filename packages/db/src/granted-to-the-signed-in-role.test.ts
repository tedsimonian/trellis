import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import {
  grantedToTheSignedInRole,
  howTheCountDiffers,
  howTheListDiffers,
  listedInTheDocument,
} from './granted-to-the-signed-in-role.js';
import { loadMigrations } from './migrations.js';
import { createProbeDatabase } from './probes.js';

/**
 * What holds `docs/hosted-schema-drift.md` to the migrations it quotes.
 *
 * The document lists every function a follow-up migration has to re-grant to
 * `authenticated`. That list was transcribed by hand and went one entry short
 * within a day of `0051` landing, and nothing failed, because nothing read it.
 *
 * Three claims are asserted here, and they are deliberately separate so that a
 * failure says which one broke. The first is that the reading in
 * `granted-to-the-signed-in-role.ts` really is what the migrations do, asked of
 * the catalogue the migrations themselves built rather than of the text they are
 * written in. The second is that the document's block says the same. The third
 * is that the heading over the block counts the same.
 *
 * The shape is the one `tools/simulator-figures/src/arms.test.ts` already uses
 * for a quoted figure: the document is located by an anchor that has to resolve
 * exactly once, and the comparison names both sides rather than reporting that
 * they differ.
 */

/** The document the list is written into. */
const THE_DOCUMENT = 'docs/hosted-schema-drift.md';

const granted = grantedToTheSignedInRole(await loadMigrations());
const documented = listedInTheDocument(await readFile(path.join(REPO_ROOT, THE_DOCUMENT), 'utf8'));

/** One function the applied migrations really grant the signed-in role. */
interface CatalogueGrant {
  /** The signature, in Postgres's own spelling of it. */
  readonly signature: string;
  /** The function's own identifier, which is what the two readings compare on. */
  readonly identity: string;
}

/**
 * Every function in `public` carrying an `EXECUTE` grant to `authenticated`.
 *
 * `aclexplode` rather than `has_function_privilege`, because the question is
 * what a migration granted the role by name. The six functions this repository
 * grants to nobody are executable by everybody through `PUBLIC`, so a reading
 * that asked what the role can reach would answer with those as well.
 */
const GRANTED_IN_THE_CATALOGUE = `
  SELECT held.proname || '(' || oidvectortypes(held.proargtypes) || ')' AS signature,
         held.oid::text AS identity
    FROM pg_proc held
    JOIN pg_namespace space ON space.oid = held.pronamespace
    CROSS JOIN LATERAL aclexplode(held.proacl) AS granted
   WHERE space.nspname = 'public'
     AND granted.privilege_type = 'EXECUTE'
     AND granted.grantee = 'authenticated'::regrole;`;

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

describe('what the migrations grant the signed-in role', () => {
  it('is what the applied migrations really grant', async () => {
    const database = await createProbeDatabase();
    try {
      const inTheCatalogue = await database.query<CatalogueGrant>(GRANTED_IN_THE_CATALOGUE);
      const asRead = await database.query<{ signature: string; identity: string | null }>(
        WHAT_EACH_SIGNATURE_NAMES,
        [granted.map((entry) => entry.signature)],
      );

      const namesNothing = asRead.rows.filter((row) => row.identity === null);
      const readIdentities = new Set(
        asRead.rows.map((row) => row.identity).filter((identity) => identity !== null),
      );
      const neverRead = inTheCatalogue.rows.filter((row) => !readIdentities.has(row.identity));
      const notInTheCatalogue = asRead.rows.filter(
        (row) =>
          row.identity !== null &&
          !inTheCatalogue.rows.some((held) => held.identity === row.identity),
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
    } finally {
      await database.close();
    }
  });
});

describe(`the list in ${THE_DOCUMENT}`, () => {
  it('is where the document says it is', () => {
    expect(documented.read ? [] : [documented.why]).toStrictEqual([]);
  });

  it('names every function the migrations grant, and nothing else', () => {
    expect(howTheListDiffers(granted, documented)).toStrictEqual([]);
  });

  it('is counted by the heading over it', () => {
    expect(howTheCountDiffers(granted, documented)).toStrictEqual([]);
  });
});
