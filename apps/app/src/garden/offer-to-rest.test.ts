import { describe, expect, it } from 'vitest';

import {
  addDays,
  formatIsoDate,
  parseIsoDate,
  withResting,
  type GardenSpace,
} from '@trellis/domain';

import type { AnswerLog } from '../record/answers';

import { gardenSpaceOf } from './garden.test-helper';
import {
  gardenRestOffer,
  restOffer,
  SILENCE_DAYS,
  WEEKS_OF_SILENCE,
  type PlanDay,
  type RestOfferInput,
} from './offer-to-rest';

/** The day every case in this file is asked on. */
const TODAY = '2027-06-01';

/**
 * A day of the plan, that many days before today.
 *
 * @param back - How many days before today it falls.
 * @param spaceIds - One job per bed named, in order.
 * @returns The day.
 */
function dayBefore(back: number, ...spaceIds: readonly string[]): PlanDay {
  const date = formatIsoDate(addDays(parseIsoDate(TODAY), -back));
  return {
    date,
    released: spaceIds.map((spaceId, index) => ({
      id: `${date}-${spaceId}-${index}`,
      garden_space_id: spaceId,
    })),
  };
}

/** The bed under test. */
function backBeds(): GardenSpace {
  return gardenSpaceOf({ id: 'space-back', name: 'Back beds', containers: [{ id: 'c-1' }] });
}

/** A stretch of silence long enough to be offered on, one job a week. */
function fourWeeksOfWork(): readonly PlanDay[] {
  return [
    dayBefore(0, 'space-back'),
    dayBefore(7, 'space-back'),
    dayBefore(14, 'space-back'),
    dayBefore(21, 'space-back'),
  ];
}

/**
 * The whole question, with everything a case does not care about settled.
 *
 * @param overrides - What the case cares about.
 * @returns The input.
 */
function asked(overrides: Partial<RestOfferInput> = {}): RestOfferInput {
  return {
    space: backBeds(),
    spaces: 2,
    days: fourWeeksOfWork(),
    log: [],
    today: TODAY,
    ...overrides,
  };
}

/**
 * One answer about a job, on the day it was handed out.
 *
 * @param day - The day of the plan the job was on.
 * @returns The log.
 */
function answeredOn(day: PlanDay): AnswerLog {
  const job = day.released[0];
  if (job === undefined) throw new Error('the fixture handed that day no job');
  return [
    {
      answer: 'not-today',
      taskId: job.id,
      answeredOn: day.date,
      occurredAt: `${day.date}T09:00:00.000Z`,
    },
  ];
}

/**
 * One job answered Done, on the day it was handed out.
 *
 * @param taskId - The job.
 * @param on - The day it was answered.
 * @returns One record of the log.
 */
function answeredDone(taskId: string, on: string): AnswerLog[number] {
  return {
    answer: 'done',
    taskId,
    effectiveOn: on,
    answeredOn: on,
    occurredAt: `${on}T09:00:00.000Z`,
    source: 'just-now',
  };
}

