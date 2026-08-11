import { CROP_DIR } from '@trellis/config';
import { indexCropsBySlug, loadCropRecords, type CropRecord } from '@trellis/crop-schema';
import { beforeAll, describe, expect, it } from 'vitest';

import { rowsForCrop } from './rows.js';

/** The curated catalogue, indexed by slug, as the publisher sees it. */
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

describe('rowsForCrop', () => {
  it('copies the record identity onto the crop row', () => {
    const radish = crop('radish');
    const { crop: row } = rowsForCrop(radish);

    expect(row.slug).toBe('radish');
    expect(row.published_version).toBe(radish.version);
    expect(row.scientific_name).toBe(radish.scientific_name);
    expect(row.last_reviewed).toBe(radish.last_reviewed);
    expect(row.document).toBe(radish);
  });

  it('splits every curated band into the column pair the table holds', () => {
    const radish = crop('radish');
    const { crop: row } = rowsForCrop(radish);

    expect(row.days_to_maturity_min).toBe(radish.sowing.days_to_maturity.min);
    expect(row.days_to_maturity_max).toBe(radish.sowing.days_to_maturity.max);
    expect(row.sow_depth_mm_min).toBe(radish.sowing.sow_depth_mm.min);
    expect(row.germination_days_max).toBe(radish.sowing.germination_days.max);
    expect(row.harvest_window_days_min).toBe(radish.harvest.harvest_window_days.min);
  });

  it('carries the two spacings as two column pairs, never as one', () => {
    const radish = crop('radish');
    const { crop: row } = rowsForCrop(radish);

    expect(row.sow_spacing_cm_min).toBe(radish.sowing.sow_spacing_cm?.min);
    expect(row.sow_spacing_cm_max).toBe(radish.sowing.sow_spacing_cm?.max);
    expect(row.spacing_in_row_cm_min).toBe(radish.sowing.spacing_in_row_cm?.min);
    expect(row.spacing_in_row_cm_max).toBe(radish.sowing.spacing_in_row_cm?.max);
    // The gap the seed goes in at is not the gap the row is thinned to, which
    // is the whole reason there are two pairs.
    expect(row.sow_spacing_cm_max).not.toBe(row.spacing_in_row_cm_max);
  });

  it('leaves the sowing spacing null where no source publishes one', () => {
    const { crop: row } = rowsForCrop(crop('basil'));

    expect(row.sow_spacing_cm_min).toBeNull();
    expect(row.sow_spacing_cm_max).toBeNull();
    expect(row.spacing_in_row_cm_min).toBe(crop('basil').sowing.spacing_in_row_cm?.min);
  });

  it('leaves a column null where the record answers no field for it', () => {
    for (const record of crops.values()) {
      const { crop: row } = rowsForCrop(record);
      // Three columns predate the record's own shape. See NOT_CURATED in
      // rows.ts: writing a figure into any of them would mean stating a number
      // no source published.
      expect(row.sow_indoor_weeks_before_last_frost_min).toBeNull();
      expect(row.sow_indoor_weeks_before_last_frost_max).toBeNull();
      expect(row.soil_temp_germination_optimal_c).toBeNull();
      expect(row.water_mm_per_week).toBeNull();
    }
  });

  it('numbers the stages along the spine, from one, with no gaps', () => {
    for (const record of crops.values()) {
      const { stages } = rowsForCrop(record);
      expect(stages.map((stage) => stage.ordinal)).toEqual(
        record.stages.map((_, index) => index + 1),
      );
      expect(stages.map((stage) => stage.stage_key)).toEqual(
        record.stages.map((stage) => stage.stage_key),
      );
    }
  });

  it('files every citation under the field group that made the claim', () => {
    const tomato = crop('cherry-tomato');
    const { sources } = rowsForCrop(tomato);

    expect(sources.filter((source) => source.field_group === 'sowing')).toHaveLength(
      tomato.sowing.sources.length,
    );
    expect(sources.filter((source) => source.field_group === 'water')).toHaveLength(
      tomato.water.sources.length,
    );
    expect(new Set(sources.map((source) => source.field_group))).toContain('training');
  });

  it('carries every citation on the record and invents none', () => {
    for (const record of crops.values()) {
      const { sources } = rowsForCrop(record);
      const onTheRecord =
        record.suitability.sources.length +
        record.medium.sources.length +
        record.sowing.sources.length +
        record.water.sources.length +
        record.harvest.sources.length +
        record.greenhouse.sources.length +
        (record.training?.sources.length ?? 0) +
        (record.heat?.sources.length ?? 0) +
        (record.perennial?.sources.length ?? 0);
      expect(sources).toHaveLength(onTheRecord);
    }
  });

  it('unpacks a greenhouse target band into the four columns it fills', () => {
    const record = [...crops.values()].find((candidate) => candidate.greenhouse.targets.length > 0);
    expect(record).toBeDefined();
    if (record === undefined) return;

    const target = record.greenhouse.targets[0];
    const row = rowsForCrop(record).greenhouseTargets[0];
    expect(target).toBeDefined();
    expect(row).toBeDefined();
    expect(row?.air_temp_day_min_c).toBe(target?.air_temp_day_c.min);
    expect(row?.air_temp_day_max_c).toBe(target?.air_temp_day_c.max);
    expect(row?.air_temp_night_min_c).toBe(target?.air_temp_night_c.min);
    expect(row?.damage_temp_min_c).toBe(target?.damage_temp_min_c);
  });

  it('carries each curated problem across with its symptoms intact', () => {
    const courgette = crop('courgette');
    const { problems } = rowsForCrop(courgette);

    expect(problems).toHaveLength(courgette.problems.length);
    expect(problems.map((problem) => problem.name)).toEqual(
      courgette.problems.map((problem) => problem.name),
    );
    expect(problems[0]?.symptoms).toEqual(courgette.problems[0]?.symptoms);
  });
});
