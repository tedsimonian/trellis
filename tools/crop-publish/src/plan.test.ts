import { CROP_DIR } from '@trellis/config';
import { indexCropsBySlug, loadCropRecords, type CropRecord } from '@trellis/crop-schema';
import { beforeAll, describe, expect, it } from 'vitest';

import { describeAction, planCrop, stepWrites, type PublishedCrop } from './plan.js';
import { rowsForCrop } from './rows.js';

/** A crop id, which is only ever compared and never parsed. */
const CROP_ID = '00000000-0000-4000-8000-000000000001';

/** The curated catalogue, indexed by slug. */
let crops: ReadonlyMap<string, CropRecord>;

beforeAll(async () => {
  const { records, failures } = await loadCropRecords(CROP_DIR);
  expect(failures).toEqual([]);
  crops = indexCropsBySlug(records);
});

/**
 * Reads one curated record, failing the test rather than returning undefined.
 *
 * @param slug - The crop to read.
 * @returns The record.
 */
function crop(slug: string): CropRecord {
  const record = crops.get(slug);
  if (record === undefined) throw new Error(`No curated record for ${slug}.`);
  return record;
}

/**
 * The database state a whole, correctly published copy of a record would leave.
 *
 * @param record - The record as published.
 * @param overrides - What this case changes about it.
 * @returns The state the planner reads.
 */
function published(record: CropRecord, overrides: Partial<PublishedCrop> = {}): PublishedCrop {
  const rows = rowsForCrop(record);
  return {
    id: CROP_ID,
    publishedVersion: record.version,
    // Round tripped through JSON, because that is what a jsonb column returns:
    // an absent optional comes back missing rather than undefined.
    document: JSON.parse(JSON.stringify(record)) as unknown,
    childRowCounts: {
      stages: rows.stages.length,
      greenhouseTargets: rows.greenhouseTargets.length,
      problems: rows.problems.length,
      sources: rows.sources.length,
      conflicts: rows.conflicts.length,
    },
    hasRevisionForPublishedVersion: true,
    ...overrides,
  };
}

describe('planCrop', () => {
  it('publishes a crop the database has never seen', () => {
    const step = planCrop(crop('radish'), undefined);
    expect(step.action).toEqual({ kind: 'insert', version: crop('radish').version });
    expect(stepWrites(step)).toBe(true);
  });

  it('does nothing the second time, which is what makes a rerun safe', () => {
    const radish = crop('radish');
    const step = planCrop(radish, published(radish));
    expect(step.action).toEqual({ kind: 'unchanged', version: radish.version });
    expect(stepWrites(step)).toBe(false);
  });

  it('republishes when the record has been given a new version', () => {
    const radish = crop('radish');
    const step = planCrop(radish, published(radish, { publishedVersion: radish.version - 1 }));
    expect(step.action).toEqual({
      kind: 'republish',
      from: radish.version - 1,
      to: radish.version,
    });
  });

  it('refuses a record edited without a new version, because a revision is a promise', () => {
    const radish = crop('radish');
    const edited: CropRecord = { ...radish, common_name: 'Radishes' };
    const step = planCrop(edited, published(radish));
    expect(step.action.kind).toBe('refused');
    expect(stepWrites(step)).toBe(false);
  });

  it('refuses to roll the catalogue back when the database is ahead', () => {
    const radish = crop('radish');
    const step = planCrop(radish, published(radish, { publishedVersion: radish.version + 1 }));
    expect(step.action).toEqual({
      kind: 'refused',
      why: expect.stringContaining('roll the catalogue back') as string,
    });
  });

  it('repairs a crop whose child rows were half written', () => {
    const radish = crop('radish');
    const whole = published(radish);
    const step = planCrop(radish, {
      ...whole,
      childRowCounts: { ...whole.childRowCounts, sources: 0 },
    });
    expect(step.action).toEqual({
      kind: 'repair',
      version: radish.version,
      why: expect.stringContaining('crop_sources') as string,
    });
    expect(stepWrites(step)).toBe(true);
  });

  it('repairs a crop whose revision never landed', () => {
    const radish = crop('radish');
    const step = planCrop(radish, published(radish, { hasRevisionForPublishedVersion: false }));
    expect(step.action).toEqual({
      kind: 'repair',
      version: radish.version,
      why: expect.stringContaining('crop_revisions') as string,
    });
  });

  it('calls every curated record unchanged once it is published as written', () => {
    for (const record of crops.values()) {
      expect(planCrop(record, published(record)).action.kind).toBe('unchanged');
    }
  });
});

describe('describeAction', () => {
  it('says what each decision will do, in the words the report prints', () => {
    const radish = crop('radish');
    const whole = published(radish);

    expect(describeAction(planCrop(radish, undefined))).toBe(`publish version ${radish.version}`);
    expect(describeAction(planCrop(radish, whole))).toBe(
      `already published at version ${radish.version}`,
    );
    expect(
      describeAction(planCrop(radish, { ...whole, publishedVersion: radish.version - 1 })),
    ).toBe(`republish, version ${radish.version - 1} to ${radish.version}`);
    expect(
      describeAction(planCrop(radish, { ...whole, hasRevisionForPublishedVersion: false })),
    ).toMatch(/^repair version /);
    expect(
      describeAction(planCrop(radish, { ...whole, publishedVersion: radish.version + 1 })),
    ).toMatch(/^REFUSED: /);
  });
});
