import {
  projectHostname,
  REPOSITORY_ENV_FILE_NAMES,
  type RepositoryEnvFile,
} from '@trellis/config';
import {
  isBehindTheSchema,
  lackedFactCount,
  type SchemaComparison,
  type SchemaExtra,
  type SchemaGap,
} from '@trellis/db';

import { hasDrifted, type DriftVerdict } from './drift.js';

import type { RepositoryMigration } from './migrations.js';
import type { RewrittenMigration } from './recorded-sql.js';

/** How each missing migration is indented under the environment it is missing from. */
const LIST_INDENT = '    ';

/** How a note about an environment is indented under its heading. */
const NOTE_INDENT = '  ';

/** How one fact is indented under the kind of fact it is. */
const FACT_INDENT = '      ';

/**
 * How many facts of one kind are named before the rest are counted.
 *
 * A project that has never had a migration applied lacks every fact there is,
 * which is over a thousand of them, and a thousand lines is a report nobody
 * reads. Twelve is enough to see what kind of thing is missing and short enough
 * to sit on one screen beside the rest of the answer.
 */
const FACTS_NAMED_PER_ASPECT = 12;

/**
 * What reading a project's own record of the SQL it ran came to.
 *
 * An answer of its own rather than part of the comparison beside it, because a
 * rewritten migration explains a gap and is never the gap. A comparison that
 * measured what a project lacks stays true whether or not anything can say where
 * those facts went, so losing it because this read failed would put the run back
 * to reporting silence, which is the whole thing this command was built to end.
 */
export type RewrittenAnswer =
  /** The record was read, and these applied migrations no longer match their files. */
  | { readonly kind: 'read'; readonly migrations: readonly RewrittenMigration[] }
  /** The record could not be read, and this is why. Whatever was measured still stands. */
  | { readonly kind: 'could-not-be-read'; readonly reason: string };

/** What asking one project about its schema came to. */
export type SchemaAnswer =
  /** The project answered, and this is how its schema stands. */
  | {
      readonly kind: 'compared';
      readonly comparison: SchemaComparison;
      readonly rewritten: RewrittenAnswer;
    }
  /** The schema could not be asked about, and this is why. The ledger answer still stands. */
  | { readonly kind: 'not-asked'; readonly reason: string };

/** What asking one environment came to. */
export type EnvironmentResult =
  /** The project answered, and this is how it stands. */
  | { readonly kind: 'checked'; readonly verdict: DriftVerdict; readonly schema: SchemaAnswer }
  /** No project is recorded for this environment on this machine. */
  | { readonly kind: 'not-recorded'; readonly environment: RepositoryEnvFile }
  /**
   * A project is recorded and a name server says it does not exist.
   *
   * Its own answer rather than part of `unreachable`, because the two are
   * different claims and this file's own rule is that a weaker one may not be
   * said in the stronger one's words. Being unreachable says nothing here knows
   * where the project stands; this says there is no project to know anything
   * about, and the thing to do about it is to correct the environment file
   * rather than to try again on a better connection.
   */
  | {
      readonly kind: 'gone';
      readonly environment: RepositoryEnvFile;
      readonly projectRef: string;
    }
  /** A project is recorded and it could not be asked. */
  | {
      readonly kind: 'unreachable';
      readonly environment: RepositoryEnvFile;
      readonly projectRef: string;
      readonly reason: string;
    };

/**
 * A count and the thing being counted, in the number the count calls for.
 *
 * Both words this command counts take a plain `s`, so there is no table here
 * and no library. What there is, is one place that decides, because "1
 * migrations" is the kind of sentence a reader stops trusting the rest of.
 *
 * @param count - How many there are.
 * @param noun - The singular noun.
 * @returns The count and the noun, with the verb that agrees with it.
 */
function countOf(count: number, noun: string): string {
  return `${tallyOf(count, noun)} ${count === 1 ? 'was' : 'were'}`;
}

