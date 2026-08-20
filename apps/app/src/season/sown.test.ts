import type { TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason, seasonFromWire, type Season } from '../day/season';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import type { AnswerLog, AnswerRecord } from '../record/answers';
import { resownSeason } from './replan';
import { chosenGarden, dayAt, firstSowingJob, seededCrops } from './season.test-helper';
import { forecastStillReaches, sowingsFrom, withSowings } from './sown';

/**
 * A seed going into the ground, which is the one event in the product that can
 * move a planting from `planned` to `active`.
 *
 * Two fixtures, because the two halves of this are different questions. The
 * committed season already holds one radish sowing the gardener has chosen and
 * not yet made, so it is what proves the rule reads an answer correctly. It
 * cannot prove what the bridge is for, because three of its four plantings are
 * already growing and its week is already spent on them.
 *
 * So the second fixture is the same garden as a real gardener's own: every
 * planting chosen and nothing in the ground, which is what both paths through
 * the app write. That garden offers six jobs across two days of fifty-eight,
 * which is the shape the walkthrough of 19 August 2026 measured on three live
 * gardens. Answering one of them takes it to sixty-nine jobs across all
 * fifty-eight days.
 *
 * Four of those six are sowings and two are the seed the sowings are made from.
 * It was four sowings and nothing else until 20 August 2026: this garden is set
 * up in mid August, so its radish window opened before it existed and the
 * acquisition family only ever spoke for a window still ahead. A plan of
 * nothing but sowings and no seed is what that reads like from the outside.
 *
 * Every identifier below is read off the season rather than typed, because the
 * three files behind the committed one move together and a date written here
 * would go stale in silence.
 */

/** The moment the answer was heard, which nothing under test reads. */
const HEARD_AT = '2026-08-18T09:00:00.000Z';

/**
 * The first sowing job the committed season offers.
 *
 * @param season - The season.
 * @returns The candidate.
 * @throws {Error} When the fixture no longer offers one, which would make every
 *         claim in this file vacuous rather than false.
 */
function sowingJob(season: Season): TaskCandidate {
  const job = season.days
    .flatMap((day) => day.released)
    .find((candidate) => candidate.family === 'sow.direct');
  if (job === undefined) throw new Error('The committed season offers no sowing job.');
  return job;
}

/**
 * The same season with an indoor sowing job offered for the basil.
 *
 * Built rather than found. The committed season is a late-summer window and
 * basil's indoor sowing window shuts in the spring, so no fixture in this
 * repository offers a `sow.indoor` job for it; what is under test here is a pure
 * mapping from the family the gardener answered to where the seed went, and the
 * candidate is the only part of the season it reads. Everything else is the
 * chosen garden as it stands, and the planting really is one of the four crops
 * the crop record settles nothing about.
 *
 * @param wire - The plan as it stands.
 * @returns The same plan with one more job on its first working day.
 */
function offeringAnIndoorSowing(wire: WireSeededSeason): WireSeededSeason {
  const direct = firstSowingJob(wire);
  const indoor = {
    ...direct,
    id: `${direct.id}-indoor`,
    family: 'sow.indoor' as const,
    planting_id: 'planting-basil',
  };
  return {
    ...wire,
    days: wire.days.map((day) =>
      day.released.includes(direct) ? { ...day, released: [...day.released, indoor] } : day,
    ),
  };
}

/** The gardener saying they did the job, on the day its window opened. */
function answered(taskId: string, on: string): AnswerRecord {
  return {
    answer: 'done',
    taskId,
    effectiveOn: on,
    answeredOn: on,
    occurredAt: HEARD_AT,
    source: 'just-now',
  };
}

/** The planting one job speaks for, wherever it stands. */
function plantingIn(wire: WireSeededSeason, plantingId: string) {
  const planting = wire.spaces
    .flatMap((space) => space.plantings)
    .find((held) => held.id === plantingId);
  if (planting === undefined) throw new Error(`No planting ${plantingId}.`);
  return planting;
}

/** The first day of the committed season, which every plan here is built from. */
const FIRST_DAY = SEEDED_SEASON.days[0]?.date ?? '';

/** One plan, replayed from the first day of the committed season. */
function replayed(wire: WireSeededSeason): WireSeededSeason {
  return resownSeason({
    wire,
    spaces: wire.spaces,
    crops: seededCrops(),
    forecast: wire.forecast,
    today: FIRST_DAY,
  });
}

/** The plan rebuilt around whatever the log says, the way the store does it. */
function sown(wire: WireSeededSeason, log: AnswerLog): WireSeededSeason {
  const moved = withSowings(wire, sowingsFrom(seasonFromWire(wire), log));
  return moved === wire ? wire : replayed(moved);
}

/** How many jobs a plan holds over the whole season. */
function jobsIn(wire: WireSeededSeason): number {
  return wire.days.reduce((total, day) => total + day.released.length, 0);
}

/** How many days of it have any work on them at all. */
function daysWithWork(wire: WireSeededSeason): number {
  return wire.days.filter((day) => day.released.length > 0).length;
}

