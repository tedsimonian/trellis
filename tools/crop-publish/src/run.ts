import type { CropRecord } from '@trellis/crop-schema';
import type { SecretKeyClient } from '@trellis/db/secret-key-client';

import { applyStep } from './apply.js';
import { openCatalogue, publishFlagsFrom } from './catalogue.js';
import {
  describeAction,
  planCrop,
  stepWrites,
  type PublishedCrop,
  type PublishStep,
} from './publish-steps.js';
import { readPublishedCatalogue } from './state.js';
import { countRows } from './supabase.js';

const CROP_TABLES = [
  'crops',
  'crop_stages',
  'crop_greenhouse_targets',
  'crop_problems',
  'crop_sources',
  'crop_conflicts',
  'crop_revisions',
] as const;

const SUCCESS = 0;

const FAILURE = 1;

const SLUG_COLUMN_WIDTH = 24;

const TABLE_COLUMN_WIDTH = 26;

async function countEveryTable(client: SecretKeyClient): Promise<ReadonlyMap<string, number>> {
  const counts = await Promise.all(CROP_TABLES.map((table) => countRows(client, table)));
  return new Map(CROP_TABLES.map((table, index) => [table, counts[index] ?? 0]));
}

function printCounts(counts: ReadonlyMap<string, number>): void {
  console.log('\nRows:');
  for (const table of CROP_TABLES) {
    console.log(`  ${table.padEnd(TABLE_COLUMN_WIDTH)}${counts.get(table) ?? 0}`);
  }
}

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

function printPlan(steps: readonly PublishStep[]): void {
  for (const step of steps) {
    console.log(`  ${step.slug.padEnd(SLUG_COLUMN_WIDTH)}${describeAction(step)}`);
  }
}

export async function run(argv: readonly string[]): Promise<number> {
  const { expectProjectRef, dryRun } = publishFlagsFrom(argv);
  const opened = await openCatalogue(expectProjectRef);
  if (opened === null) return FAILURE;

  const { client, records } = opened;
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

function reportOrphans(publishedSlugs: readonly string[], records: readonly CropRecord[]): void {
  const orphans = publishedSlugs.filter((slug) => !records.some((record) => record.slug === slug));
  for (const slug of orphans) {
    console.log(
      `\nNote: ${slug} is published but has no file in data/crops. Left alone, because a revision is what a task points at and deleting one would break it.`,
    );
  }
}

async function applyEveryStep(
  client: SecretKeyClient,
  steps: readonly PublishStep[],
): Promise<void> {
  const writing = steps.filter(stepWrites);
  console.log(`\nWriting ${writing.length} crop(s).`);
  for (const step of writing) {
    await applyStep(client, step);
    console.log(`  wrote ${step.slug}`);
  }
}

async function verify(
  client: SecretKeyClient,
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