/**
 * A count and the noun that agrees with it, with no verb.
 *
 * The half of the sentence above that a heading wants, where the verb belongs
 * to the heading it sits under rather than to the count.
 *
 * @param count - How many there are.
 * @param noun - The singular noun.
 * @returns The count and the noun.
 */
function tallyOf(count: number, noun: string): string {
  return count === 1 ? `1 ${noun}` : `${count} ${noun}s`;
}

/**
 * The line that says what the comparison is being made against.
 *
 * @param repository - The repository's own migrations, in order.
 * @returns One line naming the count and the newest migration.
 */
export function formatRepositoryLine(repository: readonly RepositoryMigration[]): string {
  const newest = repository.at(-1);
  const upTo = newest === undefined ? '' : `, up to ${newest.file}`;
  return `The repository holds ${repository.length} migrations${upTo}.`;
}

/**
 * How one project that answered is reported.
 *
 * A project that is level gets one line, because there is nothing to act on. A
 * project that is behind gets the filenames, because the filename is the thing
 * a person applies and a count on its own sends them looking for it.
 *
 * @param verdict - What the comparison found.
 * @returns The lines for that environment.
 */
export function formatVerdict(verdict: DriftVerdict): string {
  const head = `${verdict.environment} (${verdict.projectRef})`;
  if (!hasDrifted(verdict)) {
    return `${head}: level. ${countOf(verdict.appliedCount, 'migration')} applied.`;
  }
  const lines = [`${head}: BEHIND.`];
  if (verdict.missing.length > 0) {
    lines.push(
      `${NOTE_INDENT}${countOf(verdict.missing.length, 'migration')} never applied to it:`,
    );
    for (const migration of verdict.missing) lines.push(`${LIST_INDENT}${migration.file}`);
  }
  if (verdict.unknown.length > 0) {
    lines.push(
      `${NOTE_INDENT}${countOf(verdict.unknown.length, 'version')} applied that this repository does not hold: ${verdict.unknown.join(', ')}.`,
      `${NOTE_INDENT}So it is not a copy of this schema, whatever the counts say.`,
    );
  }
  return lines.join('\n');
}

/**
 * Names the facts of one aspect under a tally of them, and counts the rest.
 *
 * One shape rather than one per section. What a project lacks and what it holds
 * in addition are two readings of the same comparison, they are printed within
 * a few lines of each other, and a reader takes them in as one answer, so the
 * two lists have to stay identical in layout. Written twice they were free to
 * come apart the day `FACTS_NAMED_PER_ASPECT` or either indent moved and only
 * one copy was moved with it.
 *
 * @param aspect - The kind of fact these are.
 * @param facts - The facts themselves, in the order the questions asked them.
 * @returns The lines for it.
 */
function formatFacts(aspect: string, facts: readonly string[]): readonly string[] {
  const named = facts.slice(0, FACTS_NAMED_PER_ASPECT);
  const rest = facts.length - named.length;
  const tail = rest === 0 ? [] : [`${FACT_INDENT}and ${String(rest)} more`];
  return [
    `${LIST_INDENT}${tallyOf(facts.length, `${aspect} fact`)}:`,
    ...named.map((fact) => `${FACT_INDENT}${fact}`),
    ...tail,
  ];
}

/**
 * Names one kind of missing fact, and counts whatever will not fit.
 *
 * @param gap - One aspect, and the facts the project does not hold.
 * @returns The lines for it.
 */
function formatGap(gap: SchemaGap): readonly string[] {
  return formatFacts(gap.aspect, gap.lacking);
}

/**
 * How a difference no additive statement could close is reported.
 *
 * Reported and never failed, which is the whole reason it is kept apart from
 * the rest. `ALTER TYPE ... ADD VALUE` places a new label anywhere and moves
 * nothing that is already there, so a project whose labels are all present in
 * another order cannot be brought into line by any migration this repository
 * could write. `plant_archetype` on the development project is that case: two
 * labels were appended by hand on 13 August 2026 where the catalogue places
 * them in the middle. A gate that cannot be made green is a gate that gets
 * ignored, so this is a note rather than a verdict.
 *
 * @param gaps - What differs and could not be repaired.
 * @returns The lines for it.
 */
