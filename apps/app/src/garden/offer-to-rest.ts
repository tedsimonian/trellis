import { addDays, formatIsoDate, isResting, parseIsoDate, type GardenSpace } from '@trellis/domain';

import type { AnswerLog } from '../record/answers';

/**
 * Whether the product should offer to rest a bed, and what it can honestly say
 * about why.
 *
 * `scenario-offer-to-pause.html` is the card and its whole argument is one
 * sentence: **the app offers and the gardener chooses**. A bed being rested on
 * purpose and a bed that slipped a gardener's mind look exactly the same from
 * inside this product, and the two want opposite things, so nothing here decides
 * which it is looking at. It states what it can see, asks, and takes the answer.
 *
 * Pure, and it reads nothing the product does not already keep: the days the
 * season handed this bed work, the answer log, and two dates on the space. The
 * card's React Native note asks for exactly that.
 */

/**
 * How many whole weeks of silence the offer waits for.
 *
 * The captain's figure, 24 August 2026, and the card is explicit that no figure
 * of this kind is published anywhere in the token document, so it is the
 * captain's rather than the system's: "Four turns of it is the shortest stretch
 * that cannot be a holiday or a bad fortnight."
 */
export const WEEKS_OF_SILENCE = 4;

/** Days in one week, which is the unit the weekly budget is stated in. */
const DAYS_IN_A_WEEK = 7;

/** The whole stretch the offer measures, in days. */
export const SILENCE_DAYS = WEEKS_OF_SILENCE * DAYS_IN_A_WEEK;

/**
 * A gardener with one bed is never asked, which is the one condition that is
 * about the garden rather than about the bed.
 *
 * "A gardener with one bed who has stopped answering has stopped using the
 * product rather than stopped tending a bed, and offering to rest their whole
 * garden is the product giving up on them." Coming back after a while away is
 * the surface for that gardener, and it is a welcome rather than an offer.
 */
const SMALLEST_GARDEN_THE_OFFER_REACHES = 2;

/**
 * One job the plan handed out, as much of it as this reads.
 *
 * Two fields rather than a `TaskCandidate`, because two fields are the whole of
 * what deciding this needs: which bed the job was for, and which answer would be
 * an answer about it. Stating that here rather than importing the engine's own
 * shape keeps the rule readable and lets a test say what it means in one line;
 * a real candidate satisfies it as it stands.
 */
export interface PlannedJob {
  /** The identifier an answer names. */
  readonly id: string;
  /** The bed it was handed out for. */
  readonly garden_space_id: string;
}

/** One day of the plan, as much of it as this reads. */
export interface PlanDay {
  /** The calendar date, in the garden's own timezone. */
  readonly date: string;
  /** What the plan released into it. */
  readonly released: readonly PlannedJob[];
}

/** What the product can say about a bed it is offering to rest. */
export interface RestOffer {
  /** The bed, by the identifier the device knows it by. */
  readonly spaceId: string;
  /** What the gardener calls it, which the band names so they know which bed. */
  readonly spaceName: string;
  /**
   * How many jobs this bed was handed over the stretch, counted off the record.
   *
   * The evidence, and the subject of the sentence it goes in is the agent, so
   * the count reads as the product accounting for itself rather than as a tally
   * of what the gardener did not do.
   */
  readonly jobs: number;
  /** The first day of the stretch, as `YYYY-MM-DD`. */
  readonly since: string;
}

/** Everything the offer is decided from. */
export interface RestOfferInput {
  /** The bed being asked about. */
  readonly space: GardenSpace;
  /** How many spaces the garden holds, resting ones included. */
  readonly spaces: number;
  /**
   * The days of the plan, which are the record of what this bed was handed and
   * when.
   *
   * The days rather than the whole season, because that is the whole of what
   * this reads: a season carries the crops, the climate and the forecast, and
   * none of them can say anything about whether a gardener has answered.
   */
  readonly days: readonly PlanDay[];
  /** Every answer the gardener has given. */
  readonly log: AnswerLog;
  /** The day the question is being asked on, in the garden's own calendar. */
  readonly today: string;
}