/** How many jobs of one family a plan holds for one planting. */
function jobsFor(wire: WireSeededSeason, plantingId: string, family: string): number {
  return wire.days.reduce(
    (total, day) =>
      total +
      day.released.filter(
        (candidate) => candidate.planting_id === plantingId && candidate.family === family,
      ).length,
    0,
  );
}

/** Some other planting of the garden, so a rule can be shown still to fire. */
function otherPlanting(wire: WireSeededSeason, plantingId: string): string {
  const other = wire.days
    .flatMap((day) => day.released)
    .find((candidate) => candidate.family === 'sow.direct' && candidate.planting_id !== plantingId);
  const another = other?.planting_id ?? null;
  if (another === null) throw new Error('The garden offers only one sowing job.');
  return another;
}

/** Every family a plan offers. */
function familiesFrom(wire: WireSeededSeason): ReadonlySet<string> {
  return new Set(wire.days.flatMap((day) => day.released.map((candidate) => candidate.family)));
}

describe('what the answer log says has been sown', () => {
  it('puts the planting in the ground on the day the gardener says it went in', () => {
    const season = loadSeason();
    const job = sowingJob(season);
    const on = SEEDED_SEASON.days[0]?.date ?? '';

    const [sowing, ...rest] = sowingsFrom(season, [answered(job.id, on)]);

    expect(rest).toHaveLength(0);
    expect(sowing?.plantingId).toBe(job.planting_id);
    expect(sowing?.spaceId).toBe(job.garden_space_id);
    expect(sowing?.on).toBe(on);
  });

  it('enters the stage the crop record says a completed sowing enters', () => {
    const season = loadSeason();
    const job = sowingJob(season);
    const planting = plantingIn(SEEDED_SEASON, job.planting_id ?? '');
    const crop = season.crops.get(planting.crop_slug);
    const stated = crop?.stages.find(
      (stage) =>
        stage.entry_condition.kind === 'task_completed' &&
        stage.entry_condition.family === 'sow.direct',
    );

    const [sowing] = sowingsFrom(season, [answered(job.id, '2026-08-18')]);

    expect(stated).toBeDefined();
    expect(sowing?.stageKey).toBe(stated?.stage_key);
  });

  it('says nothing about a job that is not a sowing', () => {
    const season = loadSeason();
    const other = season.days
      .flatMap((day) => day.released)
      .find((candidate) => candidate.family === 'water.outdoor');

    expect(other).toBeDefined();
    expect(sowingsFrom(season, [answered(other?.id ?? '', '2026-08-18')])).toHaveLength(0);
  });

  it('says nothing about a sowing the gardener took back', () => {
    const season = loadSeason();
    const job = sowingJob(season);
    const log: AnswerLog = [
      answered(job.id, '2026-08-18'),
      { answer: 'declined', taskId: job.id, answeredOn: '2026-08-19', occurredAt: HEARD_AT },
    ];

    expect(sowingsFrom(season, log)).toHaveLength(0);
  });

  it('says nothing about a job the gardener put off', () => {
    const season = loadSeason();
    const job = sowingJob(season);
    const log: AnswerLog = [
      { answer: 'not-today', taskId: job.id, answeredOn: '2026-08-18', occurredAt: HEARD_AT },
    ];

    expect(sowingsFrom(season, log)).toHaveLength(0);
  });

  it('says nothing about a planting that is already growing', () => {
    const job = sowingJob(loadSeason());
    const log: AnswerLog = [answered(job.id, '2026-08-18')];
    const already = withSowings(SEEDED_SEASON, sowingsFrom(loadSeason(), log));

    expect(sowingsFrom(seasonFromWire(already), log)).toHaveLength(0);
  });
});

