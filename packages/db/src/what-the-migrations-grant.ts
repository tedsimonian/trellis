import type { Migration } from './migrations.js';

/**
 * What the migrations grant, and to whom, derived rather than transcribed.
 *
 * `docs/hosted-schema-drift.md` writes those lists out, because a follow-up
 * migration has to re-grant every one of them once the platform's own `EXECUTE`
 * grant to `anon` and `authenticated` is revoked. They were typed out of the
 * migrations by hand, and the longest of them went one entry short within a day
 * of `0051_every_notification_is_the_gardeners_to_answer.sql` landing: the
 * migration granted `set_notification_preferences` and the document did not
 * move. Nothing failed, because nothing read it.
 *
 * A hand-kept transcript of what the migrations say is the hardcoded copy of a
 * readable value that this repository's own rule forbids, so every list the
 * document states is read off the migrations here and
 * `what-the-migrations-grant.test.ts` holds the document to what this answers.
 * Deriving one of them would be no fix: a count written beside a derived list
 * goes stale the day that list moves, and a second role named by hand goes
 * stale exactly the way the first one did. So the counts are derived from the
 * lists they count, and the two roles are read by one reading rather than two.
 *
 * There is one mechanism. Every group below comes from statements in
 * `supabase/migrations`, read line by line in application order, so there is a
 * single definition of what a migration says and no second way to ask it.
 *
 * The grain differs between the groups on purpose. The signed-in role's list is
 * signatures, because the document's block is pasted into the `GRANT` statement
 * it is for. Every other group is bare names, because that is how the prose
 * around them reads, and because a name is the right grain there: it collapses
 * `set_task_status`'s dropped six-argument form and the eight-argument one that
 * replaced it into the one function they are.
 *
 * Nothing here is a second definition of the schema. The reading is proved
 * against the catalogue of the applied migrations in the test beside this file,
 * group by group and with the groups' arithmetic held against every function
 * the migrations really create, so a statement written in a shape the reading
 * below cannot see fails rather than going quietly missing.
 */

/** The role a signed-in gardener holds, spelled as the migrations spell it. */
export const THE_SIGNED_IN_ROLE = 'authenticated';

/** The role the engine holds, spelled as the migrations spell it. */
export const THE_ENGINE_ROLE = 'trellis_app';

/** One function a group holds, spelled the way the document states it. */
export interface DerivedFunction {
  /** The signature, or the bare name where the document names one. */
  readonly stated: string;
  /** The migration that put it in this group, so a correction is a copy. */
  readonly migration: string;
}

/**
 * Every group the migrations sort `public`'s own functions into.
 *
 * The four groups the document states are disjoint and together are every
 * function the migrations create, which is the arithmetic the test asserts
 * against the catalogue. `toTheEngineRole` is the fifth reading and is not a
 * fifth group: it is `toTheEngineRoleAlone` plus whatever the signed-in role
 * holds as well, which is what step 4 of the follow-up has to re-grant.
 */
export interface WhatTheMigrationsGrant {
  /** Signatures granted to `authenticated`, ordered as the block writes them. */
  readonly toTheSignedInRole: readonly DerivedFunction[];
  /** Names granted to `trellis_app`, which is what the follow-up re-grants. */
  readonly toTheEngineRole: readonly DerivedFunction[];
  /** Names granted to `trellis_app` and to no other role, which is the exposure. */
  readonly toTheEngineRoleAlone: readonly DerivedFunction[];
  /** Names granted to no role, left at Postgres's own default, so `PUBLIC` holds them. */
  readonly toNobodyAndSoToPublic: readonly DerivedFunction[];
  /** Names granted to no role and revoked from `PUBLIC` as well, so nobody holds them. */
  readonly toNobodyAtAll: readonly DerivedFunction[];
}

/**
 * A `CREATE FUNCTION`, which is what puts a name in `public` at all.
 *
 * The name alone, because a `CREATE` spreads its parameter list over as many
 * lines as it needs and nothing here reads across a line. That is why every
 * group below a role's own grants is stated by name.
 */
