import { CONTAINER_KIND_NAMES, formatMeasurement, defaultUnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { SHOW_THE_REASON, showTheReasonLabel } from './copy';
import { SEEDED_CROPS, SEEDED_SPACE } from './garden.test-helper';
import type { SupplyMarks } from './marks';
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

/** Nothing has been said about owning anything, which is where every planting starts. */
const NOTHING_SAID: SupplyMarks = {};

describe('containerSpecs', () => {
  it('states the depth and volume floors the crop record publishes', () => {
    const specs = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC, NOTHING_SAID);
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

  it('asks its question about the container the gardener actually planted into', () => {
    const specs = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC, NOTHING_SAID);

    for (const spec of specs) {
      const container = SEEDED_SPACE.containers.find((held) =>
        SEEDED_SPACE.plantings.some(
          (planting) => planting.id === spec.plantingId && planting.container_id === held.id,
        ),
      );
      const expected =
        container?.kind === 'ground'
          ? SHOW_THE_REASON
          : showTheReasonLabel(CONTAINER_KIND_NAMES[container?.kind ?? 'pot']);
      expect(spec.reasonLabel).toBe(expected);
      // A disclosure label is a question or the word hide, never a command.
      expect(spec.reasonLabel.endsWith('?')).toBe(true);
    }
  });

  it('writes the same floors in the units the gardener chose', () => {
    const metric = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC, NOTHING_SAID);
    const imperial = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, IMPERIAL, NOTHING_SAID);
    expect(imperial[0]?.summary).not.toBe(metric[0]?.summary);
  });

  it('states the published spacing range as a range and never as a midpoint', () => {
    const specs = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC, NOTHING_SAID);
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

  it('cites where every figure came from, publisher and locator', () => {
    const specs = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC, NOTHING_SAID);
    const why = specs[0]?.blocks.find((block) => block.heading === 'Why');
    expect(why?.body).toContain('Extension');
    expect(why?.body.length).toBeGreaterThan(0);
  });

  it('always draws all four blocks, in the order the system states them', () => {
    for (const spec of containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC, NOTHING_SAID)) {
      expect(spec.blocks.map((block) => block.heading)).toStrictEqual([
        'Material',
        'Fill',
        'Spacing',
        'Why',
      ]);
    }
  });

  it('lets what the gardener said on this device outrank what the record holds', () => {
    const first = SEEDED_SPACE.plantings[0]!;
    const said: SupplyMarks = { [first.id]: 'have_it' };
    const marked = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC, said);
    expect(marked[0]?.mark).toBe('have_it');
  });
});

describe('outstandingCount', () => {
  it('counts unknown and need it the same way, because unknown is not fine', () => {
    const specs = containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC, NOTHING_SAID);
    expect(outstandingCount(specs)).toBe(specs.length);

    const everything: SupplyMarks = Object.fromEntries(
      SEEDED_SPACE.plantings.map((planting): readonly [string, 'have_it'] => [
        planting.id,
        'have_it',
      ]),
    );
    expect(outstandingCount(containerSpecs(SEEDED_SPACE, SEEDED_CROPS, METRIC, everything))).toBe(
      0,
    );
  });
});
