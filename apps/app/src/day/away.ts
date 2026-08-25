import {
  formatIsoDate,
  isResting,
  wasRestedWhileAway,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { endOfTheGrowingSeason, seasonYearOf } from '@trellis/task-engine';
import { z } from 'zod';

import { daysBetween } from './calendar';
import type { Season } from './season';

/**
 * How long the gardener has been away, and what they came back to.
 *
 * `scenario-coming-back.html` is the whole card. The sentence it draws has been
 * published since the onboarding scenario was written and had never appeared on
 * a phone, because it was drawn on the one screen that cannot know it: a
 * signed-out app has read no garden, so it can name no bed and count no day.
 * The first surface after the session opens is the day, and this is what the
 * day is given.
 *
 * Nothing here reads a clock and nothing here writes anything. `today` and the
 * record arrive as arguments, which is the rule the whole engine is built on and
 * the reason three shapes of one sentence can be driven without a device.
 */

/**
 * What the app remembers about the gardener's last visit.
 *
 * Two facts and not one. `openedOn` is the last day the app was opened, which is
 * what an absence is measured from: the card settles that a gardener who opened
 * the app and answered nothing was not away, and one who was on holiday with the
 * app in their pocket was. `reported` is the absence the day is speaking for,
 * and it exists so that the sentence stands for the whole of the morning it is
 * said on rather than vanishing the moment `openedOn` moves up to today.
 */
export interface AwayRecord {
  /** The last day the app was opened, in `YYYY-MM-DD` form. Moves forward only. */
  readonly openedOn: string;
  /**
   * The absence the sentence is standing for, or null where none is.
   *
   * `from` is the day it is counted from and `on` is the morning back, which is
   * the only day it is ever said on. Keying it to that day rather than to a flag
   * somebody has to clear is the shape the plan-moved line already keeps, and it
   * is what makes the sentence go away on its own: a gardener who opens the app
   * twice on the morning they get home reads it once, and by the next morning
   * `on` is no longer today and there is nothing to say.
   */
  readonly reported: { readonly from: string; readonly on: string } | null;
}

/** A calendar day, which is the only shape either date in the record takes. */
const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);

/** The stored shape, so a value written by another build cannot reach a sentence. */
const awayRecordSchema = z.object({
  openedOn: daySchema,
  reported: z.object({ from: daySchema, on: daySchema }).nullable(),
});

/**
 * The record the device is holding, or null where it holds nothing usable.
 *
 * A value that will not parse is read as no record at all, which is the same
 * answer an app opened for the first time gets: nothing is said, and the visit
 * being made now becomes the one the next absence is measured from.
 *
 * @param stored - Whatever came back off the device.
 * @returns The record, or null.
 */
export function awayRecordFrom(stored: unknown): AwayRecord | null {
  const parsed = awayRecordSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}

/**
 * How long an absence has to be before the app says anything at all.
 *
 * Seven days, which is the captain's decision of 24 August 2026. It is one whole
 * week, which is the unit this product already measures a gardener's time in,
 * and anything shorter is a weekend.
 */
const AWAY_FROM_DAYS = 7;

/**
 * The record after the app has been opened on `today`.
 *
 * Forward only, which is the whole of the rule: a phone whose calendar has gone
 * backwards, and a second opening on the same morning, both leave the record
 * exactly as it was, so the sentence cannot be recounted from a later day or
 * lost by the gardener putting the app down and picking it up again.
 *
 * A first ever opening reports nothing. There is no previous visit to measure
 * from, and counting from the day the garden was made would tell somebody who
 * has just set one up that it has been on its own.
 *
 * @param previous - What the device holds, or null where it holds nothing.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The record to write.
 */