const A_CREATED_FUNCTION = /^\s*CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+([a-z0-9_]+)\s*\(/iu;

/**
 * A `GRANT EXECUTE` naming one function and the role asked about.
 *
 * Anchored to the start of a line, which is where every statement in
 * `supabase/migrations` begins, so a line of commentary quoting a grant is not
 * read as one. Nothing there spans two lines, and a statement that did would go
 * unread rather than misread, which is the case the catalogue reading in the
 * test exists to fail on.
 *
 * @param role - The role the grant names.
 * @returns The pattern that reads a grant to that role.
 */
function aGrantTo(role: string): RegExp {
  return new RegExp(
    String.raw`^\s*GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+([a-z0-9_]+\([^)]*\))\s+TO\s+${role}\s*;`,
    'iu',
  );
}

/** The grant the signed-in role's block is written from. */
const A_GRANT_TO_THE_SIGNED_IN_ROLE = aGrantTo(THE_SIGNED_IN_ROLE);

/** The same reading, asked of the engine's role. */
const A_GRANT_TO_THE_ENGINE_ROLE = aGrantTo(THE_ENGINE_ROLE);

/**
 * A `REVOKE ALL ... FROM PUBLIC`, which is what closes Postgres's own default.
 *
 * A function nobody is granted is executable by everybody until this is
 * written, so it is what tells the two ungranted groups apart.
 */
const A_REVOKE_FROM_PUBLIC =
  /^\s*REVOKE\s+ALL\s+ON\s+FUNCTION\s+([a-z0-9_]+)\([^)]*\)\s+FROM\s+PUBLIC\s*;/iu;

/** A `DROP FUNCTION`, which takes a signature back off every list. */
const A_DROPPED_FUNCTION = /^\s*DROP\s+FUNCTION\s+([a-z0-9_]+\([^)]*\))\s*;/iu;

/** What a comparator answers for a pair that is already in order. */
const IN_ORDER = -1;

/** What a comparator answers for a pair that has to swap. */
const OUT_OF_ORDER = 1;

/** The bare name in a signature, which is everything before the parameter list. */
function nameIn(signature: string): string {
  return signature.slice(0, signature.indexOf('('));
}

/** Orders two entries by what the document states, which is how it writes them. */
function byWhatIsStated(left: DerivedFunction, right: DerivedFunction): number {
  return left.stated < right.stated ? IN_ORDER : OUT_OF_ORDER;
}

/** Turns a held map into the ordered list a group is stated as. */
function asAGroup(held: ReadonlyMap<string, string>): readonly DerivedFunction[] {
  return [...held].map(([stated, migration]) => ({ stated, migration })).sort(byWhatIsStated);
}

/** The same map read at the grain of a bare name, keeping the earliest migration. */
function byName(signatures: ReadonlyMap<string, string>): Map<string, string> {
  const names = new Map<string, string>();
  for (const [signature, migration] of signatures) {
    const name = nameIn(signature);
    if (!names.has(name)) names.set(name, migration);
  }
  return names;
}

/**
 * What the migrations have said about who may execute what, so far.
 *
 * The reading walks the migrations in application order, so this is the state
 * of `public` as of the line being read rather than as of the end. A later drop
 * takes entries back out of it, which is why the groups are derived once the
 * walk is over rather than as it goes.
 */
interface WhatHasBeenSaidSoFar {
  /** Every name a `CREATE` has put in `public`, against the migration that did. */
  readonly created: Map<string, string>;
  /** Every signature granted to the signed-in role, against the migration that did. */
  readonly toTheSignedInRole: Map<string, string>;
  /** Every signature granted to the engine's role, against the migration that did. */
  readonly toTheEngineRole: Map<string, string>;
  /** Every name taken back off `PUBLIC`, which is what closes the default. */
  readonly revokedFromPublic: Set<string>;
}

/**
 * What one statement names on a line, or nothing where the line is not it.
 *
 * Every pattern above captures one group and it is always the function the
 * statement is about, by name or by signature, so one reading serves all five.
 *
 * @param pattern - The statement to ask the line about.
 * @param line - One line of a migration, as it is written.
 * @returns What that statement names there, or nothing where it does not match.
 */
function whatItNames(pattern: RegExp, line: string): string | undefined {
  return pattern.exec(line)?.[1];
}

/**
 * Records where something is, keeping the first migration to say so.
 *
 * Anything granted, created or revoked more than once keeps the first migration
 * that said so after the last drop of it, which is the migration that put it
 * where it now is rather than the last one to restate it.
 *
 * @param held - What has been said about this kind of statement so far.
 * @param stated - The name or the signature the statement names.
 * @param migration - The name of the migration the statement is in.
 */
function keepTheFirstToSayIt(held: Map<string, string>, stated: string, migration: string): void {
  if (!held.has(stated)) held.set(stated, migration);
}