/**
 * The last day anything was said about this bed, or null where nothing ever was.
 *
 * Three things speak, and each is a day the gardener or the product last said
 * something: the day the offer was last drawn, the day the gardener last said
 * they were still tending this bed, and the day they last answered anything
 * about it. The latest of them is where the stretch of silence begins counting,
 * so a gardener who has been asked once is not asked again until another whole
 * four weeks have gone by from that day.
 *
 * @param space - The bed, which carries the two dates the product wrote.
 * @param answered - Every day anything about this bed was answered.
 * @returns The day, or null.
 */
function lastSpokenDay(
  space: GardenSpace,
  answered: readonly string[],
  today: string,
): string | null {
  const spoke = [offeredBefore(space, today), space.still_tending_said_on, ...answered].filter(
    (day): day is string => day !== undefined,
  );
  return spoke.reduce<string | null>(
    (latest, day) => (latest === null || day > latest ? day : latest),
    null,
  );
}

/**
 * The day the offer was last drawn, unless that day is today.
 *
 * The band is written down as said the first time the day screen draws it, and
 * the sentence stands for the whole of the day it was first drawn on: this is
 * the same allowance `stillOwed` makes for the plan-moved line, and without it
 * the offer would silence itself in the frame after it appeared.
 *
 * The other two things that speak are not treated this way, because both are
 * the gardener speaking: an answer given this morning really has ended the
 * silence, and so has saying they are still tending the bed.
 *
 * @param space - The bed.
 * @param today - The day the question is being asked on.
 * @returns The day, or undefined where it was never offered or was offered today.
 */
function offeredBefore(space: GardenSpace, today: string): string | undefined {
  const offered = space.rest_offered_on;
  return offered === today ? undefined : offered;
}

/**
 * The day the stretch of silence opens on, which is the day the sentence names.
 *
 * "I have handed you eleven jobs for it since 2 May" is a claim about a stretch
 * with a start, so the start is read rather than assumed: the day after anything
 * was last said, or, where nothing ever was, the first day this bed was handed
 * anything at all.
 *
 * @param spokeOn - The last day anything was said, or null.
 * @param jobDays - Every day the plan handed this bed a job.
 * @param floor - The day to fall back to where neither is known.
 * @returns The first day of the stretch.
 */
function stretchOpensOn(spokeOn: string | null, jobDays: readonly string[], floor: string): string {
  if (spokeOn !== null) return formatIsoDate(addDays(parseIsoDate(spokeOn), 1));
  return jobDays.reduce<string>((earliest, day) => (day < earliest ? day : earliest), floor);
}

/**
 * Every day the plan handed this bed a job, oldest first.
 *
 * @param plan - The days of the plan.
 * @param spaceId - The bed.
 * @returns One entry per released job, carrying the day it fell on.
 */
function jobDaysFor(plan: readonly PlanDay[], spaceId: string): readonly string[] {
  const days: string[] = [];
  for (const day of plan) {
    for (const candidate of day.released) {
      if (candidate.garden_space_id === spaceId) days.push(day.date);
    }
  }
  return days;
}

/**
 * Every day the gardener answered anything about this bed.
 *
 * An answer names a task and a task carries no space, so the plan is what joins
 * the two: the candidate the answer names is the one the plan released, and the
 * candidate names its bed. That is the same join `day/day.ts` already makes, and
 * it is why nothing new is stored to measure this.
 *
 * Every kind of answer counts. A deferral is the gardener saying they are still
 * there, so one Not today anywhere in the stretch is enough to say the bed has
 * not been abandoned.
 *
 * @param plan - The days of the plan.
 * @param log - Every answer.
 * @param spaceId - The bed.
 * @returns The days, in no particular order.
 */
