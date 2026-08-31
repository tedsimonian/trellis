import { describe, expect, it } from 'vitest';

import { loadSeason, seasonFromWire, type Season } from '../day/season';
import {
  SEEDED_SEASON,
  type WireCandidate,
  type WireSeededSeason,
} from '../generated/seeded-season';
import type { AnswerLog, AnswerRecord } from '../record/answers';
import { observationsFrom, withObservations } from './observed';
import { restagedSeason } from './replan';
import { dayAt, seededCrops } from './season.test-helper';

/**
 * A gardener saying what their plant looks like, and what it does to the plant.
 *
 * The committed season is the fixture, and it is the right one for once: it
 * opens on a day that already asks about the cherry tomato, because that plant
 * is standing on `fruiting` and its record stops `harvest` on a look. So every
 * claim below is made about the season a gardener actually opens rather than
 * about a garden built to suit the case.
 *
 * Every identifier is read off the season rather than typed, because the three
 * files behind the committed one move together and a date written here would go
 * stale in silence.
 */

/** The moment the answer was heard, which nothing under test reads. */
const HEARD_AT = '2026-08-18T09:00:00.000Z';

/** The first day of the committed season, which every plan here is built from. */
const FIRST_DAY = dayAt(0);

/**
 * The first question about a plant the committed season asks.
 *
 * @param wire - The plan.
 * @returns The candidate.
 * @throws {Error} When the fixture asks none, which would make every claim in
 *         this file vacuous rather than false.
 */
function stageQuestion(wire: WireSeededSeason): WireCandidate {
  const asked = wire.days
    .flatMap((day) => day.released)
    .find((candidate) => candidate.template_id.startsWith('observe.confirm.'));
  if (asked === undefined) throw new Error('The committed season asks about no plant.');
  return asked;
}