/**
 * Sorts what one line of a migration says into what has been said so far.
 *
 * One line at a time, and every statement this reading knows asked of it in
 * turn, because a line says one thing: the first pattern that matches is the
 * whole of what it said, and the rest are not asked. That is what keeps the
 * drop in `0015` and `0019` from being read as anything else.
 *
 * A line saying nothing this reading knows leaves everything as it stood, which
 * is most of every migration. A statement written in a shape no pattern above
 * recognises goes unread rather than misread, which is the case the catalogue
 * reading in the test exists to fail on.
 *
 * @param line - One line of a migration, as it is written.
 * @param migration - The name of the migration the line is in.
 * @param soFar - What the migrations before this line have said, which is filled.
 */
function sortWhatTheLineSays(line: string, migration: string, soFar: WhatHasBeenSaidSoFar): void {
  const createdName = whatItNames(A_CREATED_FUNCTION, line);
  if (createdName !== undefined) {
    keepTheFirstToSayIt(soFar.created, createdName, migration);
    return;
  }
  const toSignedIn = whatItNames(A_GRANT_TO_THE_SIGNED_IN_ROLE, line);
  if (toSignedIn !== undefined) {
    keepTheFirstToSayIt(soFar.toTheSignedInRole, toSignedIn, migration);
    return;
  }
  const toEngine = whatItNames(A_GRANT_TO_THE_ENGINE_ROLE, line);
  if (toEngine !== undefined) {
    keepTheFirstToSayIt(soFar.toTheEngineRole, toEngine, migration);
    return;
  }
  const revoked = whatItNames(A_REVOKE_FROM_PUBLIC, line);
  if (revoked !== undefined) {
    soFar.revokedFromPublic.add(revoked);
    return;
  }
  const dropped = whatItNames(A_DROPPED_FUNCTION, line);
  if (dropped === undefined) return;
  soFar.toTheSignedInRole.delete(dropped);
  soFar.toTheEngineRole.delete(dropped);
  // A dropped function takes its access list with it, so what a later
  // `CREATE` puts back starts at Postgres's own default again.
  soFar.created.delete(nameIn(dropped));
  soFar.revokedFromPublic.delete(nameIn(dropped));
}

/**
 * Everything the migrations say about who may execute what, as they now stand.
 *
 * Read in application order, and in line order inside each migration, because
 * `0015` and `0019` each drop a function and write another one of the same name
 * with a different parameter list in the same file. A reading that took every
 * grant in a migration before every drop would keep the signature that is gone
 * and lose the one that replaced it. That is why the walk below is one loop
 * over the lines in the order they are written and never a pass per statement
 * kind: `0019` re-grants the very signature it dropped, so a pass that took
 * every grant before every drop would lose `create_garden` altogether.
 *
 * @param migrations - Every migration, in the order a project applies them.
 * @returns Each group, ordered by what the document states it as.
 */
export function whatTheMigrationsGrant(migrations: readonly Migration[]): WhatTheMigrationsGrant {
  const soFar: WhatHasBeenSaidSoFar = {
    created: new Map<string, string>(),
    toTheSignedInRole: new Map<string, string>(),
    toTheEngineRole: new Map<string, string>(),
    revokedFromPublic: new Set<string>(),
  };

  for (const migration of migrations) {
    for (const line of migration.sql.split('\n')) {
      sortWhatTheLineSays(line, migration.name, soFar);
    }
  }

  const { created, revokedFromPublic, toTheSignedInRole, toTheEngineRole } = soFar;
  const signedInByName = byName(toTheSignedInRole);
  const engineByName = byName(toTheEngineRole);
  const ungranted = new Map(
    [...created].filter(([name]) => !signedInByName.has(name) && !engineByName.has(name)),
  );

  return {
    toTheSignedInRole: asAGroup(toTheSignedInRole),
    toTheEngineRole: asAGroup(engineByName),
    toTheEngineRoleAlone: asAGroup(
      new Map([...engineByName].filter(([name]) => !signedInByName.has(name))),
    ),
    toNobodyAndSoToPublic: asAGroup(
      new Map([...ungranted].filter(([name]) => !revokedFromPublic.has(name))),
    ),
    toNobodyAtAll: asAGroup(
      new Map([...ungranted].filter(([name]) => revokedFromPublic.has(name))),
    ),
  };
}

/** How a group is written where the document states it. */
export type HowItIsStated =
  'the fenced block after it' | 'the names before it' | 'the names after it';

