import { describe, expect, it } from 'vitest';

import { seasonFromWire } from '../day/season';
import type { WireCandidate, WireSeededSeason } from '../generated/seeded-season';
import type { AnswerLog, AnswerRecord } from '../record/answers';
import { pickingAnswersFrom, withPickingAnswers } from './picking';
import { repickedSeason } from './replan';
import { dayAt, gardenStandingAtHarvest, seededCrops } from './season.test-helper';

/**
 * The gardener's picking answers, and what they settle about the plant.
 *
 * The fixture is the committed bed with one crop left standing in it, on the
 * stage its own record says there is something to take from. It has to be one
 * crop: the seeded bed carries four and is already holding eight open jobs on
 * the morning it opens, so the per-space cap refuses everything new for weeks
 * and a question raised on day one would never be released. That is the caps
 * doing their job rather than anything wrong with the question, and a bed with
 * one crop in it is an ordinary garden.
 *
 * Every identifier and every date is read off the plan rather than typed,
 * because the three files behind the committed season move together and a date
 * written here would go stale in silence.
 */

/** The moment an answer was heard, which nothing under test reads. */
const HEARD_AT = '2026-08-26T09:00:00.000Z';

/** The day the gardener opens the app, which every rebuild here plans from. */
const TODAY = dayAt(0);

/** The plant every claim here is about, which is the one the committed bed picks. */
const PICKED = 'planting-basil';

/**
 * The season as the gardener holds it before they have answered anything.
 *
 * `gardenStandingAtHarvest` is the shared fixture and it does the two things
 * this needs: it stands the basil where its own record says there is something
 * to cut, and it drops every other plant so the day's caps are spent on the one
 * crop the cases are about. Left in, the seeded bed opens holding eight jobs and
 * the per-space cap refuses everything new for weeks, so a question raised on
 * day one would never be released. That is the caps doing their job rather than
 * anything wrong with the question, and a bed with one crop in it is an ordinary
 * garden.
 */
const STANDING = gardenStandingAtHarvest('basil');

/** The plan rebuilt around whatever the answers settled, the way the store does it. */
function planned(wire: WireSeededSeason, log: AnswerLog): WireSeededSeason {
  return repickedSeason({
    wire,
    spaces: wire.spaces,
    crops: seededCrops(),
    forecast: wire.forecast,
    today: TODAY,
    answered: new Set(log.map((record) => record.taskId)),
  });
}

/** The space the plant stands in. */
const SPACE = STANDING.spaces[0]?.id ?? '';

/**
 * Every picking job the plan holds, oldest first.
 *
 * @param wire - The plan.
 * @returns The jobs, each with the day it falls on.
 * @throws {Error} When the plan holds fewer than the threshold needs, which
 *         would make every claim below vacuous rather than false.
 */
function pickings(
  wire: WireSeededSeason,
): readonly { readonly on: string; readonly job: WireCandidate }[] {
  const found = wire.days.flatMap((day) =>
    day.released
      .filter((candidate) => candidate.family === 'harvest' && candidate.planting_id === PICKED)
      .map((job) => ({ on: day.date, job })),
  );
  if (found.length < 4) throw new Error('The plan holds too few picking jobs to answer.');
  return found;
}

const PICKINGS = pickings(STANDING);

/** The gardener saying they went out and there was nothing to pick. */
function foundNothing(at: number): AnswerRecord {
  const picking = PICKINGS[at];
  if (picking === undefined) throw new Error('The plan holds too few picking jobs to answer.');
  return {
    answer: 'declined',
    taskId: picking.job.id,
    answeredOn: picking.on,
    occurredAt: HEARD_AT,
  };
}

/** The gardener saying they picked something. */
function pickedSome(at: number): AnswerRecord {
  const picking = PICKINGS[at];
  if (picking === undefined) throw new Error('The plan holds too few picking jobs to answer.');
  return {
    answer: 'done',
    taskId: picking.job.id,
    effectiveOn: picking.on,
    answeredOn: picking.on,
    occurredAt: HEARD_AT,
    source: 'just-now',
  };
}

/** One of the question's own two answers, which only a plan that asks can carry. */
function answeredTheQuestion(taskId: string, on: string, lastOfIt: boolean): AnswerRecord {
  return {
    answer: 'done',
    taskId,
    effectiveOn: on,
    answeredOn: on,
    occurredAt: HEARD_AT,
    source: 'just-now',
    ...(lastOfIt ? { lastOfIt: true } : {}),
  };
}