export function openingRecord(previous: AwayRecord | null, today: string): AwayRecord {
  if (previous === null) return { openedOn: today, reported: null };
  if (today <= previous.openedOn) return previous;
  const days = daysBetween(previous.openedOn, today);
  // An absence long enough to name is reported on this one morning. Anything
  // shorter clears whatever the record held: `today` is past `openedOn` here, so
  // any report it carries was made on an earlier day and is already spent.
  return days !== null && days >= AWAY_FROM_DAYS
    ? { openedOn: today, reported: { from: previous.openedOn, on: today } }
    : { openedOn: today, reported: null };
}

/**
 * One plant that did not survive the absence.
 *
 * The crop's own name and the day the book already dates the ending from, which
 * is the same reading rather than a second one. See `endedIn` below.
 */
export interface AwayEnding {
  /** The crop's common name, lowered, as the sentence states it. */
  readonly crop: string;
  /** The day it ended, in `YYYY-MM-DD` form. */
  readonly on: string;
}

/**
 * What the day says about how long the gardener has been away.
 *
 * Three shapes, because "Nothing has gone wrong" is true or it is not. The
 * opening clause is the same in all three and the second half is whichever one
 * is true, which is the card's own structure: a reassurance with an exception
 * after it is not a reassurance.
 */
export type Away =
  | { readonly kind: 'nothing_ended'; readonly place: AwayPlace; readonly days: number }
  | {
      readonly kind: 'something_ended';
      readonly place: AwayPlace;
      readonly days: number;
      readonly ending: AwayEnding;
    }
  | { readonly kind: 'season_turned'; readonly place: AwayPlace; readonly since: string };

/**
 * What the sentence is about: one bed by name, or the whole garden.
 *
 * The card names one bed and names the one the sentence is about. Where several
 * beds went unattended it names the garden rather than listing them, because a
 * list of beds grows without limit and the sentence is one line.
 */
export type AwayPlace =
  { readonly kind: 'space'; readonly name: string } | { readonly kind: 'garden' };

/**
 * Whether a bed counts towards the sentence, which is whether it was being
 * tended over the absence rather than whether it is being tended now.
 *
 * A bed the gardener rested is out, because a resting bed was never on its own
 * and naming it would put the absence on something that was already put down on
 * purpose.
 *
 * A bed the **product** rested is in, and that is the departure worth knowing.
 * It was being tended when the gardener left, and it is resting now only because
 * this same absence rested it; see `garden/rest-while-away.ts`. Reading
 * `isResting` alone would make the sentence depend on whether that rest landed
 * before or after the band was drawn, which is two answers to one question.
 */
function tendedOverTheAbsence(space: GardenSpace): boolean {
  return !isResting(space) || wasRestedWhileAway(space);
}

/**
 * Which of the two the garden is, counted off the spaces that were being tended.
 *
 * The card names one bed where the absence is about one bed, and the garden
 * where it is about more than one or about none: a garden every bed of which was
 * already resting is still a garden somebody has been away from, and there is no
 * one bed to name.
 */
function placeOfGarden(spaces: readonly GardenSpace[]): AwayPlace {
  const tended = spaces.filter(tendedOverTheAbsence);
  const only = tended.length === 1 ? tended[0] : undefined;
  return only === undefined ? { kind: 'garden' } : { kind: 'space', name: only.name };
}

/**
 * The day one plant's season ended, which is the day the book files it on.
 *
 * `endOfTheGrowingSeason` read for the plant's own year, which is the same
 * reading `endingsOf` in `diary/book.ts` takes and the same day `end.ts` ended
 * the plant on. Deriving it a second way here would let the band and the book
 * disagree about the day the basil went.
 */
function endedOn(season: Season, planting: Planting): string {
  return formatIsoDate(endOfTheGrowingSeason(season.climate, seasonYearOf(planting)));
}

/** Every planting the season left `failed`, across every space the garden holds. */
function plantsThatFailed(season: Season): readonly Planting[] {
  return season.spaces.flatMap((space) =>
    space.plantings.filter((planting) => planting.status === 'failed'),
  );
}