/** Where in the document a group is stated, and how to read it there. */
export interface WhereItIsStated {
  /**
   * The sentence that locates it, which has to appear exactly once.
   *
   * For the reason `tools/simulator-figures/src/arms.test.ts` holds its own
   * citations to: an anchor that has rotted would send this reading to a
   * paragraph that has been rewritten, and a check comparing the wrong text
   * would be worse than none.
   */
  readonly anchor: string;
  /** Which side of the anchor the names are on, or that a block follows it. */
  readonly how: HowItIsStated;
}

/** One list the document states, and what in the migrations answers it. */
export interface StatedList {
  /** What the group is called where a failure names it. */
  readonly theGroup: string;
  /** What the place it is stated is called where a failure names it. */
  readonly theStatement: string;
  /** Which reading of the migrations answers it. */
  readonly of: (derivation: WhatTheMigrationsGrant) => readonly DerivedFunction[];
  /** Where it is written. */
  readonly where: WhereItIsStated;
  /** The heading that states how many there are, where the document states one. */
  readonly countedBy: RegExp | null;
}

/**
 * Every list in `docs/hosted-schema-drift.md` the migrations can answer.
 *
 * Four, because the document states four: the signed-in role's block and its
 * heading, the two groups the prose names under their own headings, and step 4
 * of the follow-up, which re-grants the engine's role by name. The one group
 * left out of the table is `toNobodyAtAll`, which the document states as
 * narration of a dated migration rather than as a list; it is derived all the
 * same, because it is what makes the arithmetic in the test total.
 */
export const WHAT_THE_DOCUMENT_STATES: readonly StatedList[] = [
  {
    theGroup: 'the functions the migrations grant to `authenticated`',
    theStatement: 'the block',
    of: (derivation) => derivation.toTheSignedInRole,
    where: {
      anchor: 'The list below is derived from the migrations',
      how: 'the fenced block after it',
    },
    countedBy: /^#### The (\d+) the migrations grant to `authenticated`/gmu,
  },
  {
    theGroup: 'the functions the migrations grant to `trellis_app` alone',
    theStatement: 'the sentence naming them',
    of: (derivation) => derivation.toTheEngineRoleAlone,
    where: { anchor: "are the engine's", how: 'the names before it' },
    countedBy: /^#### The (\d+) the migrations grant to `trellis_app` alone/gmu,
  },
  {
    theGroup: 'the functions the migrations grant to nobody and `PUBLIC` therefore holds',
    theStatement: 'the sentence naming them',
    of: (derivation) => derivation.toNobodyAndSoToPublic,
    where: { anchor: 'carry no access list of their own', how: 'the names before it' },
    countedBy: /^#### The (\d+) the migrations grant to nobody/gmu,
  },
  {
    theGroup: 'the functions the migrations grant to `trellis_app`',
    theStatement: 'step 4 of the follow-up',
    of: (derivation) => derivation.toTheEngineRole,
    where: { anchor: 'and to `trellis_app` on', how: 'the names after it' },
    countedBy: null,
  },
];

/** What the document states in one place, or why it could not be read at all. */
type DocumentedNames =
  | { readonly read: true; readonly names: readonly string[] }
  | { readonly read: false; readonly why: string };

/** A fenced block's opening delimiter, on a line of its own. */
const OPENS_A_BLOCK = '\n```\n';

/** A fenced block's closing delimiter, at the start of a line. */
const CLOSES_A_BLOCK = '\n```';

/** A backticked identifier, which is how the prose names a function. */
const A_NAMED_FUNCTION = /`([a-z0-9_]+)`/gu;

/** How many times an anchor appears in a body of prose. */
function occurrences(body: string, anchor: string): number {
  let count = 0;
  for (let at = body.indexOf(anchor); at !== -1; at = body.indexOf(anchor, at + 1)) count += 1;
  return count;
}

/** Every function the prose names in one stretch of a line. */
function namesIn(text: string): readonly string[] {
  return [...text.matchAll(A_NAMED_FUNCTION)].flatMap((found) =>
    found[1] === undefined ? [] : [found[1]],
  );
}

/** The fenced block that follows an anchor, one entry per line. */
function theBlockAfter(markdown: string, anchor: string): DocumentedNames {
  const opened = markdown.indexOf(OPENS_A_BLOCK, markdown.indexOf(anchor));
  if (opened === -1) return { read: false, why: 'no fenced block follows that sentence' };
  const body = opened + OPENS_A_BLOCK.length;
  const closed = markdown.indexOf(CLOSES_A_BLOCK, body);
  if (closed === -1)
    return { read: false, why: 'the fenced block holding the list is never closed' };
  return {
    read: true,
    names: markdown
      .slice(body, closed)
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0),
  };
}

