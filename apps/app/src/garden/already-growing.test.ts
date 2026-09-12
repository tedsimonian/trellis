import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  canHoldAFinalPosition,
  defaultUnitPreferences,
  isFinalPosition,
  minutesAWeekOf,
  type Container,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { lengthIn } from '../onboarding/bands';
import { shortlistFor, type SpaceFacts } from '../onboarding/shortlist';
import {
  growingList,
  growingListForContainer,
  growingPlanting,
  growingPlantings,
  opensTheGrowingList,
} from './already-growing';
import { gardenSpaceOf } from './garden.test-helper';

/**
 * What a gardener can say is already growing in a container they are describing.
 *
 * The two claims worth holding are the two departures from the plant list, and
 * both are tested from the direction of what this list refuses to hide rather
 * than only from what it shows: a crop the product could build no sowing job for
 * is still on it, and a crop whose only trouble is a closed sowing window is on
 * the group that fits.
 *
 * Nothing here reads a purpose, and that is the whole reason the question could
 * be asked at step 3 at all. There is no purpose on `SpaceFacts` to pass, so the
 * claim is made by the shape rather than by an assertion.
 */

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, as the list this narrowing reads. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** Late enough that every sowing window in the catalogue has shut. */
const OCTOBER = new Date('2027-10-31T00:00:00.000Z');

/** Early enough that most of the catalogue can still be sown. */
const APRIL = new Date('2027-04-15T00:00:00.000Z');

/**
 * The one month of the Minneapolis year the plant list is quiet about a crop.
 *
 * Measured over every exposure, every container kind and every other month of
 * 2027 on 29 August 2026: nasturtium and sunflower are the two crops the
 * shortlist and the plant list both drop on 15 May, because each marks a sowing
 * figure the mid-May window would have to be dated from as low confidence.
 */
const MAY = new Date('2027-05-15T00:00:00.000Z');

/** One open raised bed, deep enough for most of the catalogue. */
function bed(overrides: Partial<SpaceFacts> = {}): SpaceFacts {
  return {
    exposure: 'outdoor',
    containers: [{ kind: 'raised_bed', depthCm: 30.5 }],
    sunHours: 8,
    climate: MINNEAPOLIS,
    today: APRIL,
    ...overrides,
  };
}

/** The narrowing for those facts. */
function listFor(facts: SpaceFacts) {
  return growingList({
    catalogue: CATALOGUE,
    facts,
    depthOf: (centimetres) => lengthIn(centimetres, UNITS),
    containerName: 'raised bed',
  });
}