describe('restOffer', () => {
  it('offers to rest a bed after four whole weeks with nothing answered', () => {
    const offer = restOffer(asked());

    expect(offer).not.toBeNull();
    expect(offer?.spaceId).toBe('space-back');
    expect(offer?.spaceName).toBe('Back beds');
    expect(offer?.jobs).toBe(4);
  });

  it('never offers on a garden with one space', () => {
    expect(restOffer(asked({ spaces: 1 }))).toBeNull();
  });

  it('never offers about a bed that is already resting', () => {
    expect(restOffer(asked({ space: withResting(backBeds(), '2027-05-02') }))).toBeNull();
  });

  it('waits for the whole four weeks', () => {
    const short = formatIsoDate(addDays(parseIsoDate(TODAY), -(SILENCE_DAYS - 2)));

    expect(restOffer(asked({ space: { ...backBeds(), still_tending_said_on: short } }))).toBeNull();
  });

  it('counts the stretch as four whole weeks, which is the captain own figure', () => {
    // "Four turns of it is the shortest stretch that cannot be a holiday or a
    // bad fortnight." The fixture hands this bed one job a week for exactly
    // that many weeks, so the two figures have to agree.
    expect(WEEKS_OF_SILENCE).toBe(fourWeeksOfWork().length);
    expect(SILENCE_DAYS).toBe(WEEKS_OF_SILENCE * 7);
  });

  it('offers on the day the four weeks are up', () => {
    const exactly = formatIsoDate(addDays(parseIsoDate(TODAY), -SILENCE_DAYS));

    expect(
      restOffer(asked({ space: { ...backBeds(), still_tending_said_on: exactly } })),
    ).not.toBeNull();
  });

  it('takes any answer at all as the gardener still being there', () => {
    const days = fourWeeksOfWork();
    const recent = days[1];
    if (recent === undefined) throw new Error('the fixture lost a day');

    expect(restOffer(asked({ days, log: answeredOn(recent) }))).toBeNull();
  });

  it('says nothing about a bed that was quiet because nothing was asked of it', () => {
    const days = [dayBefore(0, 'space-back'), dayBefore(21, 'space-back')];

    expect(restOffer(asked({ days }))).toBeNull();
  });

  it('reads only its own bed', () => {
    const days = [...fourWeeksOfWork(), dayBefore(3, 'space-front')];
    const front = days[days.length - 1];
    if (front === undefined) throw new Error('the fixture lost a day');

    expect(restOffer(asked({ days, log: answeredOn(front) }))).not.toBeNull();
  });

  it('stands for the whole of the day it was drawn on', () => {
    // The day screen writes the day down the first time it draws the band, so
    // the very next render asks this again with `rest_offered_on` already equal
    // to today. Reading that as having spoken would take the band off the
    // screen in the frame after it appeared.
    expect(restOffer(asked({ space: { ...backBeds(), rest_offered_on: TODAY } }))).not.toBeNull();
  });

  it('does not ask again until another four weeks have gone by', () => {
    const asked_on = formatIsoDate(addDays(parseIsoDate(TODAY), -(SILENCE_DAYS - 1)));

    expect(restOffer(asked({ space: { ...backBeds(), rest_offered_on: asked_on } }))).toBeNull();
  });

  it('counts the jobs it handed out over the stretch it names, and no others', () => {
    const spoke = formatIsoDate(addDays(parseIsoDate(TODAY), -30));
    const days = [...fourWeeksOfWork(), dayBefore(40, 'space-back')];
    const offer = restOffer(
      asked({ days, space: { ...backBeds(), still_tending_said_on: spoke } }),
    );

    expect(offer?.since).toBe(formatIsoDate(addDays(parseIsoDate(TODAY), -29)));
    expect(offer?.jobs).toBe(4);
  });

  it('names the day this bed was first handed work where nothing has ever been said', () => {
    const days = [...fourWeeksOfWork(), dayBefore(40, 'space-back')];
    const offer = restOffer(asked({ days }));

    expect(offer?.since).toBe(formatIsoDate(addDays(parseIsoDate(TODAY), -40)));
    expect(offer?.jobs).toBe(5);
  });
});

describe('gardenRestOffer', () => {
  /** The same bed under a second name and identifier. */
  function frontBeds(): GardenSpace {
    return gardenSpaceOf({ id: 'space-front', name: 'Front beds', containers: [{ id: 'c-2' }] });
  }

  /** The garden's whole plan, both beds handed the same four days of work. */
  function bothBedsWorked(): readonly PlanDay[] {
    return [
      dayBefore(0, 'space-back', 'space-front'),
      dayBefore(7, 'space-back', 'space-front'),
      dayBefore(14, 'space-back', 'space-front'),
      dayBefore(21, 'space-back', 'space-front'),
    ];
  }

  it('never offers on a garden with one bed, however long the silence', () => {
    expect(
      gardenRestOffer({
        spaces: [backBeds()],
        days: fourWeeksOfWork(),
        log: [],
        today: TODAY,
      }),
    ).toBeNull();
  });

  it("offers about one bed at a time, in the garden's own order", () => {
    const offer = gardenRestOffer({
      spaces: [backBeds(), frontBeds()],
      days: bothBedsWorked(),
      log: [],
      today: TODAY,
    });

    expect(offer?.spaceId).toBe('space-back');
  });

  it('passes over a bed that is not owed one and reaches the bed that is', () => {
    const days = bothBedsWorked();
    const recent = days[1];
    if (recent === undefined) throw new Error('the fixture lost a day');
    const back = recent.released[0];
    if (back === undefined) throw new Error('the fixture handed that day no job');
    const log: AnswerLog = [answeredDone(back.id, recent.date)];

    const offer = gardenRestOffer({ spaces: [backBeds(), frontBeds()], days, log, today: TODAY });

    expect(offer?.spaceId).toBe('space-front');
  });

  it('says nothing where every bed is still being answered', () => {
    const days = bothBedsWorked();
    const recent = days[1];
    if (recent === undefined) throw new Error('the fixture lost a day');
    const log: AnswerLog = recent.released.map((job) => answeredDone(job.id, recent.date));

    expect(
      gardenRestOffer({ spaces: [backBeds(), frontBeds()], days, log, today: TODAY }),
    ).toBeNull();
  });
});