function answerDaysFor(
  plan: readonly PlanDay[],
  log: AnswerLog,
  spaceId: string,
): readonly string[] {
  const here = new Set<string>();
  for (const day of plan) {
    for (const candidate of day.released) {
      if (candidate.garden_space_id === spaceId) here.add(candidate.id);
    }
  }
  return log.filter((record) => here.has(record.taskId)).map((record) => record.answeredOn);
}

/**
 * Whether each of the four weeks ending today handed this bed something to do.
 *
 * This is what stops the offer firing on a bed that was only ever quiet. "A bed
 * nobody was asked about cannot have been ignored, and telling its gardener
 * otherwise would be the product inventing a failure." A count of days would
 * fire on a bed in February that nobody was asked about, and the gardener would
 * read it as the product not knowing what season it is.
 *
 * @param jobDays - Every day the plan handed this bed a job.
 * @param today - The day the question is being asked on.
 * @returns True where every one of the four weeks holds at least one job.
 */
function workedEveryWeek(jobDays: readonly string[], today: string): boolean {
  const end = parseIsoDate(today);
  for (let week = 0; week < WEEKS_OF_SILENCE; week += 1) {
    const opens = formatIsoDate(addDays(end, -((week + 1) * DAYS_IN_A_WEEK) + 1));
    const closes = formatIsoDate(addDays(end, -week * DAYS_IN_A_WEEK));
    if (!jobDays.some((day) => day >= opens && day <= closes)) return false;
  }
  return true;
}

/**
 * The offer this bed is owed today, or null where it is owed none.
 *
 * The five conditions the card lists, in the order that makes the cheapest one
 * fail first, and every one of them is a refusal rather than a reason: the offer
 * is drawn only where all five hold.
 *
 * @param input - Everything the offer is decided from.
 * @returns What the product can say, or null.
 */
export function restOffer(input: RestOfferInput): RestOffer | null {
  if (isResting(input.space)) return null;
  if (input.spaces < SMALLEST_GARDEN_THE_OFFER_REACHES) return null;

  const jobDays = jobDaysFor(input.days, input.space.id);
  const answered = answerDaysFor(input.days, input.log, input.space.id);
  const spokeOn = lastSpokenDay(input.space, answered, input.today);
  const floor = formatIsoDate(addDays(parseIsoDate(input.today), -(SILENCE_DAYS - 1)));
  if (spokeOn !== null && spokeOn >= floor) return null;
  if (!workedEveryWeek(jobDays, input.today)) return null;

  const since = stretchOpensOn(spokeOn, jobDays, floor);
  const jobs = jobDays.filter((day) => day >= since && day <= input.today).length;
  return { spaceId: input.space.id, spaceName: input.space.name, jobs, since };
}

/** Everything the garden's own offer is decided from. */
export interface GardenOfferInput {
  /** Every space the gardener has, resting ones included. */
  readonly spaces: readonly GardenSpace[];
  /** The days of the plan, across the whole garden. */
  readonly days: readonly PlanDay[];
  /** Every answer the gardener has given. */
  readonly log: AnswerLog;
  /** The day the question is being asked on, in the garden's own calendar. */
  readonly today: string;
}

/**
 * The one offer the day is drawing, or null where it is drawing none.
 *
 * One at a time and never a list, because the band is one sentence naming one
 * bed. `scenario-offer-to-pause.html` says outright what that costs and accepts
 * it: "A gardener with four beds all in this state gets four bands over four
 * days." Whether four beds should become one offer about the garden is open with
 * the captain on that card, so nothing here decides it.
 *
 * The garden's own order, which is the order the spaces were added, so the bed
 * that has been silent longest is not preferred over the bed beside it: both are
 * silent by exactly the same measure and any ranking between them would be a
 * claim this product cannot make.
 *
 * @param input - The garden, the plan, the record and today.
 * @returns The offer, or null.
 */
export function gardenRestOffer(input: GardenOfferInput): RestOffer | null {
  for (const space of input.spaces) {
    const offer = restOffer({
      space,
      spaces: input.spaces.length,
      days: input.days,
      log: input.log,
      today: input.today,
    });
    if (offer !== null) return offer;
  }
  return null;
}