function formatDifferences(gaps: readonly SchemaGap[]): readonly string[] {
  if (gaps.length === 0) return [];
  return [
    `${NOTE_INDENT}It also differs from a fresh database in ways no additive statement could close, which are reported and do not fail this run:`,
    ...gaps.flatMap((gap) => formatGap(gap)),
  ];
}

/**
 * How a fact the project holds that takes something away is reported.
 *
 * The one place this report says anything at all about what a project holds in
 * addition, and it is here because the rest of that rule reads as though an
 * extra were always harmless. Row level security switched on where the
 * migrations do not state it takes a table away from every role with no policy
 * on it, and such a table answers a signed-in reader with nought rows and no
 * error at all. That silence is what left `climate_cells` and `crops`
 * unreadable to every gardener on every fresh install until
 * `0047_a_reference_table_every_signed_in_gardener_can_read.sql`, and nothing
 * anywhere could see it: this check reported only what a project lacks, and the
 * probes ran against a database the platform's own event trigger has never
 * touched.
 *
 * Reported and never failed, for the reason a difference no additive statement
 * could close is not failed either. The trigger has switched it on for tables
 * the migrations say nothing about, so no migration this repository could write
 * would make the line go away, and a gate that cannot be made green is a gate
 * that gets ignored. What fails instead is `probeInertGrants`, which asks the
 * question a migration can answer: whether a grant has a policy behind it.
 *
 * @param extras - What the project holds in addition that restricts.
 * @returns The lines for it.
 */
function formatRestrictions(extras: readonly SchemaExtra[]): readonly string[] {
  if (extras.length === 0) return [];
  return [
    `${NOTE_INDENT}It also holds restrictions a fresh database does not, which take a table away from every role with no policy on it. Reported, and they do not fail this run:`,
    ...extras.flatMap((extra) => formatExtra(extra)),
  ];
}

/**
 * Names one kind of extra fact, and counts whatever will not fit.
 *
 * @param extra - One aspect, and the restricting facts the project holds.
 * @returns The lines for it.
 */
function formatExtra(extra: SchemaExtra): readonly string[] {
  return formatFacts(extra.aspect, extra.extra);
}

/**
 * How the migrations that were rewritten after this project applied them are reported.
 *
 * Printed in full only where the schema comparison found something missing,
 * because that is when it is the explanation. Where the schema lacks nothing at
 * all, every rewrite really has been caught up by a later migration or by hand,
 * and the fact that `0001_enums.sql` is not the file this project ran is then
 * permanent and true and of no use to anybody: it says one line and moves on.
 *
 * Missing counts both halves of the comparison and not the half that fails the
 * run. The ordering half of `0001_enums.sql` on the development project can
 * never be caught up by anything, so a rewrite behind a difference no additive
 * statement could close must not be reported as settled.
 *
 * A record that could not be read says so rather than saying nothing, because
 * saying nothing here is indistinguishable from finding no rewrite at all.
 *
 * @param rewritten - What reading the project's own record came to.
 * @param lacksAnything - Whether the project's schema lacks any fact at all.
 * @returns The lines for it.
 */
function formatRewritten(rewritten: RewrittenAnswer, lacksAnything: boolean): readonly string[] {
  if (rewritten.kind === 'could-not-be-read') {
    return [
      `${NOTE_INDENT}Which of its applied migrations have been rewritten since could not be read, so nothing here says where any missing fact went: ${rewritten.reason}`,
    ];
  }
  const { migrations } = rewritten;
  if (migrations.length === 0) return [];
  const heading = `${NOTE_INDENT}${countOf(migrations.length, 'applied migration')} rewritten after this project ran it`;
  if (!lacksAnything) return [`${heading}, and every one of those rewrites has been caught up.`];
  return [
    `${heading}, which is where the facts above went:`,
    ...migrations.map((migration) => `${LIST_INDENT}${formatRewrite(migration)}`),
  ];
}