/** The gardener saying they can see it, on the day they looked. */
function looked(taskId: string, on: string): AnswerRecord {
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

/** The plan rebuilt around whatever the log says, the way the store does it. */
function observed(wire: WireSeededSeason, log: AnswerLog): WireSeededSeason {
  const moved = withObservations(wire, observationsFrom(seasonFromWire(wire), log));
  if (moved === wire) return wire;
  return restagedSeason({
    wire: moved,
    spaces: moved.spaces,
    crops: seededCrops(),
    forecast: moved.forecast,
    today: FIRST_DAY,
    answered: new Set(),
  });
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

/** The one question the committed season opens on, and the plant it is about. */
const QUESTION = stageQuestion(SEEDED_SEASON);
const ASKED_ABOUT = QUESTION.planting_id ?? '';

describe('what the answer log says the gardener saw', () => {
  it('reads the stage off the template that asked, and the day off the answer', () => {
    const season: Season = loadSeason();

    const [seen, ...rest] = observationsFrom(season, [looked(QUESTION.id, FIRST_DAY)]);

    expect(rest).toHaveLength(0);
    expect(seen?.plantingId).toBe(ASKED_ABOUT);
    expect(seen?.spaceId).toBe(QUESTION.garden_space_id);
    // The template is `observe.confirm.harvest`, so the stage is `harvest`. Read
    // through the engine's own table rather than by taking the name apart.
    expect(seen?.stageKey).toBe('harvest');
    expect(seen?.on).toBe(FIRST_DAY);
  });

  it('says nothing about a job that is not a question about a plant', () => {
    const season = loadSeason();
    const watering = season.days
      .flatMap((day) => day.released)
      .find((candidate) => candidate.family === 'water.outdoor');

    expect(observationsFrom(season, [looked(watering?.id ?? '', FIRST_DAY)])).toStrictEqual([]);
  });

  it('says nothing about a job the season no longer holds', () => {
    const season = loadSeason();

    expect(
      observationsFrom(season, [looked('a job from another season', FIRST_DAY)]),
    ).toStrictEqual([]);
  });

  it('counts an answer taken back as no answer at all', () => {
    const season = loadSeason();
    const takenBack: AnswerLog = [
      looked(QUESTION.id, FIRST_DAY),
      { answer: 'declined', taskId: QUESTION.id, answeredOn: FIRST_DAY, occurredAt: HEARD_AT },
    ];

    expect(observationsFrom(season, takenBack)).toStrictEqual([]);
  });

  it('says nothing while the gardener has only said not yet', () => {
    // The fourth answer, and the whole reason it exists. It settles the card in
    // front of the gardener without saying anything about where the plant
    // stands, so nothing here reads it and the plant does not move.
    const season = loadSeason();
    const notYet: AnswerLog = [
      { answer: 'not-yet', taskId: QUESTION.id, answeredOn: FIRST_DAY, occurredAt: HEARD_AT },
    ];

    expect(observationsFrom(season, notYet)).toStrictEqual([]);
  });
});

describe('the garden after the gardener has looked', () => {
  it('stands the plant on the stage they saw, on the day they looked', () => {
    const before = plantingIn(SEEDED_SEASON, ASKED_ABOUT);
    expect(before.current_stage_key).not.toBe('harvest');

    const moved = withObservations(SEEDED_SEASON, [
      {
        spaceId: QUESTION.garden_space_id,
        plantingId: ASKED_ABOUT,
        stageKey: 'harvest',
        on: FIRST_DAY,
      },
    ]);

    const after = plantingIn(moved, ASKED_ABOUT);
    expect(after.current_stage_key).toBe('harvest');
    expect(after.stage_entered_on).toBe(FIRST_DAY);
    // What the plant is and when it started are untouched: a plant that grew on
    // is the same plant, started on the same day.
    expect(after.status).toBe(before.status);
    expect(after.started_on).toBe(before.started_on);
  });

  it('moves nothing twice, however many times the log is read again', () => {
    const seen = observationsFrom(loadSeason(), [looked(QUESTION.id, FIRST_DAY)]);
    const once = withObservations(SEEDED_SEASON, seen);

    expect(withObservations(once, seen)).toBe(once);
  });

  it('never pulls a plant back to a stage it has already passed', () => {
    const forward = withObservations(SEEDED_SEASON, [
      {
        spaceId: QUESTION.garden_space_id,
        plantingId: ASKED_ABOUT,
        stageKey: 'harvest',
        on: FIRST_DAY,
      },
    ]);

    const backwards = withObservations(forward, [
      {
        spaceId: QUESTION.garden_space_id,
        plantingId: ASKED_ABOUT,
        stageKey: 'germinated',
        on: dayAt(1),
      },
    ]);

    expect(backwards).toBe(forward);
  });

  it('says nothing about a plant nobody has put in the ground', () => {
    const chosen = SEEDED_SEASON.spaces
      .flatMap((space) => space.plantings)
      .find((planting) => planting.status === 'planned');
    if (chosen === undefined) throw new Error('The seeded garden holds no chosen planting.');

    const moved = withObservations(SEEDED_SEASON, [
      {
        spaceId: SEEDED_SEASON.spaces[0]?.id ?? '',
        plantingId: chosen.id,
        stageKey: 'germinated',
        on: FIRST_DAY,
      },
    ]);

    expect(moved).toBe(SEEDED_SEASON);
  });

  it('hands the same season back where nothing moved', () => {
    expect(withObservations(SEEDED_SEASON, [])).toBe(SEEDED_SEASON);
  });
});

describe('what the answer releases', () => {
  it('brings the work the new stage asks for onto the season', () => {
    // The measurement the whole change is for. The plant is standing on
    // `fruiting` and its record stops `harvest` on a look, so until the gardener
    // answers there is no picking to be done and the engine has nothing to
    // offer. Their answer is what opens it.
    const before = jobsFor(SEEDED_SEASON, ASKED_ABOUT, 'harvest');
    expect(before).toBe(0);

    const after = observed(SEEDED_SEASON, [looked(QUESTION.id, FIRST_DAY)]);

    expect(jobsFor(after, ASKED_ABOUT, 'harvest')).toBeGreaterThan(0);
    expect(plantingIn(after, ASKED_ABOUT).current_stage_key).toBe('harvest');
  });

  it('stops asking the question it has been answered', () => {
    const asked = (wire: WireSeededSeason): number =>
      wire.days
        .flatMap((day) => day.released)
        .filter(
          (candidate) =>
            candidate.planting_id === ASKED_ABOUT &&
            candidate.template_id.startsWith('observe.confirm.'),
        ).length;

    expect(asked(SEEDED_SEASON)).toBeGreaterThan(0);
    expect(asked(observed(SEEDED_SEASON, [looked(QUESTION.id, FIRST_DAY)]))).toBe(0);
  });

  it('says nothing about the rebuild, because the gardener added nothing', () => {
    const after = observed(SEEDED_SEASON, [looked(QUESTION.id, FIRST_DAY)]);

    expect(after.replan).toStrictEqual(SEEDED_SEASON.replan);
  });
});
