import type { CropRecord, CropSource } from '@trellis/crop-schema/pure';
import {
  formatMeasurement,
  defaultUnitPreferences,
  withSupplyMark,
  type GardenSpace,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { SEEDED_CROPS, SEEDED_SPACE } from './garden.test-helper';
import { containerSpecs, outstandingCount } from './spec';

/**
 * The container spec card, against the curated records themselves.
 *
 * Every assertion here reads a figure back out of `data/crops`, because the one
 * thing worth proving about this card is that it states what a source published
 * rather than something the interface chose. A hand-built record would prove the
 * card renders and nothing about whether it renders the truth.
 */

/** A gardener who reads metric and Celsius. */
const METRIC = defaultUnitPreferences('DE');

/** A gardener who reads inches and Fahrenheit. */
const IMPERIAL = defaultUnitPreferences('US');

/** The citations one value carries, where that value is a field group. */
function citationsOn(value: object): readonly CropSource[] {
  const group = value as { readonly sources?: readonly CropSource[] };
  return group.sources ?? [];
}

/**
 * Walks a value and collects every citation under it.
 *
 * Read off the record rather than off a written list of group names, because a
 * field group curated later carries its own `sources` and would otherwise be
 * swept on the day somebody remembered it rather than on the day it landed.
 */
function collectCitations(value: unknown, found: CropSource[]): void {
  if (value === null || typeof value !== 'object') return;
  found.push(...citationsOn(value));
  for (const held of Object.values(value)) collectCitations(held, found);
}

/** Every reference a curated record cites, wherever on the record it sits. */
function everyCitation(record: CropRecord): readonly CropSource[] {
  const found: CropSource[] = [];
  collectCitations(record, found);
  return found;
}

/** The same space, with the container marked off on every plant in it. */
function everythingOwned(space: GardenSpace): GardenSpace {
  return {
    ...space,
    plantings: space.plantings.map((planting) => withSupplyMark(planting, 'container', 'have_it')),
  };
}

describe('containerSpecs', () => {
  it('states the depth and volume floors the crop record publishes', () => {
    const specs = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC);
    const radish = specs.find((spec) => spec.cropName.toLowerCase().includes('radish'));
    const record = SEEDED_CROPS.get('radish');

    // Read back out of the record itself rather than typed in, because a typed
    // figure would still pass if the card had stopped reading the record at all.
    // NC State Table 18-1 is where these two came from: 10.2 cm and 1.9 L.
    const depth = record?.suitability.container_depth_min_cm;
    const volume = record?.suitability.container_volume_min_l;
    expect(depth).toBe(10.2);
    expect(volume).toBe(1.9);
    expect(radish?.summary).toContain(formatMeasurement({ value: depth ?? 0, unit: 'cm' }, METRIC));
    expect(radish?.summary).toContain(formatMeasurement({ value: volume ?? 0, unit: 'l' }, METRIC));

    // "At least", because a gardener told "a 30 cm pot" will pass over the 40 cm
    // one they already own.
    expect(radish?.summary).toContain('at least');
  });

  it('writes the same floors in the units the gardener chose', () => {
    const metric = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC);
    const imperial = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, IMPERIAL);
    expect(imperial[0]?.summary).not.toBe(metric[0]?.summary);
  });

  it('states the published spacing range as a range and never as a midpoint', () => {
    const specs = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC);
    const radish = specs.find((spec) => spec.cropName.toLowerCase().includes('radish'));
    const spacing = radish?.blocks.find((block) => block.heading === 'Spacing');
    // The record's own range, widened because Utah State and Maryland disagreed.
    const published = SEEDED_CROPS.get('radish')?.sowing.spacing_in_row_cm;
    expect(published).toStrictEqual({ min: 2.5, max: 10.2 });
    expect(spacing?.body).toContain(
      formatMeasurement({ value: published?.min ?? 0, unit: 'cm' }, METRIC),
    );
    expect(spacing?.body).toContain(
      formatMeasurement({ value: published?.max ?? 0, unit: 'cm' }, METRIC),
    );
    // Both ends, never a midpoint no source published.
    expect(spacing?.body).toContain(' to ');
  });

  it('names no source anywhere on the card, in either unit system', () => {
    // A fourth block headed `Why` printed each record's publishers and the pages
    // the curator read, and the captain's playtest of 5 September 2026 asked for
    // it to go: the gardener does not need to be told what our sources or what
    // universities said. The records keep their citations, which is what this
    // sweeps against rather than a list of words typed in here, so a card that
    // started quoting a source the catalogue gains tomorrow fails on the day it
    // lands. Every group the record cites and not the one the card's floors come
    // from, because the spacing figure is `sowing`'s and its publishers are too.
    for (const units of [METRIC, IMPERIAL]) {
      for (const spec of containerSpecs(SEEDED_SPACE, SEEDED_CROPS, units)) {
        const planting = SEEDED_SPACE.plantings.find((held) => held.id === spec.plantingId);
        const record = SEEDED_CROPS.get(planting?.crop_slug ?? '');
        const cited = record === undefined ? [] : everyCitation(record);
        expect(cited.length).toBeGreaterThan(0);

        const drawn = [spec.summary, ...spec.blocks.map((block) => block.body)].join(' ');
        for (const source of cited) {
          expect(drawn).not.toContain(source.publisher);
          expect(drawn).not.toContain(source.locator);
        }
      }
    }
  });

  it('always draws all three blocks, in the order the system states them', () => {
    for (const spec of containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC)) {
      expect(spec.blocks.map((block) => block.heading)).toStrictEqual([
        'Material',
        'Fill',
        'Spacing',
      ]);
    }
  });

  it("reads the mark off the planting, which is where the gardener's answer lives", () => {
    const first = SEEDED_SPACE.plantings[0]!;
    const said: GardenSpace = {
      ...SEEDED_SPACE,
      plantings: [
        withSupplyMark(first, 'container', 'have_it'),
        ...SEEDED_SPACE.plantings.slice(1),
      ],
    };
    expect(containerSpecs(said, SEEDED_CROPS, METRIC)[0]?.mark).toBe('have_it');
  });
});

describe('outstandingCount', () => {
  it('counts unknown and need it the same way, because unknown is not fine', () => {
    const specs = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC);
    expect(outstandingCount(specs)).toBe(specs.length);

    const owned = containerSpecs(everythingOwned(SEEDED_SPACE), SEEDED_CROPS, METRIC);
    expect(outstandingCount(owned)).toBe(0);
  });
});