/**
 * One rewritten migration, in one line.
 *
 * @param migration - The applied migration whose file no longer matches.
 * @returns The line for it.
 */
function formatRewrite(migration: RewrittenMigration): string {
  const never = tallyOf(migration.neverRan.length, 'statement');
  const gone = tallyOf(migration.noLongerInTheFile.length, 'statement');
  return `${migration.file}: ${never} the file holds now that this project never ran, and ${gone} it ran that the file no longer holds`;
}

/**
 * The one sentence that says how much of the schema is there.
 *
 * It counts both halves of the comparison rather than the half a run fails on.
 * A project whose only gap is one no additive statement could close does not
 * hold every fact the migrations state, and saying it does on the line above the
 * fact it is missing is the report contradicting itself. That is the state the
 * development project is in for good over `plant_archetype`, so it is the
 * ordinary case rather than an edge.
 *
 * @param comparison - What the comparison found.
 * @param lacked - How many facts it lacks in all.
 * @returns The opening line.
 */
function formatSchemaOpening(comparison: SchemaComparison, lacked: number): string {
  const stated = String(comparison.statedCount);
  if (lacked === 0) {
    return `${NOTE_INDENT}Its schema holds every one of the ${stated} facts the migrations state.`;
  }
  // A colon where the facts a migration could add are listed next, and a full
  // stop where the only gap is the unclosable kind, which states itself under a
  // heading of its own a line later.
  const ending = isBehindTheSchema(comparison) ? ':' : '.';
  return `${NOTE_INDENT}Its schema lacks ${String(lacked)} of the ${stated} facts the migrations state${ending}`;
}

/**
 * How one project's schema is reported.
 *
 * @param answer - What asking it came to.
 * @returns The lines for it.
 */
function formatSchemaAnswer(answer: SchemaAnswer): readonly string[] {
  if (answer.kind === 'not-asked') {
    return [`${NOTE_INDENT}Its schema was not compared: ${answer.reason}`];
  }
  const { comparison } = answer;
  const lacked = lackedFactCount(comparison);
  return [
    formatSchemaOpening(comparison, lacked),
    ...comparison.behind.flatMap((gap) => formatGap(gap)),
    ...formatDifferences(comparison.different),
    ...formatRestrictions(comparison.restricting),
    ...formatRewritten(answer.rewritten, lacked > 0),
  ];
}

/**
 * Whether a project's schema is missing something a migration would give it.
 *
 * A schema that could not be asked about is not a failure of its own: the ledger
 * answer beside it still stands, and saying less is not the same as being wrong.
 *
 * @param answer - What asking it came to.
 * @returns True when the project lacks something the migrations state.
 */
export function schemaIsBehind(answer: SchemaAnswer): boolean {
  return answer.kind === 'compared' && isBehindTheSchema(answer.comparison);
}

/**
 * How an environment nothing is recorded for is reported.
 *
 * Said out loud rather than passed over in silence. An environment quietly
 * skipped is the same shape of failure this whole command exists to end.
 *
 * @param environment - The environment with no project recorded.
 * @returns The lines for it.
 */
function formatNotRecorded(environment: RepositoryEnvFile): string {
  const file = REPOSITORY_ENV_FILE_NAMES[environment];
  return [
    `${environment}: not checked.`,
    `${NOTE_INDENT}${file} at the repository root names no SUPABASE_PROJECT_REF, so there is no ${environment} project for this machine to ask.`,
  ].join('\n');
}

/**
 * How a project that could not be asked is reported.
 *
 * @param environment - The environment that was being asked.
 * @param projectRef - The project it names.
 * @param reason - Why the ask failed, already stripped of any secret.
 * @returns The lines for it.
 */