/** The plant, wherever the season holds it. */
function plantIn(wire: WireSeededSeason, plantingId: string) {
  const planting = wire.spaces
    .flatMap((space) => space.plantings)
    .find((one) => one.id === plantingId);
  if (planting === undefined) throw new Error(`No planting ${plantingId}.`);
  return planting;
}

/** The plan rebuilt around whatever the log says, the way the store does it. */
function picked(wire: WireSeededSeason, log: AnswerLog): WireSeededSeason {
  const moved = withPickingAnswers(wire, pickingAnswersFrom(seasonFromWire(wire), log));
  return moved === wire ? wire : planned(moved, log);
}

/** Every question about whether the crop is finished that a plan holds. */
function questionsFor(wire: WireSeededSeason): readonly WireCandidate[] {
  return wire.days.flatMap((day) =>
    day.released.filter(
      (candidate) => candidate.planting_id === PICKED && candidate.family === 'end_of_life',
    ),
  );
}

/** How many jobs of one family a plan holds for the plant. */
function jobsFor(wire: WireSeededSeason, family: string): number {
  return wire.days.reduce(
    (total, day) =>
      total +
      day.released.filter(
        (candidate) => candidate.planting_id === PICKED && candidate.family === family,
      ).length,
    0,
  );
}

describe('what the answer log says about picking', () => {
  it('counts the trips out in a row that found nothing', () => {
    const [settled, ...rest] = pickingAnswersFrom(seasonFromWire(STANDING), [
      foundNothing(0),
      foundNothing(1),
      foundNothing(2),
    ]);

    expect(rest).toHaveLength(0);
    expect(settled?.plantingId).toBe(PICKED);
    expect(settled?.spaceId).toBe(SPACE);
    expect(settled?.emptyHandedRun).toBe(3);
    expect(settled?.moreToComeOn).toBeNull();
    expect(settled?.finished).toBe(false);
  });

  it('puts the run back to nought the moment something is picked', () => {
    const [settled] = pickingAnswersFrom(seasonFromWire(STANDING), [
      foundNothing(0),
      foundNothing(1),
      pickedSome(2),
      foundNothing(3),
    ]);

    expect(settled?.emptyHandedRun).toBe(1);
  });

  it('counts an answer taken back as no answer at all', () => {
    // `standingAnswers` keeps the last answer for each job, so a trip out the
    // gardener corrected settles what they corrected it to and nothing else.
    const takenBack: AnswerLog = [foundNothing(0), foundNothing(1), foundNothing(2), pickedSome(2)];

    expect(pickingAnswersFrom(seasonFromWire(STANDING), takenBack)[0]?.emptyHandedRun).toBe(0);
  });

  it('says nothing about a job that is not a picking and not the question', () => {
    const watering = STANDING.days
      .flatMap((day) => day.released)
      .find((candidate) => candidate.family === 'water.outdoor');

    expect(
      pickingAnswersFrom(seasonFromWire(STANDING), [
        {
          answer: 'declined',
          taskId: watering?.id ?? '',
          answeredOn: TODAY,
          occurredAt: HEARD_AT,
        },
      ]),
    ).toStrictEqual([]);
  });

  it('says nothing about a job the season no longer holds', () => {
    expect(
      pickingAnswersFrom(seasonFromWire(STANDING), [
        {
          answer: 'declined',
          taskId: 'a job from another season',
          answeredOn: TODAY,
          occurredAt: HEARD_AT,
        },
      ]),
    ).toStrictEqual([]);
  });

  it('reads a deferral as nothing at all, because the gardener has not been out', () => {
    const deferred: AnswerLog = [
      {
        answer: 'not-today',
        taskId: PICKINGS[0]?.job.id ?? '',
        answeredOn: TODAY,
        occurredAt: HEARD_AT,
      },
    ];

    expect(pickingAnswersFrom(seasonFromWire(STANDING), deferred)).toStrictEqual([]);
  });
});