/**
 * One planting as an ending, or null where the crop has no curated record.
 *
 * Null is the same refusal every other surface makes for the same reason: there
 * is no name to put in the sentence, and that is not a reason to say nothing at
 * all, so the day falls back to the shape that names no plant.
 *
 * @param season - The season, for the crops and the climate cell.
 * @param planting - The planting that came to nothing.
 * @returns The ending, or null.
 */
function endingOf(season: Season, planting: Planting): AwayEnding | null {
  const crop = season.crops.get(planting.crop_slug);
  return crop === undefined
    ? null
    : { crop: crop.common_name.toLowerCase(), on: endedOn(season, planting) };
}

/**
 * Whether an ending falls inside the absence.
 *
 * After the last visit, and not ahead of today. The second half is the guard the
 * book keeps, because the garden's status and the app's clock are settled by two
 * different hooks and a band stating a plant *would* come to nothing would be a
 * prediction.
 *
 * @param ending - The ending in question.
 * @param from - The day the absence is counted from.
 * @param today - Today, as the phone's own calendar states it.
 * @returns Whether it happened while the gardener was away.
 */
function insideTheAbsence(ending: AwayEnding, from: string, today: string): boolean {
  return ending.on > from && ending.on <= today;
}

/**
 * The later of two endings, which is the one the sentence names.
 *
 * A tie falls to the one already held, which is the order the garden holds its
 * spaces and its plants in, and that is the order they were added.
 *
 * @param held - The latest ending so far, or null.
 * @param ending - The one being weighed against it.
 * @returns Whichever is later.
 */
function later(held: AwayEnding | null, ending: AwayEnding): AwayEnding {
  return held !== null && held.on >= ending.on ? held : ending;
}

/**
 * The plant that came to nothing while the gardener was away, or null.
 *
 * Only a planting the season left `failed`, which is the status that says the
 * plant never produced: a crop that was picked and finished is not something
 * going wrong, and the sentence it would replace says nothing has.
 *
 * The most recent of them where several ended, because the sentence names one
 * plant and the freshest fact is the one a gardener coming through the door is
 * looking at.
 *
 * @param season - The season, for the garden, the crops and the climate cell.
 * @param from - The day the absence is counted from.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The ending, or null where nothing ended.
 */
function endedIn(season: Season, from: string, today: string): AwayEnding | null {
  let latest: AwayEnding | null = null;
  for (const planting of plantsThatFailed(season)) {
    const ending = endingOf(season, planting);
    if (ending === null || !insideTheAbsence(ending, from, today)) continue;
    latest = later(latest, ending);
  }
  return latest;
}

/**
 * Whether the absence has run past a whole season.
 *
 * The climate cell's own `growing_season_days`, which is the figure the season
 * sheet already counts its weeks against, so the length of a season has one
 * definition here rather than a number chosen for this sentence. The captain
 * settled on 24 August 2026 that a whole season is where the count of days gives
 * way to naming a month, and past one a figure in the hundreds says nothing a
 * gardener can orient by.
 */
function seasonHasTurned(season: Season, days: number): boolean {
  return days >= season.climate.growing_season_days;
}

/**
 * What the day has to say about the gardener having been away, or nothing.
 *
 * @param season - The gardener's season, for the garden and the climate cell.
 * @param record - What the device remembers about the last visit, or null.
 * @param today - Today, as the phone's own calendar states it.
 * @returns One of the three shapes, or null where there is nothing to say.
 */
export function awayFor(season: Season, record: AwayRecord | null, today: string): Away | null {
  const reported = record?.reported ?? null;
  // Said on the morning back and on no other. See `AwayRecord.reported`.
  if (reported?.on !== today) return null;
  const days = daysBetween(reported.from, today);
  if (days === null || days < AWAY_FROM_DAYS) return null;
  const place = placeOfGarden(season.spaces);
  if (seasonHasTurned(season, days)) {
    return { kind: 'season_turned', place, since: reported.from };
  }
  const ending = endedIn(season, reported.from, today);
  return ending === null
    ? { kind: 'nothing_ended', place, days }
    : { kind: 'something_ended', place, days, ending };
}