describe('the list of what is already growing', () => {
  it('offers nothing, because the gardener is naming rather than choosing', () => {
    const list = listFor(bed());

    expect(list.offered).toStrictEqual([]);
    expect(list.size).toBe(0);
    expect(list.offeredNothingBecause).toBeNull();
  });

  it('holds every curated crop exactly once, whatever the bed and whatever the day', () => {
    for (const facts of [
      bed(),
      bed({ today: MAY }),
      bed({ today: OCTOBER }),
      bed({ exposure: 'greenhouse' }),
      bed({ exposure: 'indoor', containers: [{ kind: 'windowsill_tray', depthCm: 8 }] }),
    ]) {
      const list = listFor(facts);
      const named = [...list.fits, ...list.struggles].map((row) => row.crop.slug);

      expect(new Set(named).size).toBe(named.length);
      expect([...named].sort()).toStrictEqual(CATALOGUE.map((crop) => crop.slug).sort());
    }
  });

  it('keeps a crop the product could build no sowing job for, where the plant list drops it', () => {
    // The plant list drops a crop whose sowing figures the record marks low
    // confidence, because a crop it can say nothing about is a crop it cannot
    // offer. A plant already in the ground needs no sowing job, so refusing to
    // let the gardener name one would be the product hiding something it can
    // see, and the difference between the two lists is exactly those crops.
    const facts = bed({ today: MAY });
    const plantList = shortlistFor({
      catalogue: CATALOGUE,
      facts,
      // What setting up passes, which excludes no category at all, so the two
      // lists differ by the silenced crops and by nothing else.
      purpose: 'trying_it',
      minutesAWeek: minutesAWeekOf(TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus),
      depthOf: (centimetres) => lengthIn(centimetres, UNITS),
      containerName: 'raised bed',
    });
    const onThePlantList = new Set(
      [...plantList.offered, ...plantList.fits, ...plantList.struggles].map((row) => row.crop.slug),
    );
    const list = listFor(facts);
    const named = new Set([...list.fits, ...list.struggles].map((row) => row.crop.slug));
    const silenced = CATALOGUE.filter((crop) => !onThePlantList.has(crop.slug));

    expect(silenced.map((crop) => crop.slug).sort()).toStrictEqual(['nasturtium', 'sunflower']);
    for (const crop of silenced) expect(named.has(crop.slug)).toBe(true);
  });

  it('says nothing about a sowing window, because nobody is going to sow it', () => {
    // On the last day of October every window in the catalogue has shut, so a
    // list that read the calendar would put the whole catalogue on the
    // struggling group. What is left is the five refusals that are facts about
    // the place, and every one of those is still true of a plant standing there.
    const late = listFor(bed({ today: OCTOBER }));
    const spring = listFor(bed());

    expect(late.struggles.map((row) => row.crop.slug)).toStrictEqual(
      spring.struggles.map((row) => row.crop.slug),
    );
  });

  it('still says a bed is too shallow, because that stays true of a plant in it', () => {
    const shallow = listFor(bed({ containers: [{ kind: 'raised_bed', depthCm: 10 }] }));

    expect(shallow.struggles.length).toBeGreaterThan(0);
    for (const row of shallow.struggles) expect(row.struggle).not.toBeNull();
  });

  it('opens each fitting row with the maturity clause the crop publishes', () => {
    const first = listFor(bed()).fits[0];
    if (first === undefined) throw new Error('The list offered nothing at all.');

    expect(first.struggle).toBeNull();
    expect(first.reason.endsWith('.')).toBe(true);
  });

  it('sorts both groups by name, because nothing here ranks a crop', () => {
    const list = listFor(bed());
    const names = list.fits.map((row) => row.crop.common_name);

    expect(names).toStrictEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});

describe('which press opens it', () => {
  it('is the yes on question six and nothing else', () => {
    expect(opensTheGrowingList('alreadyGrowing', 'yes')).toBe(true);
    expect(opensTheGrowingList('alreadyGrowing', 'no')).toBe(false);
    expect(opensTheGrowingList('alreadyFilled', 'yes')).toBe(false);
  });
});

/** One space holding one bed, for the container-flow reading of the same list. */
const SPACE = gardenSpaceOf({
  id: 'space-1',
  name: 'Back beds',
  containers: [{ id: 'space-1-bed' }],
});

describe('the same list for a container joining a bed', () => {
  it('reads the container being described rather than the ones already there', () => {
    const deep = SPACE.containers[0];
    if (deep === undefined) throw new Error('The fixture holds no container.');
    const shallow = { ...deep, id: 'space-1-tray', depth_cm: 8 };

    const forDeep = growingListForContainer({
      space: SPACE,
      container: deep,
      climate: MINNEAPOLIS,
      catalogue: CATALOGUE,
      depthOf: (centimetres) => lengthIn(centimetres, UNITS),
      today: APRIL,
    });
    const forShallow = growingListForContainer({
      space: SPACE,
      container: shallow,
      climate: MINNEAPOLIS,
      catalogue: CATALOGUE,
      depthOf: (centimetres) => lengthIn(centimetres, UNITS),
      today: APRIL,
    });

    expect(forShallow.struggles.length).toBeGreaterThan(forDeep.struggles.length);
  });
});

/** A crop that is in every curated catalogue this repository ships. */
function cropNamed(slug: string): CropRecord {
  const crop = CROP_CATALOGUE[slug];
  if (crop === undefined) throw new Error(`No curated record for ${slug}.`);
  return crop;
}

describe('the plant a name writes', () => {
  it('is already growing rather than something to sow', () => {
    const container = SPACE.containers[0];
    if (container === undefined) throw new Error('The fixture holds no container.');
    const planting = growingPlanting({
      id: 'space-1-bed-growing-radish',
      container,
      canHoldAFinalPosition: true,
      crop: cropNamed('radish'),
      sharing: 1,
      today: '2027-04-15',
    });

    expect(planting.status).toBe('active');
    expect(planting.source).toBe('seedling');
    expect(planting.current_stage_key).toBe('seedling');
    expect(planting.started_on).toBe('2027-04-15');
    expect(planting.stage_entered_on).toBe('2027-04-15');
  });

  it('is standing in the open where the container is a final position', () => {
    const container = SPACE.containers[0];
    if (container === undefined) throw new Error('The fixture holds no container.');
    expect(canHoldAFinalPosition('outdoor')).toBe(true);
    expect(isFinalPosition(container.kind)).toBe(true);

    expect(
      growingPlanting({
        id: 'one',
        container,
        canHoldAFinalPosition: true,
        crop: cropNamed('radish'),
        sharing: 1,
        today: '2027-04-15',
      }).raised_under_cover,
    ).toBe(false);
  });

  it('is under cover where the container is a tray on a sill', () => {
    const bed = SPACE.containers[0];
    if (bed === undefined) throw new Error('The fixture holds no container.');
    const tray: Container = { ...bed, id: 'tray', kind: 'windowsill_tray' };

    expect(
      growingPlanting({
        id: 'one',
        container: tray,
        canHoldAFinalPosition: false,
        crop: cropNamed('radish'),
        sharing: 1,
        today: '2027-04-15',
      }).raised_under_cover,
    ).toBe(true);
  });

  it('shares the container between every crop named, rather than filling it with each', () => {
    const container = SPACE.containers[0];
    if (container === undefined) throw new Error('The fixture holds no container.');
    const alone = growingPlantings({
      idPrefix: 'p',
      container,
      exposure: 'outdoor',
      catalogue: CROP_CATALOGUE,
      named: ['radish'],
      today: '2027-04-15',
    });
    const shared = growingPlantings({
      idPrefix: 'p',
      container,
      exposure: 'outdoor',
      catalogue: CROP_CATALOGUE,
      named: ['radish', 'lettuce'],
      today: '2027-04-15',
    });

    expect(alone).toHaveLength(1);
    expect(shared).toHaveLength(2);
    expect(shared[0]?.quantity).toBeLessThan(alone[0]?.quantity ?? 0);
  });

  it('leaves out a name no curated record answers to', () => {
    const container = SPACE.containers[0];
    if (container === undefined) throw new Error('The fixture holds no container.');

    expect(
      growingPlantings({
        idPrefix: 'p',
        container,
        exposure: 'outdoor',
        catalogue: CROP_CATALOGUE,
        named: ['radish', 'nothing-is-curated-for-this'],
        today: '2027-04-15',
      }),
    ).toHaveLength(1);
  });
});
