import type { Migration } from './migrations.js';

/**
 * The list of functions the migrations grant the signed-in role, derived rather
 * than transcribed.
 *
 * `docs/hosted-schema-drift.md` writes that list out, because a follow-up
 * migration has to re-grant every one of them once the platform's own
 * `EXECUTE` grant to `anon` and `authenticated` is revoked. It was typed out of
 * the migrations by hand, and it went one entry short within a day of
 * `0051_every_notification_is_the_gardeners_to_answer.sql` landing: the
 * migration granted `set_notification_preferences` and the document did not
 * move. Nothing failed, because nothing read it.
 *
 * A hand-kept transcript of what the migrations say is the hardcoded copy of a
 * readable value that this repository's own rule forbids. So the list is read
 * off the `GRANT EXECUTE` statements here, and
 * `granted-to-the-signed-in-role.test.ts` holds the document to what this
 * answers.
 *
 * Nothing here is a second definition of the schema. The signatures are the
 * migrations' own spelling, taken from the statement that grants them, which is
 * what makes the block in the document pasteable into the migration it is for.
 * That reading is proved against the catalogue of the applied migrations in the
 * test beside this file, so a statement written in a shape the reading below
 * cannot see fails rather than going quietly missing.
 */

/** One function the migrations grant the signed-in role. */
export interface GrantedFunction {
  /** The signature, spelled as the `GRANT EXECUTE` statement spells it. */
  readonly signature: string;
  /** The migration that grants it as it now stands. */
  readonly migration: string;
}

/**
 * A `GRANT EXECUTE` naming one function and the signed-in role.
 *
 * Anchored to the start of a line, which is where every statement in
 * `supabase/migrations` begins, so a line of commentary quoting a grant is not
 * read as one. Nothing there spans two lines, and a statement that did would go
 * unread rather than misread, which is the case the catalogue reading in the
 * test exists to fail on.
 */
const A_GRANT_TO_THE_SIGNED_IN_ROLE =
  /^\s*GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+([a-z0-9_]+\([^)]*\))\s+TO\s+authenticated\s*;/iu;

/** A `DROP FUNCTION`, which takes a signature back off the list. */
const A_DROPPED_FUNCTION = /^\s*DROP\s+FUNCTION\s+([a-z0-9_]+\([^)]*\))\s*;/iu;

/** What a comparator answers for a pair that is already in order. */
const IN_ORDER = -1;

/** What a comparator answers for a pair that has to swap. */
const OUT_OF_ORDER = 1;

/**
 * Every function the migrations grant the signed-in role, as they now stand.
 *
 * Read in application order, and in line order inside each migration, because
 * `0015` and `0019` each drop a function and write another one of the same name
 * with a different parameter list in the same file. A reading that took every
 * grant in a migration before every drop would keep the signature that is gone
 * and lose the one that replaced it.
 *
 * A signature granted more than once keeps the first migration that granted it
 * after the last drop of it, which is the migration that put the function on
 * this list rather than the last one that restated the grant.
 *
 * @param migrations - Every migration, in the order a project applies them.
 * @returns One entry per signature, ordered by signature.
 */
export function grantedToTheSignedInRole(
  migrations: readonly Migration[],
): readonly GrantedFunction[] {
  const held = new Map<string, string>();
  for (const migration of migrations) {
    for (const line of migration.sql.split('\n')) {
      const granted = A_GRANT_TO_THE_SIGNED_IN_ROLE.exec(line)?.[1];
      if (granted !== undefined) {
        if (!held.has(granted)) held.set(granted, migration.name);
        continue;
      }
      const dropped = A_DROPPED_FUNCTION.exec(line)?.[1];
      if (dropped !== undefined) held.delete(dropped);
    }
  }
  return [...held]
    .map(([signature, migration]) => ({ signature, migration }))
    .sort((left, right) => (left.signature < right.signature ? IN_ORDER : OUT_OF_ORDER));
}

/** What the document says about the list, or why it could not be read at all. */
export type DocumentedList =
  | {
      readonly read: true;
      /** How many the heading over the list says there are. */
      readonly statedCount: number;
      /** The signatures in the block, in the order the document writes them. */
      readonly signatures: readonly string[];
    }
  | { readonly read: false; readonly why: string };

/**
 * The heading over the list, which states how many there are.
 *
 * The count lives in the heading and nowhere else in the document, so there is
 * one place for it to be wrong and this is what says it is.
 */
const THE_HEADING = /^#### The (\d+) the migrations grant to `authenticated`/gmu;