function formatUnreachable(
  environment: RepositoryEnvFile,
  projectRef: string,
  reason: string,
): string {
  // The reason comes from the Supabase CLI and runs to several lines, so every
  // one of them is indented rather than only the first. A second line flush
  // against the margin reads as a fact about the run rather than about this
  // project.
  const indented = reason.split('\n').map((line) => `${NOTE_INDENT}${line}`);
  return [`${environment} (${projectRef}): could not be asked.`, ...indented].join('\n');
}

/**
 * How a project that is not there is reported.
 *
 * @param environment - The environment that names it.
 * @param projectRef - The project that does not exist.
 * @returns The lines for it.
 */
function formatGone(environment: RepositoryEnvFile, projectRef: string): string {
  const file = REPOSITORY_ENV_FILE_NAMES[environment];
  return [
    `${environment} (${projectRef}): not there.`,
    `${NOTE_INDENT}${file} at the repository root names it, and ${projectHostname(projectRef)} does not exist in the DNS.`,
    `${NOTE_INDENT}Point ${file} at a project that exists. Nothing here can, because neither environment file is in git.`,
  ].join('\n');
}

/**
 * How one result is reported, whichever of the four it is.
 *
 * @param result - What asking that environment came to.
 * @returns The lines for it.
 */
export function formatResult(result: EnvironmentResult): string {
  if (result.kind === 'not-recorded') return formatNotRecorded(result.environment);
  if (result.kind === 'gone') return formatGone(result.environment, result.projectRef);
  if (result.kind === 'unreachable') {
    return formatUnreachable(result.environment, result.projectRef, result.reason);
  }
  return [formatVerdict(result.verdict), ...formatSchemaAnswer(result.schema)].join('\n');
}

/**
 * Whether one result is a reason to fail the run.
 *
 * A project that drifted and a project that could not be asked both fail, and
 * for the same reason: neither one is an assurance that the hosted schema is
 * the schema this repository holds. An environment nothing is recorded for is
 * not a failure, because there is no project to be wrong about.
 *
 * @param result - What asking that environment came to.
 * @returns True when the run must exit non-zero because of it.
 */
export function isFailure(result: EnvironmentResult): boolean {
  if (result.kind === 'not-recorded') return false;
  if (result.kind === 'gone' || result.kind === 'unreachable') return true;
  return isDrifted(result);
}

/**
 * Which environment one result is about.
 *
 * A checked result carries it inside the verdict and the other three carry it
 * themselves, so this is the one place that difference has to be known.
 *
 * @param result - What asking that environment came to.
 * @returns The environment.
 */
function environmentOf(result: EnvironmentResult): RepositoryEnvFile {
  return result.kind === 'checked' ? result.verdict.environment : result.environment;
}

/**
 * Names a set of results, for a sentence about all of them.
 *
 * @param results - The results to name.
 * @returns Their environments, joined the way a sentence joins them.
 */
function namesOf(results: readonly EnvironmentResult[]): string {
  return results.map((result) => environmentOf(result)).join(' and ');
}

/**
 * Whether one result is a project that answered and does not match the repository.
 *
 * @param result - What asking that environment came to.
 * @returns True when its ledger or its schema is behind.
 */
function isDrifted(result: EnvironmentResult): boolean {
  return result.kind === 'checked' && (hasDrifted(result.verdict) || schemaIsBehind(result.schema));
}

/**
 * Whether one result is a project whose schema differs in a way nothing could close.
 *
 * Not a failure, for the reason `formatDifferences` gives: a gate that cannot be
 * made green is a gate that gets ignored. It is still a gap the project holds,
 * so the closing lines have to name it rather than let the all-clear stand.
 *
 * @param result - What asking that environment came to.
 * @returns True when it holds a difference no additive statement could close.
 */
function schemaDiffersUnrepairably(result: EnvironmentResult): boolean {
  return (
    result.kind === 'checked' &&
    result.schema.kind === 'compared' &&
    result.schema.comparison.different.length > 0
  );
}

