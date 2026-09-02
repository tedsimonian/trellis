import { argument, refuseAProjectThatIsGone, REPOSITORY_ENV_FILE_NAMES } from '@trellis/config';
import {
  formatLintIssues,
  lintCropSet,
  loadCropRecords,
  type CropRecord,
} from '@trellis/crop-schema';

import { applyStep } from './apply.js';
import {
  describeAction,
  planCrop,
  stepWrites,
  type PublishedCrop,
  type PublishStep,
} from './plan.js';
import { readPublishedCatalogue } from './state.js';
import { countRows, createPublishClient, type PublishClient } from './supabase.js';
import { resolvePublishTarget } from './target.js';

/** Every table the catalogue fills, counted before and after so the report can show the change. */
const CROP_TABLES = [
  'crops',
  'crop_stages',
  'crop_greenhouse_targets',
  'crop_problems',
  'crop_sources',
  'crop_conflicts',
  'crop_revisions',
] as const;

/** The exit code a shell reads as success. */
const SUCCESS = 0;

/** The exit code a shell reads as failure. */
const FAILURE = 1;

/** How many columns the slug is padded to, so the report's second column lines up. */
const SLUG_COLUMN_WIDTH = 24;

/** How many columns a table name is padded to in the row count table. */
const TABLE_COLUMN_WIDTH = 26;

/**
 * Counts every crop table.
 *
 * @param client - The client to read with.
 * @returns Each table's row count, in the order the report prints them.
 */
async function countEveryTable(client: PublishClient): Promise<ReadonlyMap<string, number>> {
  const counts = await Promise.all(CROP_TABLES.map((table) => countRows(client, table)));
  return new Map(CROP_TABLES.map((table, index) => [table, counts[index] ?? 0]));
}

/**
 * Prints the row counts as they stand, for a run that wrote nothing.
 *
 * @param counts - Each table's row count.
 */
function printCounts(counts: ReadonlyMap<string, number>): void {
  console.log('\nRows:');
  for (const table of CROP_TABLES) {
    console.log(`  ${table.padEnd(TABLE_COLUMN_WIDTH)}${counts.get(table) ?? 0}`);
  }
}

/**
 * Prints what the run changed, table by table.
 *
 * @param before - The counts taken before anything was written.
 * @param after - The counts taken afterwards.
 */
function printCountChange(
  before: ReadonlyMap<string, number>,
  after: ReadonlyMap<string, number>,
): void {
  console.log('\nRows, before and after:');
  for (const table of CROP_TABLES) {
    const change = `${before.get(table) ?? 0} -> ${after.get(table) ?? 0}`;
    console.log(`  ${table.padEnd(TABLE_COLUMN_WIDTH)}${change}`);
  }
}

/**
 * Prints what the run decided for each crop.
 *
 * @param steps - Every planned step, in slug order.
 */
function printPlan(steps: readonly PublishStep[]): void {
  for (const step of steps) {
    console.log(`  ${step.slug.padEnd(SLUG_COLUMN_WIDTH)}${describeAction(step)}`);
  }
}

/**
 * Loads and validates every curated record, refusing to publish a bad one.
 *
 * The same two gates `pnpm crops:validate` runs, in the same order, because a
 * record that would fail the gate must not reach the database through a
 * different door.
 *
 * @returns The validated records, or null when any of them is not publishable.
 */
async function loadPublishableRecords(): Promise<readonly CropRecord[] | null> {
  const { records, failures } = await loadCropRecords();
  for (const failure of failures) {
    console.error(`${failure.file}:`);
    console.error(failure.problem.replace(/^/gm, '  '));
  }
  const issues = lintCropSet(records);
  if (failures.length > 0 || issues.length > 0) {
    console.error(formatLintIssues(issues));
    console.error('\nRefusing to publish. Fix the records and run pnpm crops:validate.');
    return null;
  }
  return records;
}

