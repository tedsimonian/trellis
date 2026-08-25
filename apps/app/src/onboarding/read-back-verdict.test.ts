import { guardFrostDates, loadClimateCells } from '@trellis/climate';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  ClimateCell,
  ContainerKind,
  Exposure,
  UnitPreferences,
  UnitSystem,
} from '@trellis/domain';
import { defaultUnitPreferences } from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type FoundPlace, type OnboardingAnswers } from './answers';
import { depthBands } from './bands';
import { readBackFrom } from './facts';

/**
 * Which crops the read-back's depth verdict is measured against, and what the
 * gardener is told on every depth a band table can produce.
 *
 * Captain's decision, 24 August 2026: the verdict compares the bed against **the
 * deepest rooting crop the product would actually offer that space**, and never
 * against the deepest in the whole catalogue.
 *
 * **The catalogue has a cliff in it rather than a spread, which is why this is a
 * measurement and not a preference.** Two curated records ask for 61 cm and
 * every other record asks for 30.5 cm or less. So the comparison set does not
 * shade the answer, it picks one of two numbers, and reading the whole catalogue
 * picked 61 for every gardener whatever they were describing. Four of the five
 * depth bands fall short of 61 in both unit systems, so four gardeners in five
 * were told their bed was shallow on the strength of a melon they never chose
 * and, in a pot or a tray, could never grow.
 *
 * **The whole ladder is walked rather than one rung sampled**, because a verdict
 * distribution stated from one example is an impression. Every one of the five
 * depth bands is put through both unit systems, and the count of deep-enough
 * verdicts is asserted per space. The two tables answer alike at every rung,
 * which is itself a claim worth holding: the metric table restates the record's
 * own twenty-four inches as sixty, and `depthSuffices` is what keeps the two
 * from disagreeing about one bed.
 *
 * **The cell is the real derived one**, for the reason `narrow-window.test.ts`
 * takes it: 3 May to 5 May is Minneapolis's own three-day melon window, and that
 * window is the whole of why the set moves between March and June. A cell typed
 * in here could be given any shape a claim needed.
 */

/** Where Minneapolis is, as `data/climate` keys it. */
const MINNEAPOLIS_KEY = '44.98,-93.26';

/** Every curated crop, which is the catalogue the offer is narrowed from. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

const METRIC: UnitPreferences = defaultUnitPreferences('DE');
const IMPERIAL: UnitPreferences = defaultUnitPreferences('US');

/** The two systems, so every claim below is made in both. */
const SYSTEMS: readonly (readonly [UnitSystem, UnitPreferences])[] = [
  ['metric', METRIC],
  ['imperial', IMPERIAL],
];

/** How many rungs a depth table has, which is the catalogue's own decision points. */
const FIVE_BANDS = 5;

/** How the deep-enough verdict opens, which is the only thing telling the two apart. */
const DEEP_ENOUGH = 'Deep enough';

/** The three spaces the correction is measured over. */
const OPEN_BED: readonly [Exposure, ContainerKind] = ['outdoor', 'raised_bed'];
const A_POT: readonly [Exposure, ContainerKind] = ['outdoor', 'pot'];
const A_TRAY: readonly [Exposure, ContainerKind] = ['indoor', 'windowsill_tray'];

/** Before the melons' three-day window, when an open bed can still take one. */
const IN_MARCH = new Date('2027-03-15T00:00:00.000Z');

/** After it, when nothing follows the 5 May close and both melons leave the offer. */
const IN_JUNE = new Date('2027-06-01T00:00:00.000Z');

/** The cell, read once, as the app holds it after the terrain guard. */
let cell: ClimateCell;

beforeAll(async () => {
  const cells = await loadClimateCells();
  const derived = cells.get(MINNEAPOLIS_KEY);
  if (derived === undefined) throw new Error(`data/climate has no ${MINNEAPOLIS_KEY}.`);
  cell = guardFrostDates(derived).cell;
});

/** The place every space below stands in. */
function minneapolis(): FoundPlace {
  return {
    location: {
      latitude: 44.98,
      longitude: -93.26,
      label: 'Minneapolis',
      country: 'US',
      timezone: 'America/Chicago',
      source: 'gps',
    },
    climate: cell,
  };
}

/**
 * One space, answered as far as the read-back needs it.
 *
 * @param exposure - Outdoors, under glass or indoors.
 * @param containerKind - What the gardener will plant in.
 * @param depthBandId - Which depth they pressed.
 * @returns The answers.
 */
function spaceOf(
  exposure: Exposure,
  containerKind: ContainerKind,
  depthBandId: string,
): OnboardingAnswers {
  return {
    ...NO_ANSWERS,
    place: minneapolis(),
    exposure,
    containerKind,
    count: 1,
    depthBandId,
    sunHours: '6h_to_8h',
    beside: 'open',
    above: 'open_sky',
  };
}

/**
 * The verdict on this space at this depth, which is one of exactly two sentences.
 *
 * @param exposure - Outdoors, under glass or indoors.
 * @param containerKind - What the gardener will plant in.
 * @param depthBandId - Which depth they pressed.
 * @param units - The gardener's own units, which pick the band table.
 * @param today - The day the space is being described on.
 * @returns The line under the rows.
 * @throws {Error} Where the read-back stated no verdict at all.
 */
