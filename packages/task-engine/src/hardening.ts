import {
  HARDENING_FIRST_DAY_HOURS,
  HARDENING_FULL_DAY_HOURS,
  HARDENING_OVERNIGHT_DAYS,
  HARDENING_STEP_HOURS,
  addDays,
  parseIsoDate,
  type Planting,
} from '@trellis/domain';

/*
 * Hardening off, as a schedule and as a chain.
 *
 * Two separable things live here and neither belongs in a rule.
 *
 * The schedule is the shape of the run: one entry per day, each with the hours
 * that day earns and what kind of day it is. It is derived from five figures in
 * `@trellis/domain`, every one of them read off published extension guidance,
 * and it is a pure function of a day count so the whole fortnight can be
 * asserted in a test without a garden, a climate or a forecast.
 *
 * The chain is where the run has actually got to, read off the plantings rather
 * than off a plan. It is the same mechanism the succession chain uses and for
 * the same reason: a schedule that assumes the gardener did every day produces a
 * plant that goes outside unprepared while the product believes it is ready.
 */

/** What kind of day one day of the run is. */
export type HardeningPhase = 'sheltered' | 'open_sun' | 'overnight';

/** One day of the hardening-off run. */
export interface HardeningStep {
  /** Which day of the run this is, counting the first as day 1. */
  readonly day: number;
  /**
   * How long the plants stay outside, in hours. Null on an overnight day,
   * because that day is not measured in hours: they stay out.
   */
  readonly hours: number | null;
  readonly phase: HardeningPhase;
}

/**
 * Which published rate gets the plants from the first hour to a full day inside
 * the ramp this record allows.
 *
 * The shortest one that reaches, because a gentler ramp is the safer one and
 * both are published. Null when neither does, which means the record is stating
 * a hardening period no source's rate can fill.
 *
 * @param rampDays - How many days there are before the nights out begin.
 * @returns The rate in hours per day, or null when no published rate reaches.
 */
function rampRateHours(rampDays: number): number | null {
  const climb = HARDENING_FULL_DAY_HOURS.max - HARDENING_FIRST_DAY_HOURS;
  return HARDENING_STEP_HOURS.find((rate) => rate * (rampDays - 1) >= climb) ?? null;
}

/**
 * The whole run, one entry per day.
 *
 * Nothing here is chosen. The first day's hours, the rate it lengthens at, the
 * band it climbs into and the count of nights out are all published figures, and
 * the length is the crop record's own curated field. Read on the fourteen days
 * every transplanted record in this repository states, it produces one hour on
 * day one climbing an hour a day, the plants out of shelter and into open sun on
 * days 10 to 12, and out overnight on days 13 and 14.
 *
 * @param days - The crop record's `sowing.hardening_off_days`.
 * @returns One step per day, or null when the length is too short for any
 *          published rate to fill, which the caller states rather than papering
 *          over with a steeper ramp of its own.
 */
export function hardeningSchedule(days: number): readonly HardeningStep[] | null {
  const rampDays = days - HARDENING_OVERNIGHT_DAYS;
  if (rampDays < 1) return null;
  const rate = rampRateHours(rampDays);
  if (rate === null) return null;

  const steps: HardeningStep[] = [];
  for (let day = 1; day <= rampDays; day += 1) {
    const hours = Math.min(
      HARDENING_FIRST_DAY_HOURS + rate * (day - 1),
      HARDENING_FULL_DAY_HOURS.max,
    );
    // The bottom of the full-day band is where the plants leave the sheltered,
    // shaded spot the short early sessions happen in, per Michigan State's
    // "gradually increase the light until the plants spend the entire day in
    // the sun".
    steps.push({
      day,
      hours,
      phase: hours >= HARDENING_FULL_DAY_HOURS.min ? 'open_sun' : 'sheltered',
    });
  }
  for (let day = rampDays + 1; day <= days; day += 1) {
    steps.push({ day, hours: null, phase: 'overnight' });
  }
  return steps;
}

/**
 * How far one group of plants has actually got, read off what was confirmed.
 *
 * The shape mirrors `SuccessionChain` in `generate.ts` deliberately: one planting
 * speaks for the group, the count comes from what the gardener confirmed rather
 * than from the calendar, and nothing is assumed about a day nobody answered for.
 */