/**
 * Whether one result is a project that restricts something a fresh database does not.
 *
 * Not a failure, for the reason `formatRestrictions` gives. It is said in the
 * closing lines all the same, because those are the lines a reader in a hurry
 * reads and the all-clear beside them is a claim about what a project *lacks*.
 * A project that lacks nothing and reads back empty on six tables satisfies
 * that claim word for word, which is how this went unseen for three weeks.
 *
 * @param result - What asking that environment came to.
 * @returns True when it holds a restriction the migrations do not state.
 */
function schemaRestricts(result: EnvironmentResult): boolean {
  return (
    result.kind === 'checked' &&
    result.schema.kind === 'compared' &&
    result.schema.comparison.restricting.length > 0
  );
}

/**
 * Whether one result is a project whose schema was never compared.
 *
 * Not a failure and never has been: the ledger answer beside it stands. It is
 * still a thing the closing lines have to say, because the alternative is a
 * summary that claims a schema lacks nothing when nothing ever asked it.
 *
 * @param result - What asking that environment came to.
 * @returns True when it answered the ledger and not the schema.
 */
function schemaWasNotCompared(result: EnvironmentResult): boolean {
  return result.kind === 'checked' && result.schema.kind === 'not-asked';
}

/**
 * The last lines, which are the ones a reader in a hurry reads.
 *
 * Drifting, differing unrepairably, restricting, not existing, being
 * unreachable and answering only half the question are said separately, because
 * they are six different claims: the first says the hosted schema is behind and
 * a migration would close it, the second says it is not the schema the
 * migrations produce and nothing could close it, the third says it holds a
 * restriction the migrations never wrote and some role therefore reads nothing,
 * the fourth says there is no project there to be asked and the environment
 * file is what has to change, the fifth says nothing here knows where the
 * project stands at all, and the sixth says the ledger was answered and the
 * schema was not. Rolling any of them together would make the weaker claim
 * sound like the stronger one, and the all-clear below is the strongest claim
 * this command makes, so it is said only where every part of it was measured
 * and every part came back whole.
 *
 * @param results - What asking each environment came to.
 * @returns The verdict over all of them.
 */
export function formatSummary(results: readonly EnvironmentResult[]): string {
  const lines = [
    ...clauseFor(
      results.filter((result) => isDrifted(result)),
      [
        'does not match the repository.',
        'Applying a migration to a hosted project is a deliberate act and this command does not do it. `pnpm db:migrate --environment <name>` is that act. See tools/db-migrate/README.md.',
      ],
    ),
    ...clauseFor(
      results.filter((result) => schemaDiffersUnrepairably(result)),
      [
        'differs from the schema the migrations produce in ways no additive statement could close, which is reported and does not fail this run.',
      ],
    ),
    ...clauseFor(
      results.filter((result) => schemaRestricts(result)),
      [
        'holds row level security the migrations do not state, which takes a table away from every role with no policy on it. Reported, and it does not fail this run.',
      ],
    ),
    ...clauseFor(
      results.filter((result) => result.kind === 'gone'),
      [
        'is not there at all: a name server says the project does not exist. Point the environment file that names it at a project that does.',
      ],
    ),
    ...clauseFor(
      results.filter((result) => result.kind === 'unreachable'),
      ['could not be asked, so nothing here says where it stands.'],
    ),
    ...clauseFor(
      results.filter((result) => schemaWasNotCompared(result)),
      [
        'answered the migration ledger and not the schema, so nothing here says whether the schema lacks anything the migrations state.',
      ],
    ),
  ];
  if (lines.length === 0) {
    return 'Every hosted project this machine could ask holds every migration the repository does, and a schema that lacks nothing the migrations state.';
  }
  return lines.join('\n');
}

/**
 * One clause of the closing lines, or nothing where no environment is in it.
 *
 * @param results - The environments this clause is about.
 * @param sentences - What to say about them, the first opening with their names.
 * @returns The lines, or none.
 */
function clauseFor(
  results: readonly EnvironmentResult[],
  sentences: readonly [string, ...string[]],
): readonly string[] {
  if (results.length === 0) return [];
  const [first, ...rest] = sentences;
  return [`${namesOf(results)} ${first}`, ...rest];
}
