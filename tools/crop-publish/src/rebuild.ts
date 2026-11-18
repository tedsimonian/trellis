import {
  cropRecordSchema,
  findProseThatWillNotRender,
  indexCropsBySlug,
  type CropRecord,
} from '@trellis/crop-schema';
import type { SecretKeyClient } from '@trellis/db/secret-key-client';
import { z } from 'zod';

import { applyStep } from './apply.js';
import { openCatalogue, publishFlagsFrom } from './catalogue.js';
import type { PublishedCrop, PublishStep } from './publish-steps.js';
import { rowsForCrop } from './rows.js';
import { readPublishedCatalogue } from './state.js';

const SUCCESS = 0;

const FAILURE = 1;

const SLUG_COLUMN_WIDTH = 24;

type Verdict =
  | { readonly kind: 'fits'; readonly slug: string }
  | {
      readonly kind: 'rebuild';
      readonly slug: string;
      readonly why: string;
      readonly record: CropRecord;
      readonly publishedVersion: number;
    }
  | { readonly kind: 'stranded'; readonly slug: string; readonly why: string };

type RebuildVerdict = Extract<Verdict, { readonly kind: 'rebuild' }>;

function refusalOf(document: unknown): string | null {
  const parsed = cropRecordSchema.safeParse(document);
  if (!parsed.success) return z.prettifyError(parsed.error);
  const failures = findProseThatWillNotRender(parsed.data);
  if (failures.length === 0) return null;
  return failures.map((failure) => `${failure.path}: ${failure.message}`).join('\n');
}

function verdictFor(slug: string, crop: PublishedCrop, record: CropRecord | undefined): Verdict {
  const why = refusalOf(crop.document);
  if (why === null) return { kind: 'fits', slug };
  if (record === undefined) {
    return { kind: 'stranded', slug, why: `no file in data/crops. ${why}` };
  }
  if (record.version < crop.publishedVersion) {
    return {
      kind: 'stranded',
      slug,
      why: `data/crops/${slug}.yaml is version ${String(record.version)} and the database holds version ${String(crop.publishedVersion)}, so rebuilding from it would roll the catalogue back. ${why}`,
    };
  }
  return { kind: 'rebuild', slug, why, record, publishedVersion: crop.publishedVersion };
}

function describeVerdict(verdict: Verdict): string {
  switch (verdict.kind) {
    case 'fits':
      return 'fits the rules as they stand';
    case 'rebuild':
      return `rebuild from data/crops/${verdict.slug}.yaml, version ${String(verdict.publishedVersion)} -> ${String(verdict.record.version)}: ${verdict.why}`;
    case 'stranded':
      return `CANNOT REBUILD: ${verdict.why}`;
  }
}

function printVerdicts(verdicts: readonly Verdict[]): void {
  console.log('\nStored records, read back and measured against the rules as they stand:');
  for (const verdict of verdicts) {
    const said = describeVerdict(verdict).replace(/\n/gu, '\n      ');
    console.log(`  ${verdict.slug.padEnd(SLUG_COLUMN_WIDTH)}${said}`);
  }
}

function isStranded(verdict: Verdict): boolean {
  return verdict.kind === 'stranded';
}

function isRebuild(verdict: Verdict): verdict is RebuildVerdict {
  return verdict.kind === 'rebuild';
}

function stepFor(verdict: RebuildVerdict): PublishStep {
  return {
    slug: verdict.slug,
    rows: rowsForCrop(verdict.record),
    action: { kind: 'repair', version: verdict.record.version, why: verdict.why },
  };
}

async function applyRebuilds(
  client: SecretKeyClient,
  rebuilding: readonly RebuildVerdict[],
  dryRun: boolean,
): Promise<number> {
  if (rebuilding.length === 0) {
    console.log('\nEvery stored record still fits. Nothing to rebuild.');
    return SUCCESS;
  }
  if (dryRun) {
    console.log(
      `\n--dry-run, so nothing was written. ${rebuilding.length} record(s) would be rebuilt.`,
    );
    return SUCCESS;
  }
  console.log(`\nRebuilding ${rebuilding.length} crop(s) from their files.`);
  for (const verdict of rebuilding) {
    await applyStep(client, stepFor(verdict));
    console.log(`  rebuilt ${verdict.slug}`);
  }
  return SUCCESS;
}

export async function rebuild(argv: readonly string[]): Promise<number> {
  const { expectProjectRef, dryRun } = publishFlagsFrom(argv);
  const opened = await openCatalogue(expectProjectRef);
  if (opened === null) return FAILURE;

  const { client, records } = opened;
  const published = await readPublishedCatalogue(client);
  const bySlug = indexCropsBySlug(records);
  const verdicts = [...published].map(([slug, crop]) => verdictFor(slug, crop, bySlug.get(slug)));
  printVerdicts(verdicts);

  const stranded = verdicts.filter(isStranded);
  if (stranded.length > 0) {
    console.error(
      `\nStopping, and nothing was written. ${stranded.length} stored record(s) above cannot be rebuilt from a file. Restore the file, or decide by hand what becomes of the crop: deleting one somebody may still be growing is not this command's decision.`,
    );
    return FAILURE;
  }

  return await applyRebuilds(client, verdicts.filter(isRebuild), dryRun);
}