function verdictOn(
  exposure: Exposure,
  containerKind: ContainerKind,
  depthBandId: string,
  units: UnitPreferences,
  today: Date,
): string {
  const answers = spaceOf(exposure, containerKind, depthBandId);
  const line = readBackFrom(answers, units, CATALOGUE, today)?.depthLine ?? '';
  if (line === '') throw new Error(`No verdict for a ${containerKind} at ${depthBandId}.`);
  return line;
}

/**
 * How many of the five depth bands read deep enough for this space.
 *
 * @param space - The exposure and the container kind.
 * @param system - Which band table, and the units it is read in.
 * @param today - The day the space is being described on.
 * @returns The count, out of five.
 */
function deepEnoughBands(
  space: readonly [Exposure, ContainerKind],
  system: readonly [UnitSystem, UnitPreferences],
  today: Date,
): number {
  const [exposure, containerKind] = space;
  const [table, units] = system;
  const verdicts = depthBands(table).map((band) =>
    verdictOn(exposure, containerKind, band.id, units, today),
  );
  return verdicts.filter((line) => line.startsWith(DEEP_ENOUGH)).length;
}

/**
 * Which crop the verdict names for this space, whichever rung it is read at.
 *
 * Both sentences name the deepest crop on offer, so the deepest rung will do and
 * the answer is the same on every one of them.
 *
 * @param space - The exposure and the container kind.
 * @param today - The day the space is being described on.
 * @returns The crop's own common name, lowered.
 * @throws {Error} Where the verdict names no curated crop at all.
 */
function deepestNamed(space: readonly [Exposure, ContainerKind], today: Date): string {
  const bands = depthBands('metric');
  const line = verdictOn(space[0], space[1], bands[0]?.id ?? '', METRIC, today).toLowerCase();
  const named = CATALOGUE.map((crop) => crop.common_name.toLowerCase()).find((crop) =>
    line.includes(crop),
  );
  if (named === undefined) throw new Error(`The verdict named no crop: ${line}`);
  return named;
}

describe('every depth band, in both unit systems', () => {
  it.each(SYSTEMS)('states one verdict on every rung in %s, and never nothing', (table, units) => {
    // Five rungs and never four: the table gained its twenty-four inch rung when
    // the curated catalogue's own deepest decision point did.
    expect(depthBands(table).length).toBe(FIVE_BANDS);
    for (const band of depthBands(table)) {
      expect(verdictOn('outdoor', 'raised_bed', band.id, units, IN_MARCH).length).toBeGreaterThan(
        0,
      );
    }
  });
});

describe('what the narrowed comparison set moves', () => {
  it.each(SYSTEMS)('leaves an open bed in March measured against the melon in %s', (...system) => {
    // The specimen the design card draws, and the correction deliberately does
    // not rescue it: an open Minneapolis bed in March really can grow a
    // cantaloupe, so the melon is in that gardener's own set and 45 cm really is
    // shallow for it.
    expect(deepestNamed(OPEN_BED, IN_MARCH)).toBe('cantaloupe');
    expect(deepEnoughBands(OPEN_BED, system, IN_MARCH)).toBe(1);
  });

  it.each(SYSTEMS)('measures the same bed in June against the courgette in %s', (...system) => {
    // Both 61 cm records are gone by 1 June: their outdoor sowing runs 3 May to
    // 5 May and nothing follows it. So one bed is measured against two different
    // crops in one year, which is the honest answer both times.
    expect(deepestNamed(OPEN_BED, IN_JUNE)).toBe('courgette');
    expect(deepEnoughBands(OPEN_BED, system, IN_JUNE)).toBe(2);
  });

  it.each(SYSTEMS)('measures a pot against what a pot can hold in %s', (...system) => {
    expect(deepestNamed(A_POT, IN_MARCH)).toBe('aubergine');
    expect(deepEnoughBands(A_POT, system, IN_MARCH)).toBe(2);
  });

  it.each(SYSTEMS)('reverses the whole ladder on a windowsill tray in %s', (...system) => {
    // The tray is where the correction bites hardest: every rung reads deep
    // enough, because the deepest crop the product would offer a tray is the
    // basil at 10.2 cm. Against the whole catalogue not one rung did.
    expect(deepestNamed(A_TRAY, IN_MARCH)).toBe('basil');
    expect(deepEnoughBands(A_TRAY, system, IN_MARCH)).toBe(FIVE_BANDS);
  });
});

describe('the verdict itself', () => {
  it.each(SYSTEMS)('promises no list the gardener has not made in %s', (table, units) => {
    // Step 3 of 7, and the list is made at step 7. The sentence was never about
    // a list either: the figure under it is read off a crop record.
    for (const band of depthBands(table)) {
      expect(verdictOn('outdoor', 'raised_bed', band.id, units, IN_MARCH)).not.toContain(
        'your list',
      );
    }
  });

  it('says nothing at all where no place has been answered', () => {
    // A space with no cell has nothing to narrow against, so it is offered
    // nothing and the line is silent rather than falling back to the catalogue.
    const bands = depthBands('metric');
    const nowhere: OnboardingAnswers = {
      ...spaceOf('outdoor', 'raised_bed', bands[0]?.id ?? ''),
      place: null,
    };
    const read = readBackFrom(nowhere, METRIC, CATALOGUE, IN_MARCH);
    expect(read?.rows.length).toBeGreaterThan(0);
    expect(read?.depthLine).toBe('');
  });
});