/** What is written on the line holding an anchor, on either side of it. */
function theLineHolding(markdown: string, anchor: string): { before: string; after: string } {
  const at = markdown.indexOf(anchor);
  const opened = markdown.lastIndexOf('\n', at) + 1;
  const ends = markdown.indexOf('\n', at + anchor.length);
  return {
    before: markdown.slice(opened, at),
    after: markdown.slice(at + anchor.length, ends === -1 ? markdown.length : ends),
  };
}

/**
 * Reads one list out of `docs/hosted-schema-drift.md`.
 *
 * @param markdown - The whole document.
 * @param where - The anchor and how the list is written around it.
 * @returns What the document states there, or why it could not be found.
 */
function statedInTheDocument(markdown: string, where: WhereItIsStated): DocumentedNames {
  const found = occurrences(markdown, where.anchor);
  if (found !== 1) {
    return {
      read: false,
      why: `"${where.anchor}" appears ${found} times in the document and has to appear once`,
    };
  }
  if (where.how === 'the fenced block after it') return theBlockAfter(markdown, where.anchor);
  const line = theLineHolding(markdown, where.anchor);
  return {
    read: true,
    names: namesIn(where.how === 'the names before it' ? line.before : line.after),
  };
}

/**
 * How one list in the document differs from what the migrations say, in full.
 *
 * Every line names which side holds what, because a report that said only that
 * the two differ would leave the next person to diff it by hand, which is the
 * work this exists to remove. An entry the document is missing carries the
 * migration that put it there, so the correction is a copy rather than a search.
 *
 * A repetition is named as a repetition. Two copies of one entry leave nothing
 * missing and nothing undeserved, so a reading that only compared membership
 * and then order would report it as a fault in the order, which it is not.
 *
 * @param claim - The list to check and what answers it.
 * @param derivation - What the migrations say.
 * @param markdown - The whole document.
 * @returns One line per difference, and nothing at all where the two agree.
 */
export function howTheDocumentDiffers(
  claim: StatedList,
  derivation: WhatTheMigrationsGrant,
  markdown: string,
): readonly string[] {
  const documented = statedInTheDocument(markdown, claim.where);
  if (!documented.read) return [documented.why];

  const derived = claim.of(derivation);
  const stated = documented.names;
  const derivedNames = derived.map((entry) => entry.stated);
  const missing = derived.filter((entry) => !stated.includes(entry.stated));
  const undeserved = stated.filter((name) => !derivedNames.includes(name));
  const repeated = [...new Set(stated.filter((name, at) => stated.indexOf(name) !== at))];

  const differences = [
    ...missing.map(
      (entry) =>
        `${claim.theStatement} is missing ${entry.stated}, which ${entry.migration} states`,
    ),
    ...undeserved.map((name) => `${claim.theStatement} states ${name}, which no migration does`),
    ...repeated.map((name) => `${claim.theStatement} states ${name} more than once`),
  ];

  if (differences.length === 0) {
    return derivedNames.join('\n') === stated.join('\n')
      ? []
      : [
          `${claim.theStatement} states every one of ${claim.theGroup} and not in the order they are derived in`,
        ];
  }

  return stated.length === derived.length
    ? differences
    : [
        `${claim.theGroup} number ${derived.length} and ${claim.theStatement} states ${stated.length}`,
        ...differences,
      ];
}

/**
 * How the count in a heading differs from what the migrations say.
 *
 * A heading is the one place the document states how many there are, so it is
 * the one place that number can be wrong, and it is read against the list it
 * counts rather than against a figure written anywhere else.
 *
 * @param claim - The list to check and what answers it.
 * @param derivation - What the migrations say.
 * @param markdown - The whole document.
 * @returns The one line saying which way it runs, or nothing where it agrees.
 */
export function howTheCountDiffers(
  claim: StatedList,
  derivation: WhatTheMigrationsGrant,
  markdown: string,
): readonly string[] {
  if (claim.countedBy === null) return [];
  const headings = [...markdown.matchAll(claim.countedBy)];
  const stated = headings[0]?.[1];
  if (headings.length !== 1 || stated === undefined) {
    return [
      `the heading counting ${claim.theGroup} appears ${headings.length} times and has to appear once`,
    ];
  }
  const derived = claim.of(derivation);
  return Number(stated) === derived.length
    ? []
    : [
        `${claim.theGroup} number ${derived.length} and the heading over ${claim.theStatement} says ${stated}`,
      ];
}