describe('the garden after the gardener has answered', () => {
  it('writes the settled run onto the plant', () => {
    expect(plantIn(STANDING, PICKED).empty_handed_pickings).toBe(0);

    const moved = withPickingAnswers(STANDING, [
      {
        spaceId: SPACE,
        plantingId: PICKED,
        emptyHandedRun: 3,
        moreToComeOn: null,
        finished: false,
      },
    ]);

    expect(plantIn(moved, PICKED).empty_handed_pickings).toBe(3);
  });

  it('moves nothing twice, however many times the log is read again', () => {
    const settled = pickingAnswersFrom(seasonFromWire(STANDING), [
      foundNothing(0),
      foundNothing(1),
      foundNothing(2),
    ]);
    const once = withPickingAnswers(STANDING, settled);

    expect(withPickingAnswers(once, settled)).toBe(once);
  });

  it('hands back the same season where nothing was answered at all', () => {
    expect(withPickingAnswers(STANDING, [])).toBe(STANDING);
  });

  it('keeps the day the gardener said there was more to come, and clears the run', () => {
    const moved = withPickingAnswers(STANDING, [
      {
        spaceId: SPACE,
        plantingId: PICKED,
        emptyHandedRun: 3,
        moreToComeOn: TODAY,
        finished: false,
      },
    ]);

    const after = plantIn(moved, PICKED);
    expect(after.still_picking_said_on).toBe(TODAY);
    expect(after.empty_handed_pickings).toBe(0);
    expect(after.status).toBe('active');
  });

  it('ends the plant where they said it was finished, and leaves it standing', () => {
    const before = plantIn(STANDING, PICKED);
    expect(before.status).toBe('active');

    const moved = withPickingAnswers(STANDING, [
      { spaceId: SPACE, plantingId: PICKED, emptyHandedRun: 3, moreToComeOn: null, finished: true },
    ]);

    const after = plantIn(moved, PICKED);
    // The status and nothing else: taking the plant out is the confirmation
    // screen's own act, and a gardener who leaves a spent crop standing has
    // answered both questions correctly.
    expect(after.status).toBe('harvested');
    expect(after.container_id).toBe(before.container_id);
    expect(after.quantity).toBe(before.quantity);
  });
});

describe('the threshold, on a plan the gardener is really holding', () => {
  it('asks nothing after two trips out that found nothing', () => {
    const after = picked(STANDING, [foundNothing(0), foundNothing(1)]);

    expect(plantIn(after, PICKED).empty_handed_pickings).toBe(2);
    expect(questionsFor(after)).toStrictEqual([]);
  });

  it('asks after the third', () => {
    const after = picked(STANDING, [foundNothing(0), foundNothing(1), foundNothing(2)]);

    expect(plantIn(after, PICKED).empty_handed_pickings).toBe(3);
    expect(questionsFor(after).length).toBeGreaterThan(0);
    // The card names what it saw, in the gardener's own words, and never accuses
    // them of anything: the run is the reason and it is stated as a count.
    expect(questionsFor(after)[0]?.slot_values['empty_handed_count']).toBe(3);
  });

  it('stops asking once the gardener says there is more to come', () => {
    const asked = picked(STANDING, [foundNothing(0), foundNothing(1), foundNothing(2)]);
    const question = questionsFor(asked)[0];
    if (question === undefined) throw new Error('The plan asks nothing to answer.');

    const answered = picked(asked, [
      foundNothing(0),
      foundNothing(1),
      foundNothing(2),
      answeredTheQuestion(question.id, PICKINGS[2]?.on ?? TODAY, false),
    ]);

    // The run goes back to nought, which is what takes the question away: the
    // gardener has answered the only trigger that had fired.
    expect(plantIn(answered, PICKED).empty_handed_pickings).toBe(0);
    expect(questionsFor(answered)).toStrictEqual([]);
  });

  it('stops every card the crop was generating once they say it is finished', () => {
    const asked = picked(STANDING, [foundNothing(0), foundNothing(1), foundNothing(2)]);
    const question = questionsFor(asked)[0];
    if (question === undefined) throw new Error('The plan asks nothing to answer.');
    expect(jobsFor(asked, 'harvest')).toBeGreaterThan(0);
    expect(jobsFor(asked, 'water.outdoor')).toBeGreaterThan(0);

    const over = picked(asked, [
      foundNothing(0),
      foundNothing(1),
      foundNothing(2),
      answeredTheQuestion(question.id, PICKINGS[2]?.on ?? TODAY, true),
    ]);

    expect(plantIn(over, PICKED).status).toBe('harvested');
    for (const family of ['harvest', 'water.outdoor', 'prune.pinch', 'end_of_life']) {
      expect({ family, jobs: jobsFor(over, family) }).toStrictEqual({ family, jobs: 0 });
    }
  });
});
