import {
  WEEKLY_RELEASE_CAP_BY_TIME_BUDGET,
  WEEKLY_RELEASE_WINDOW_DAYS,
  type Forecast,
  type GardenSpace,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { SEEDED_SPACE } from '../garden/garden.test-helper';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { reforecastSeason, replannedSeason, restedSeason } from './replan';
import { REPLAN_BUDGET, SECOND_BED, dayAt, secondBed, seededCrops } from './season.test-helper';

/**
 * Rebuilding a plan when a space is added, which is the captain's decision of
 * 12 August 2026 expressed as a test.
 *
 * Three claims, and the notice on the Tasks screen rests on all three. Every day
 * the gardener has already lived through survives untouched. The new space is
 * planned against the same week as the old one rather than against a fresh one.
 * And what that costs is counted, so the gardener is told rather than having
 * their plan quietly rewritten.
 *
 * The fourth claim is the one that keeps the notice honest: a rebuild that
 * changes nothing must report nothing moved. Without it the strip would appear
 * every time anything touched the season.
 */

/** The first day of the season, which the baseline plan is built from. */
const FIRST_DAY = dayAt(0);

/** The day the second bed is added on, which is one day into the plan. */
const ADDED_ON = dayAt(1);

/**
 * One rebuild, against the committed weather.
 *
 * @param wire - The plan as it stands.
 * @param spaces - Every space the new plan covers.
 * @param today - The day it is being rebuilt on.
 * @returns The plan to store.
 */
function planned(
  wire: WireSeededSeason,
  spaces: readonly GardenSpace[],
  today: string,
): WireSeededSeason {
  return {
    ...replannedSeason({
      wire,
      spaces,
      crops: seededCrops(),
      forecast: wire.forecast,
      today,
      answered: new Set(),
      added: { noun: 'space', count: 1 },
    }),
  };
}

/**
 * The plan the gardener already had: one bed, built under the band from day one.
 *
 * Built rather than taken from the committed artefact, because that artefact was
 * planned with nobody asked how long their week is. A plan that never met the
 * cap has already overspent it, so every day after the seam would come back
 * empty and a second bed would have nothing to displace.
 *
 * @returns The plan.
 */
function baseline(): WireSeededSeason {
  return planned({ ...SEEDED_SEASON, timeBudget: REPLAN_BUDGET }, SEEDED_SEASON.spaces, FIRST_DAY);
}

/** What a rebuild says it moved, which every plan this module writes has. */
function moved(season: WireSeededSeason): number {
  const replan = season.replan;
  if (replan === null) throw new Error('A rebuilt plan with no account of itself.');
  return replan.movedJobs;
}

/** How many jobs a plan released into one space, over the whole season. */
function releasedIn(season: WireSeededSeason, spaceId: string): number {
  return season.days.reduce(
    (total, day) =>
      total + day.released.filter((candidate) => candidate.garden_space_id === spaceId).length,
    0,
  );
}

/**
 * How many jobs the first week of a plan handed the gardener, across every space.
 *
 * Exactly `WEEKLY_RELEASE_WINDOW_DAYS` days, because that is the trailing window
 * the cap is counted across, so one week of the plan is one whole spend of it.
 *
 * Both halves of each day, because both spent the week. A card the same walk
 * later took back went out, stood on the day screen and took its slot; the
 * ledger the cap is counted against never loses it, so a count that read
 * `released` alone would report the week as underspent and say the cap had not
 * been reached.
 *
 * @param season - The plan.
 * @returns The count.
 */
function handedOverInFirstWeek(season: WireSeededSeason): number {
  return season.days
    .slice(0, WEEKLY_RELEASE_WINDOW_DAYS)
    .reduce((total, day) => total + day.released.length + day.withdrawn.length, 0);
}

/** Every job a plan released from a day onward, keyed by the day it landed on. */
function fromDay(season: WireSeededSeason, date: string): readonly number[] {
  return season.days.filter((day) => day.date >= date).map((day) => day.released.length);
}

describe('adding a space to a plan already under way', () => {
  it('keeps every day the gardener has already lived through exactly as it was', () => {
    const before = baseline();
    const after = planned(before, [...before.spaces, secondBed()], ADDED_ON);

    // The same objects and not merely equal ones, which is the strongest way to
    // say a past day was not rebuilt. The diary files against these days, so a
    // rebuild that rewrote one would rewrite a record of what was done.
    expect(after.days.filter((day) => day.date < ADDED_ON)).toStrictEqual(
      before.days.filter((day) => day.date < ADDED_ON),
    );
    expect(after.days[0]).toBe(before.days[0]);
  });

  it('plans the new space rather than only recording it', () => {
    const after = planned(baseline(), [...SEEDED_SEASON.spaces, secondBed()], ADDED_ON);

    expect(after.spaces.map((space) => space.id)).toContain(SECOND_BED);
    expect(releasedIn(after, SECOND_BED)).toBeGreaterThan(0);
  });

  it('spends the one week the gardener has, not one week per space', () => {
    const before = baseline();
    const after = planned(before, [...before.spaces, secondBed()], ADDED_ON);
    const cap = WEEKLY_RELEASE_CAP_BY_TIME_BUDGET[REPLAN_BUDGET];

    // Measured over the first week of the plan, which is exactly the trailing
    // window the budget is counted over, so one week of it is one whole spend.
    // The plan itself now runs to the end of the season, which is what the
    // captain settled on 13 August 2026, so counting the whole run would be
    // measuring every week at once. Two beds under one cap release no more than
    // one bed did.
    expect(handedOverInFirstWeek(after)).toBe(cap);
    expect(fromDay(after, ADDED_ON)).not.toStrictEqual(fromDay(before, ADDED_ON));
  });

  it('counts what the new space cost work already promised', () => {
    const before = baseline();
    const after = planned(before, [...before.spaces, secondBed()], ADDED_ON);

    // The accepted cost, stated as a measurement. The exact figure follows the
    // curated data, so the claim is that some already-promised work moved and
    // that the plan says so on the day it happened.
    expect(moved(after)).toBeGreaterThan(0);
    // Unsaid, because the line belongs to the first day the day screen is
    // opened afterwards rather than to the day the rebuild happened, and this
    // gardener is still on the Garden tab.
    expect(after.replan?.saidOn).toBeNull();
    expect(releasedIn(after, SEEDED_SPACE.id)).toBeLessThan(releasedIn(before, SEEDED_SPACE.id));
  });

  it('moves nothing when the garden did not change', () => {
    const before = baseline();
    const again = planned(before, before.spaces, ADDED_ON);

    // The rebuild handed the same garden, the same weather and the same week it
    // already spent. It has to land in the same place, or the notice would go up
    // whenever anything at all touched the season. This is also the only way the
    // trailing week is proved to have been handed over: a rebuild that forgot it
    // would find the week empty and release more.
    expect(moved(again)).toBe(0);
    expect(fromDay(again, ADDED_ON)).toStrictEqual(fromDay(before, ADDED_ON));
  });

  it('moves nothing where nobody was asked how long their week is', () => {
    const after = planned(SEEDED_SEASON, [...SEEDED_SEASON.spaces, secondBed()], ADDED_ON);

    // The committed season carries no band, which is what "nobody asked" means.
    // With no shared cap there is nothing for the new bed to take, so it is
    // planned alongside the first rather than out of it, and the gardener is
    // told nothing because nothing happened to them.
    expect(releasedIn(after, SECOND_BED)).toBeGreaterThan(0);
    expect(moved(after)).toBe(0);
  });

  it('keeps the weather behind today and plans against the fresh forecast ahead of it', () => {
    const before = baseline();
    const after = planned(before, [...before.spaces, secondBed()], ADDED_ON);

    // Both halves, spliced at today. The day header and the diary read a weather
    // row by date, so dropping the half behind today would blank the weather on
    // every day already lived through.
    expect(after.forecast.days.map((day) => day.date)).toStrictEqual(
      before.forecast.days.map((day) => day.date),
    );
  });

  it('carries the curated record for every crop either space plants', () => {
    const after = planned(baseline(), [...SEEDED_SEASON.spaces, secondBed()], ADDED_ON);
    const planted = new Set(
      after.spaces.flatMap((space) => space.plantings.map((planting) => planting.crop_slug)),
    );

    for (const slug of planted) expect(Object.keys(after.crops)).toContain(slug);
  });
});

/**
 * The same rebuild under a fresher forecast, which is the captain's decision of
 * 14 August 2026.
 *
 * Two claims, and they are the two halves of that decision. The plan really is
 * rebuilt, so a gardener is never told what to do on weather nobody checked.
 * And the account of the last rebuild is left exactly as it was, because
 * `planMovedLine` says "to fit your new space in" and no space was added; the
 * design system has no sentence for a weather-driven rebuild and this file must
 * not invent one.
 */
describe('a plan rebuilt on a fresher forecast', () => {
  /**
   * The committed forecast under enough rain to change what the engine releases.
   *
   * Read off the curated records rather than chosen: at more rain in one day
   * than the thirstiest crop asks for in a week, every watering job is covered
   * and the rebuilt plan cannot be the plan the stored forecast produced.
   *
   * @param wire - The season whose forecast is being wetted.
   * @returns The forecast.
   */
  function soaked(wire: WireSeededSeason): Forecast {
    const wettest = Math.max(
      ...Object.values(wire.crops).map((crop) => crop.water.water_mm_per_week.min),
    );
    return {
      ...wire.forecast,
      days: wire.forecast.days.map((day) => ({
        ...day,
        precipitation_mm: wettest,
        precipitation_probability: 1,
      })),
    };
  }

  /**
   * One rebuild on fresher weather.
   *
   * @param wire - The plan as it stands.
   * @returns The plan to store.
   */
  function reforecast(wire: WireSeededSeason): WireSeededSeason {
    return reforecastSeason({
      wire,
      spaces: wire.spaces,
      crops: seededCrops(),
      forecast: soaked(wire),
      today: ADDED_ON,
      answered: new Set(),
    });
  }

  it('rebuilds the days from today', () => {
    const before = baseline();

    expect(fromDay(reforecast(before), ADDED_ON)).not.toStrictEqual(fromDay(before, ADDED_ON));
  });

  it('keeps every day the gardener has already lived through', () => {
    const before = baseline();

    const after = reforecast(before);

    expect(after.days.filter((day) => day.date < ADDED_ON)).toStrictEqual(
      before.days.filter((day) => day.date < ADDED_ON),
    );
  });

  it('says nothing about what moved, because no space was added', () => {
    // The plan the gardener was already told about, from the day a space really
    // was added. A forecast arriving must not overwrite that account with a
    // count the day would narrate under the wrong words.
    const told = planned(baseline(), [...SEEDED_SEASON.spaces, secondBed()], ADDED_ON);

    expect(reforecast(told).replan).toStrictEqual(told.replan);
  });
});

/**
 * A frost card a fresher forecast overtook, on the device.
 *
 * The retirement itself is `supersededWeatherTasks` and is proved in the task
 * engine. What is proved here is the half only the caller can do: the day the
 * stale card was released on is behind today, so the replay never emits it and
 * the rebuild has to take the card out of it. That, and the one card it must
 * never take out.
 */
describe('a frost card a fresher forecast overtook', () => {
  /** Two days into the plan, which is one night ahead of the rebuild. */
  const FROSTY_NIGHT = dayAt(2);

  /**
   * The committed forecast with one frosty night in it, at a stated band.
   *
   * @param wire - The season whose forecast is being chilled.
   * @param band - The band that night carries.
   * @param probability - How likely the frost is.
   * @returns The forecast.
   */
  function frosty(
    wire: WireSeededSeason,
    band: 'elevated' | 'high',
    probability: number,
  ): Forecast {
    return {
      ...wire.forecast,
      days: wire.forecast.days.map((day) =>
        day.date === FROSTY_NIGHT
          ? { ...day, frost_probability: probability, frost_band: band, temperature_min_c: -1 }
          : day,
      ),
    };
  }

  /**
   * One rebuild against a stated band, on a stated day.
   *
   * @param wire - The plan as it stands.
   * @param band - The band the fresh forecast carries.
   * @param probability - How likely the frost is.
   * @param today - The day the rebuild happens on.
   * @param answered - The jobs the gardener has already settled.
   * @returns The plan to store.
   */
  function chilled(
    wire: WireSeededSeason,
    band: 'elevated' | 'high',
    probability: number,
    today: string,
    answered: ReadonlySet<string> = new Set(),
  ): WireSeededSeason {
    return reforecastSeason({
      wire,
      spaces: wire.spaces,
      crops: seededCrops(),
      forecast: frosty(wire, band, probability),
      today,
      answered,
    });
  }

  /** The frost card one day of a plan released, where it released one. */
  function frostCardOn(wire: WireSeededSeason, date: string) {
    return wire.days
      .find((day) => day.date === date)
      ?.released.find((candidate) => candidate.family === 'frost.protect');
  }

  /** The plan that first warned about the night, at the elevated band. */
  const warned = chilled(SEEDED_SEASON, 'elevated', 0.45, FIRST_DAY);

  it('warns about the night on the day it first sees it', () => {
    expect(frostCardOn(warned, FIRST_DAY)?.urgency).toBe(4);
  });

  it('takes the stale card off the day it was released on', () => {
    // That day is behind today, so the replay never emits it and nothing under
    // `replaySeason` can drop the card. Left in, the gardener would read a
    // warning naming one band beside its replacement naming another.
    const sharper = chilled(warned, 'high', 0.75, ADDED_ON);

    expect(frostCardOn(sharper, FIRST_DAY)).toBeUndefined();
    expect(frostCardOn(sharper, ADDED_ON)?.urgency).toBe(5);
  });

  it('keeps a card the gardener has already answered, wherever it sits', () => {
    // The failure this stands against is silent and cannot be undone: the diary
    // is written from the cards on the days behind today, so dropping one takes
    // an entry for work the gardener really did off the book for good.
    const card = frostCardOn(warned, FIRST_DAY);
    const sharper = chilled(warned, 'high', 0.75, ADDED_ON, new Set([card?.id ?? '']));

    expect(frostCardOn(sharper, FIRST_DAY)?.id).toBe(card?.id);
  });
});

describe('a bed the gardener has rested, against the one week they have', () => {
  /**
   * The same rebuild resting takes, which is the whole garden and says nothing.
   *
   * `restedSeason` is `quietlyRebuilt`, so there is no moved-jobs line to read
   * and nothing to assert about one: what a rested bed costs the plan is the
   * work the other beds get back, and that is counted off the days.
   *
   * @param wire - The plan as it stands.
   * @param spaces - Every space the new plan covers, resting ones included.
   * @param today - The day it is being rebuilt on.
   * @returns The plan to store.
   */
  function rested(
    wire: WireSeededSeason,
    spaces: readonly GardenSpace[],
    today: string,
  ): WireSeededSeason {
    return restedSeason({
      wire,
      spaces,
      crops: seededCrops(),
      forecast: wire.forecast,
      today,
      answered: new Set(),
    });
  }

  /** The second bed, resting since the day it was rested on. */
  function atRest(): GardenSpace {
    return { ...secondBed(), resting_since: ADDED_ON };
  }

  it('releases nothing at all for it, on any day of the season', () => {
    const both = planned(baseline(), [...SEEDED_SEASON.spaces, secondBed()], ADDED_ON);
    const after = rested(both, [...SEEDED_SEASON.spaces, atRest()], ADDED_ON);

    // The days behind the rebuild keep what they released, because a rebuild
    // never rewrites a day the gardener has lived through, so the count is
    // taken from the day the bed went to rest.
    const stillAsking = after.days
      .filter((day) => day.date >= ADDED_ON)
      .flatMap((day) => day.released)
      .filter((candidate) => candidate.garden_space_id === SECOND_BED);
    expect(stillAsking).toEqual([]);
    expect(releasedIn(both, SECOND_BED)).toBeGreaterThan(0);
  });

  it('gives the week it was spending back to the bed still being tended', () => {
    // The captain's sentence has two halves and this is the second: "a resting
    // space generates nothing and spends none of the weekly time budget". The
    // first half alone would be satisfied by a bed that went quiet and went on
    // holding a share of the cap, which is exactly what a gardener who rested a
    // bed would notice and could not name.
    const both = planned(baseline(), [...SEEDED_SEASON.spaces, secondBed()], ADDED_ON);
    const after = rested(both, [...SEEDED_SEASON.spaces, atRest()], ADDED_ON);
    const tended = SEEDED_SPACE.id;

    const sharing = both.days
      .filter((day) => day.date >= ADDED_ON)
      .flatMap((day) => day.released)
      .filter((candidate) => candidate.garden_space_id === tended).length;
    const alone = after.days
      .filter((day) => day.date >= ADDED_ON)
      .flatMap((day) => day.released)
      .filter((candidate) => candidate.garden_space_id === tended).length;

    expect(alone).toBeGreaterThan(sharing);
  });

  it('is the same rebuild in the other direction when the bed starts again', () => {
    // Nothing about resting is a state the plan has to remember: what makes a
    // bed rest is a field on the space, and this is the plan drawn on the garden
    // as it now stands. So starting again is the same call with the field gone.
    const both = planned(baseline(), [...SEEDED_SEASON.spaces, secondBed()], ADDED_ON);
    const asleep = rested(both, [...SEEDED_SEASON.spaces, atRest()], ADDED_ON);
    const awake = rested(asleep, [...SEEDED_SEASON.spaces, secondBed()], ADDED_ON);

    expect(
      awake.days
        .filter((day) => day.date >= ADDED_ON)
        .flatMap((day) => day.released)
        .filter((candidate) => candidate.garden_space_id === SECOND_BED).length,
    ).toBeGreaterThan(0);
  });
});