/**
 * Publishes the curated crop catalogue into the Supabase project the
 * repository's `.env` names.
 *
 * The whole plan is built before anything is written, so a record the contract
 * refuses stops the run rather than leaving half a catalogue behind. What is
 * written is then verified by reading the database back and planning a second
 * time: every crop has to come back `unchanged`, which is a stronger claim than
 * any write reporting success, because it re-derives the same decision from what
 * the database actually holds.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  const target = resolvePublishTarget(argument('expect-project-ref', argv));
  const dryRun = argv.includes('--dry-run');
  // Before the catalogue is read and long before a row is written. `.env` is
  // not in git, so nothing merged can correct the copy on somebody's machine,
  // and a run aimed at a project that has been deleted should say so rather
  // than fail one request at a time.
  await refuseAProjectThatIsGone(
    target.projectRef,
    `${REPOSITORY_ENV_FILE_NAMES.development} at the repository root`,
  );

  console.log(`Supabase project ${target.projectRef}`);
  console.log(`  ${target.url}`);

  const records = await loadPublishableRecords();
  if (records === null) return FAILURE;
  console.log(`\n${records.length} curated crop records.`);

  const client = createPublishClient(target);
  const before = await countEveryTable(client);
  const published = await readPublishedCatalogue(client);

  const steps = records.map((record) => planCrop(record, published.get(record.slug)));
  console.log('\nPlan:');
  printPlan(steps);

  const refused = steps.filter((step) => step.action.kind === 'refused');
  if (refused.length > 0) {
    console.error(
      `\nRefusing to publish. ${refused.length} record(s) above disagree with what is published.`,
    );
    printCounts(before);
    return FAILURE;
  }

  reportOrphans([...published.keys()], records);

  if (dryRun) {
    console.log('\n--dry-run, so nothing was written.');
    printCounts(before);
    return SUCCESS;
  }

  await applyEveryStep(client, steps);
  return await verify(client, records, before);
}

/**
 * Says which slugs the database holds that the repository no longer curates.
 *
 * Reported and left alone. A revision is what a task or a diary entry points
 * at, so deleting the crop would cascade the revision away and break the
 * reference the schema promises resolves forever. Taking one out of the
 * catalogue is a deliberate act with its own migration, not a side effect of a
 * file being renamed.
 *
 * @param publishedSlugs - Every slug the database holds.
 * @param records - The records on disk.
 */
function reportOrphans(publishedSlugs: readonly string[], records: readonly CropRecord[]): void {
  const orphans = publishedSlugs.filter((slug) => !records.some((record) => record.slug === slug));
  for (const slug of orphans) {
    console.log(
      `\nNote: ${slug} is published but has no file in data/crops. Left alone, because a revision is what a task points at and deleting one would break it.`,
    );
  }
}

/**
 * Writes every step that writes, one crop at a time.
 *
 * Sequential rather than concurrent, so a failure names the crop it stopped on
 * and leaves the crops after it untouched rather than half written.
 *
 * @param client - The client to write with.
 * @param steps - Every planned step.
 * @throws {Error} When any write fails.
 */
async function applyEveryStep(client: PublishClient, steps: readonly PublishStep[]): Promise<void> {
  const writing = steps.filter(stepWrites);
  console.log(`\nWriting ${writing.length} crop(s).`);
  for (const step of writing) {
    await applyStep(client, step);
    console.log(`  wrote ${step.slug}`);
  }
}

/**
 * Reads the database back and checks it now says what the records say.
 *
 * @param client - The client to read with.
 * @param records - The records that were published.
 * @param before - The row counts taken before the run wrote anything.
 * @returns The exit code.
 */
async function verify(
  client: PublishClient,
  records: readonly CropRecord[],
  before: ReadonlyMap<string, number>,
): Promise<number> {
  const published = await readPublishedCatalogue(client);
  const after = await countEveryTable(client);
  const steps = records.map((record) => planCrop(record, published.get(record.slug)));
  const wrong = steps.filter((step) => step.action.kind !== 'unchanged');

  printCountChange(before, after);
  printReadBack(records, published);

  if (wrong.length > 0) {
    console.error('\nThe database does not hold what the records say:');
    printPlan(wrong);
    return FAILURE;
  }

  console.log('\nEvery curated crop is published and matches its record.');
  return SUCCESS;
}

/**
 * Prints the version each slug came back at, straight out of the database.
 *
 * @param records - The records that were published.
 * @param published - What the database returned when it was read again.
 */
function printReadBack(
  records: readonly CropRecord[],
  published: ReadonlyMap<string, PublishedCrop>,
): void {
  console.log('\nRead back out of the database:');
  for (const record of records) {
    const crop = published.get(record.slug);
    const version = crop === undefined ? 'MISSING' : `version ${crop.publishedVersion}`;
    console.log(`  ${record.slug.padEnd(SLUG_COLUMN_WIDTH)}${version}`);
  }
}