describe('where the gardener says the seed went', () => {
  // The four crops whose record names both routes -- basil, broccoli, cabbage
  // and cauliflower -- carry no answer when the planting is created, because
  // nothing about the crop or the space can tell which route the gardener will
  // take. The sowing job they press Done on is what tells it, and `isUnderCover`
  // in the engine is the reader; without this a tray of basil on a windowsill
  // was told to cover itself against a frost it was never in.

  it('is under cover where they answered the indoor sowing', () => {
    const wire = offeringAnIndoorSowing(chosenGarden());
    const indoor = wire.days
      .flatMap((day) => day.released)
      .find((candidate) => candidate.family === 'sow.indoor');
    if (indoor === undefined) throw new Error('The plan offers no indoor sowing job.');

    const sowings = sowingsFrom(seasonFromWire(wire), [answered(indoor.id, dayAt(0))]);
    const [sowing] = sowings;

    expect(sowing?.plantingId).toBe('planting-basil');
    expect(sowing?.raisedUnderCover).toBe(true);
    expect(plantingIn(withSowings(wire, sowings), 'planting-basil').raised_under_cover).toBe(true);
  });

  it('is in the bed where they answered the outdoor sowing', () => {
    const wire = chosenGarden();
    const direct = firstSowingJob(wire);

    const sowings = sowingsFrom(seasonFromWire(wire), [answered(direct.id, dayAt(0))]);

    expect(sowings[0]?.raisedUnderCover).toBe(false);
    const moved = withSowings(wire, sowings);
    expect(plantingIn(moved, direct.planting_id ?? '').raised_under_cover).toBe(false);
  });

  it('says nothing about a planting nobody has sown', () => {
    // The answer belongs to the planting the job speaks for and to no other, so
    // a garden of four plantings gains one answer rather than four.
    const wire = chosenGarden();
    const direct = firstSowingJob(wire);
    const sowings = sowingsFrom(seasonFromWire(wire), [answered(direct.id, dayAt(0))]);
    const moved = withSowings(wire, sowings);

    const others = moved.spaces
      .flatMap((space) => space.plantings)
      .filter((planting) => planting.id !== direct.planting_id);

    expect(others.map((planting) => planting.raised_under_cover)).toStrictEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe('folding a sowing into the stored season', () => {
  const job = sowingJob(loadSeason());
  const on = SEEDED_SEASON.days[0]?.date ?? '';
  const log: AnswerLog = [answered(job.id, on)];

  it('moves the planting across, and dates it from the answer', () => {
    const moved = withSowings(SEEDED_SEASON, sowingsFrom(loadSeason(), log));
    const planting = plantingIn(moved, job.planting_id ?? '');

    expect(planting.status).toBe('active');
    expect(planting.started_on).toBe(on);
    expect(planting.stage_entered_on).toBe(on);
  });

  it('leaves every other planting exactly as it was', () => {
    const moved = withSowings(SEEDED_SEASON, sowingsFrom(loadSeason(), log));
    const others = moved.spaces
      .flatMap((space) => space.plantings)
      .filter((planting) => planting.id !== job.planting_id);

    expect(others).toEqual(
      SEEDED_SEASON.spaces
        .flatMap((space) => space.plantings)
        .filter((planting) => planting.id !== job.planting_id),
    );
  });

  it('refuses a sowing worked out from a season that has already moved on', () => {
    const sowings = sowingsFrom(loadSeason(), log);
    const once = withSowings(SEEDED_SEASON, sowings);
    const twice = withSowings(once, sowings);

    expect(twice).toBe(once);
  });

  it('hands the same season back where nothing was sown', () => {
    expect(withSowings(SEEDED_SEASON, [])).toBe(SEEDED_SEASON);
  });
});

describe('the plan a real gardener is holding, before and after a seed goes in', () => {
  const chosen = chosenGarden();
  const job = firstSowingJob(chosen);
  const log: AnswerLog = [answered(job.id, FIRST_DAY)];
  const growing = sown(chosen, log);

  it('offers almost nothing at all while every planting is only chosen', () => {
    // Sowings, and the seed to make them with. A garden set up in mid August is
    // inside its radish window on its first morning, so the seed job stands
    // beside the sowing rather than behind it.
    expect(familiesFrom(chosen)).toEqual(new Set(['sow.direct', 'acquire']));
    expect(daysWithWork(chosen)).toBeLessThan(chosen.days.length);
  });

  it('offers the work of a growing season once a seed is in the ground', () => {
    expect(jobsIn(growing)).toBeGreaterThan(jobsIn(chosen));
    expect(daysWithWork(growing)).toBeGreaterThan(daysWithWork(chosen));
    expect(familiesFrom(growing)).toContain('water.outdoor');
  });

  it('stops offering that planting its own sowing job', () => {
    expect(jobsFor(chosen, job.planting_id ?? '', 'sow.direct')).toBeGreaterThan(0);
    expect(jobsFor(growing, job.planting_id ?? '', 'sow.direct')).toBe(0);
  });

  it('goes on offering the sowing job of a planting nobody has sown', () => {
    const other = otherPlanting(chosen, job.planting_id ?? '');
    expect(jobsFor(growing, other, 'sow.direct')).toBeGreaterThan(0);
  });

  it('rebuilds to the same plan when the same job is answered again', () => {
    expect(sown(growing, [...log, answered(job.id, FIRST_DAY)])).toEqual(growing);
  });

  it('keeps the days the gardener has already lived through', () => {
    const later = SEEDED_SEASON.days[3]?.date ?? '';
    const rebuilt = resownSeason({
      wire: withSowings(chosen, sowingsFrom(seasonFromWire(chosen), log)),
      spaces: chosen.spaces,
      crops: seededCrops(),
      forecast: chosen.forecast,
      today: later,
    });

    expect(rebuilt.days.filter((day) => day.date < later)).toEqual(
      chosen.days.filter((day) => day.date < later),
    );
  });
});

describe('whether the weather the season carries can still carry a rebuild', () => {
  it('reaches a day inside the forecast it holds', () => {
    expect(forecastStillReaches(SEEDED_SEASON, SEEDED_SEASON.forecast.days[0]?.date ?? '')).toBe(
      true,
    );
  });

  it('does not reach a day past the end of it', () => {
    const last = SEEDED_SEASON.forecast.days.at(-1)?.date ?? '';
    expect(forecastStillReaches(SEEDED_SEASON, `${last}x`)).toBe(false);
  });
});