export interface HardeningChain {
  /**
   * The planting that speaks for the group, or null when the group is empty.
   *
   * The least advanced one. A gardener with twelve tomatoes has one tomato job,
   * not twelve, and the plants go out together, so the group is only as hardened
   * as the plant that has had the least of it. Speaking for the group with the
   * furthest-ahead plant would put the rest outside unprepared.
   */
  readonly speaker: string | null;
  /** Days of the run confirmed for that planting. */
  readonly daysDone: number;
  /** When the most recent of them was confirmed, or null when none has been. */
  readonly lastStepOn: Date | null;
}

/**
 * Reads the chain off a group of plantings.
 *
 * @param group - Every planting of one crop in one space that is waiting to be
 *                planted out.
 * @returns Who speaks for the group, how far it has got, and when it last moved.
 */
export function hardeningChain(group: readonly Planting[]): HardeningChain {
  let speaker: Planting | null = null;
  for (const planting of group) {
    if (speaker === null || planting.hardening_off_days_done < speaker.hardening_off_days_done) {
      speaker = planting;
    }
  }
  if (speaker === null) return { speaker: null, daysDone: 0, lastStepOn: null };
  return {
    speaker: speaker.id,
    daysDone: speaker.hardening_off_days_done,
    lastStepOn:
      speaker.last_hardened_off_on === undefined
        ? null
        : parseIsoDate(speaker.last_hardened_off_on),
  };
}

/**
 * One planting, with today's day of the run counted onto it.
 *
 * The other half of the run, and until 20 August 2026 nothing anywhere was it.
 * `hardening_off_days_done` and `last_hardened_off_on` are the two fields
 * `hardeningChain` reads and the two `hardeningHold` and `hardeningRunHold`
 * decide from, and no code in the product ever wrote either. So the run stood on
 * day one for as long as its window lasted: `harden_off.first_day` was released
 * every morning, answered every morning, and the planting-out job behind it was
 * held with "14 of the 14 days of hardening off are still to do" until the
 * season ended.
 *
 * **A day is counted once, and only forward.** The card's window is exactly one
 * day, so one answer is one day of the run; the guard is that the day being
 * counted is later than the last one already counted, which makes replaying a
 * whole log of answers land on the same count as answering them one morning at a
 * time. It also refuses a day that would move the run backwards, which is what a
 * job answered late says: "I did it on Tuesday" about a Tuesday already counted
 * is the same day, not another one.
 *
 * **It never runs past the end of the run**, because the rule stops offering
 * cards once the schedule is spent; this counts what the gardener was actually
 * handed rather than deciding how long the run is.
 *
 * @param planting - The planting as it stands.
 * @param on - The day the plants were put out, as `YYYY-MM-DD`.
 * @returns The planting, one day further into the run, or exactly as it was.
 */
export function plantingAfterHardeningDay(planting: Planting, on: string): Planting {
  if (planting.status !== 'active') return planting;
  if (on <= (planting.last_hardened_off_on ?? '')) return planting;
  return {
    ...planting,
    hardening_off_days_done: planting.hardening_off_days_done + 1,
    last_hardened_off_on: on,
  };
}

/**
 * The day the plants can actually go out, given where the run has got to.
 *
 * The climate date is a floor and never a promise. A run that started on time
 * and lost no days ends the day before the climate date and this returns it
 * unchanged. A run that lost three days to a cold snap, a weekend away or a
 * busier task taking the day's card ends three days later, and this says so, so
 * the card the gardener is reading today carries the date their own garden is
 * actually on rather than the one the plan opened with.
 *
 * @param plantOut - The frost-anchored planting-out date for this crop.
 * @param at - The day being generated for, which is the day this step falls on.
 * @param stepsLeft - How many days of the run remain, including today's.
 * @returns The later of the two, which is the honest date.
 */
export function projectedPlantingOut(plantOut: Date, at: Date, stepsLeft: number): Date {
  const finishes = addDays(at, stepsLeft);
  return finishes.getTime() > plantOut.getTime() ? finishes : plantOut;
}