/**
 * The sentence the block follows, which is what locates it.
 *
 * The document holds several fenced blocks and two of them sit under the same
 * heading, so the heading alone cannot say which one is the list.
 */
const BEFORE_THE_LIST = 'The list below is derived from the migrations';

/** A fenced block's opening delimiter, on a line of its own. */
const OPENS_A_BLOCK = '\n```\n';

/** A fenced block's closing delimiter, at the start of a line. */
const CLOSES_A_BLOCK = '\n```';

/** How many times an anchor appears in a body of prose. */
function occurrences(body: string, anchor: string): number {
  let count = 0;
  for (let at = body.indexOf(anchor); at !== -1; at = body.indexOf(anchor, at + 1)) count += 1;
  return count;
}

/**
 * Reads the list out of `docs/hosted-schema-drift.md`.
 *
 * Both anchors have to resolve exactly once, for the reason
 * `tools/simulator-figures/src/arms.test.ts` holds its own citations to: an
 * anchor that has rotted would send this reading to a paragraph that has been
 * rewritten, and a check comparing the wrong block would be worse than none.
 *
 * @param markdown - The whole document.
 * @returns What the document states, or why the block could not be found.
 */
export function listedInTheDocument(markdown: string): DocumentedList {
  const headings = [...markdown.matchAll(THE_HEADING)];
  const stated = headings[0]?.[1];
  if (headings.length !== 1 || stated === undefined) {
    return {
      read: false,
      why: `the heading over the list appears ${headings.length} times and has to appear once`,
    };
  }

  const introductions = occurrences(markdown, BEFORE_THE_LIST);
  if (introductions !== 1) {
    return {
      read: false,
      why: `"${BEFORE_THE_LIST}" appears ${introductions} times in the document and has to appear once`,
    };
  }

  const opened = markdown.indexOf(OPENS_A_BLOCK, markdown.indexOf(BEFORE_THE_LIST));
  if (opened === -1) return { read: false, why: 'no fenced block follows that sentence' };
  const body = opened + OPENS_A_BLOCK.length;
  const closed = markdown.indexOf(CLOSES_A_BLOCK, body);
  if (closed === -1)
    return { read: false, why: 'the fenced block holding the list is never closed' };

  return {
    read: true,
    statedCount: Number(stated),
    signatures: markdown
      .slice(body, closed)
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0),
  };
}

/**
 * How the document's list differs from what the migrations grant, said in full.
 *
 * Every line names which side holds what, because a report that said only that
 * the two differ would leave the next person to diff it by hand, which is the
 * work this exists to remove. A signature the document is missing carries the
 * migration that granted it, so the correction is a copy rather than a search.
 *
 * @param granted - What the migrations grant, ordered by signature.
 * @param documented - What the document was read as holding.
 * @returns One line per difference, and nothing at all where the two agree.
 */
export function howTheListDiffers(
  granted: readonly GrantedFunction[],
  documented: DocumentedList,
): readonly string[] {
  if (!documented.read) return [documented.why];

  const listed = documented.signatures;
  const grantedSignatures = granted.map((entry) => entry.signature);
  const missing = granted.filter((entry) => !listed.includes(entry.signature));
  const notGranted = listed.filter((signature) => !grantedSignatures.includes(signature));

  if (missing.length === 0 && notGranted.length === 0) {
    return grantedSignatures.join('\n') === listed.join('\n')
      ? []
      : ['the document lists every one of them and not in the order they are derived in'];
  }

  return [
    `the migrations grant ${granted.length} and the document lists ${listed.length}`,
    ...missing.map(
      (entry) => `the document is missing ${entry.signature}, granted by ${entry.migration}`,
    ),
    ...notGranted.map((signature) => `the document lists ${signature}, which no migration grants`),
  ];
}

/**
 * How the count in the heading differs from what the migrations grant.
 *
 * The heading is the one place the document states how many there are, so it is
 * the one place that number can be wrong.
 *
 * @param granted - What the migrations grant.
 * @param documented - What the document was read as holding.
 * @returns The one line saying which way it runs, or nothing where it agrees.
 */
export function howTheCountDiffers(
  granted: readonly GrantedFunction[],
  documented: DocumentedList,
): readonly string[] {
  if (!documented.read) return [documented.why];
  if (documented.statedCount === granted.length) return [];
  return [
    `the migrations grant ${granted.length} and the heading over the list says ${documented.statedCount}`,
  ];
}
