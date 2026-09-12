import type { CropRecord } from '@trellis/crop-schema/pure';
import { readForecast } from '@trellis/domain';
import type { Forecast, ForecastDay, GardenSpace, TaskCandidate } from '@trellis/domain';
import { replaySeason } from '@trellis/task-engine';

import { jobKey } from '../day/day';
import { seasonFromWire } from '../day/season';
import { trimmedSeason } from './trim';
import type {
  WireCandidate,
  WireReplanAdded,
  WireSeededDay,
  WireSeededSeason,
} from '../generated/seeded-season';

/**
 * Rebuilding a plan when the garden changes shape.
 *
 * The captain settled the rule on 12 August 2026: adding a space re-plans from
 * today across every space under the one shared weekly budget. A gardener has
 * one hour a week and not one hour per space, so planning the new bed forward
 * on its own would let two plans together exceed the promise the product
 * printed. The rejected alternative was leaving the first space untouched, and
 * it was rejected for exactly that reason.
 *
 * The accepted cost is that work already promised can move. That is why this
 * module counts what moved as well as producing the new plan: the same decision
 * requires the gardener be told rather than have their plan quietly rewritten.
 *
 * A garden changing shape is one of the eight things that rebuild a plan. The
 * second is the weather moving on under it, which the captain settled on
 * 14 August 2026. The third is a seed going into the ground, which the captain
 * settled on 19 August 2026: a planting the gardener has just sown is `active`,
 * and that is the state almost every rule in the engine generates from. The
 * fourth is the gardener saying what a plant looks like, which moves it along
 * its own spine and opens the work its new stage asks for. The fifth is the
 * gardener finishing a job the plant itself was waiting on, which is planting
 * out on the nine records that gate `vegetative` on it, and a day of a
 * hardening-off run on every record that states one. The sixth is the gardener
 * finishing a job that only ever happens once, which takes it out of the plan
 * for the rest of the season. The seventh is the gardener watering a plant,
 * which is the day both watering rules count their cadence from. The eighth is
 * the gardener shading a bed, which is how long the heat rule stays quiet about
 * it. All eight are the same replay, and they differ only in what the season
 * says about itself afterwards; `reforecastSeason`, `resownSeason`,
 * `restockedSeason`, `restagedSeason`, `reworkedSeason`, `resettledSeason`,
 * `rewateredSeason` and `reshadedSeason` at
 * the foot of this file are the ones that say nothing.
 *
 * Everything here is pure. `use-season.tsx` holds the result;
 * `onboarding/use-onboarding.ts` fetches the forecast a new space plans
 * against, and `season/use-forecast-refresh.ts` fetches the one a fresh
 * forecast plans against.
 */

/** What the plan is being rebuilt from, and what it is being rebuilt for. */
export interface ReplanInput {
  /** The season as it is stored, which is what the device holds and what is written back. */
  readonly wire: WireSeededSeason;
  /**
   * Every space the new plan covers, in the order the gardener added them.
   *
   * All of them, always, including the ones that are not changing. That is the
   * whole of the captain's decision expressed as an argument.
   */
  readonly spaces: readonly GardenSpace[];
  /** The curated record behind every crop any of those spaces plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** A fresh forecast for the garden, reaching forward from today. */
  readonly forecast: Forecast;
  /** Today, in the garden's own timezone, as `YYYY-MM-DD`. */
  readonly today: string;
  /**
   * The jobs the gardener has already answered, by identifier.
   *
   * Off the answer log through `useSettledJobs`, and handed to the replay so a
   * card that is finished with is not one the rebuild can replace. See
   * `SeasonInput.answered`, which is the device's own reading of the
   * `status = 'released'` clause the scheduled pass gets from the database.
   */
  readonly answered: ReadonlySet<string>;
}

/**
 * Where one piece of work sat in a plan.
 *
 * The day it was released on and the window it carried. All three move
 * together in practice, and all three are compared, because a job handed over
 * on the same morning with a window that closes two days earlier has moved as
 * surely as one handed over on a different day.
 */
interface Placement {
  readonly date: string;
  readonly windowStart: string;
  readonly windowEnd: string;
}

/**
 * Where each piece of work first sits from today onward, keyed by the job.
 *
 * The earliest occurrence and not every one of them, because a watering job
 * re-issued every morning is one job rather than seven. That is the same fold
 * the season sheet makes, on the same `jobKey`, so the two counts cannot
 * disagree about what a job is.
 *
 * @param days - A plan's days, in date order.
 * @param today - The first day that still counts, as `YYYY-MM-DD`.
 * @returns One placement per job.
 */
function placementsFrom(
  days: readonly WireSeededDay[],
  today: string,
): ReadonlyMap<string, Placement> {
  const found = new Map<string, Placement>();
  for (const day of days) {
    if (day.date < today) continue;
    for (const candidate of day.released) {
      const key = jobKey(candidate);
      if (found.has(key)) continue;
      found.set(key, {
        date: day.date,
        windowStart: candidate.window_start,
        windowEnd: candidate.window_end,
      });
    }
  }
  return found;
}

/**
 * How many jobs the gardener had already been promised are somewhere else now.
 *
 * Counted over the old plan rather than the new one, because a job the new
 * space brought with it has not moved: it did not exist. A job the rebuild
 * dropped altogether counts, because from the gardener's side a job that is no
 * longer there has moved as far as a job can.
 *
 * @param before - The plan as it stood.
 * @param after - The plan as it stands now.
 * @param today - The first day that still counts.
 * @returns The count.
 */
function movedJobsBetween(
  before: readonly WireSeededDay[],
  after: readonly WireSeededDay[],
  today: string,
): number {
  const now = placementsFrom(after, today);
  let moved = 0;
  for (const [key, was] of placementsFrom(before, today)) {
    const is = now.get(key);
    if (is === undefined || !samePlacement(was, is)) moved += 1;
  }
  return moved;
}

/** Whether a job sits exactly where it sat. */
function samePlacement(was: Placement, is: Placement): boolean {
  return (
    was.date === is.date && was.windowStart === is.windowStart && was.windowEnd === is.windowEnd
  );
}

/**
 * The fresh forecast from today onward, which is what a rebuild plans against.
 *
 * A forecast reaching back behind today would have the engine plan days the
 * gardener has already lived through, and those days are kept rather than
 * rebuilt. So the slice is made here rather than being asked of the caller: a
 * few extra rows on the front of a recording is an easy thing to hand over by
 * accident and a hard thing to see afterwards.
 *
 * @param forecast - Whatever the caller fetched.
 * @param today - The first day being planned, as `YYYY-MM-DD`.
 * @returns The same forecast, from today.
 */
function fromToday(forecast: Forecast, today: string): Forecast {
  return { ...forecast, days: forecast.days.filter((day) => day.date >= today) };
}

/**
 * Whether a forecast has anything left in it for a rebuild to plan against.
 *
 * The exact question `fromToday` above answers by slicing, asked before the
 * slice rather than after it, because a slice that comes back empty is not a
 * shorter plan: `planningDays` in `packages/task-engine/src/replay.ts` returns
 * nothing at all for a forecast holding no days, so a rebuild carried out on
 * weather entirely behind today replaces the gardener's whole season with a plan
 * that reaches nothing. Measured on the committed season: 58 planned days become
 * 9, none of them at or after the day of the rebuild.
 *
 * It asks whether the forecast reaches today and never whether it opens on
 * today, and those are two questions because the edge drops a day the source
 * gave an incomplete reading for. A forecast opening on tomorrow still carries the
 * rebuild, because the plan takes its first day from `today` rather than from
 * the forecast: today is planned against no weather rather than not planned at
 * all, which keeps its row, its cards and the diary filed against it.
 *
 * Two calendar days compared as the labels they are, so this reads no clock and
 * answers the same on a phone standing anywhere. See
 * `rebuild-past-the-forecast.test.ts`, which asks it from both ends of the day.
 *
 * @param forecast - Whatever the caller fetched or the season already held.
 * @param today - The first day being planned, as `YYYY-MM-DD`.
 * @returns True when the rebuild can be carried.
 */
export function forecastCarriesARebuild(forecast: Forecast, today: string): boolean {
  return forecast.days.some((day) => day.date >= today);
}

/**
 * The forecast the rebuilt season carries, which is both halves spliced at today.
 *
 * The fresh one reaches forward and the stored one holds the days behind it, and
 * a row that has already been drawn is a record of what the weather was. The
 * diary and the day's own header read a row by date, so dropping the past half
 * would blank the weather on every day already lived through. Everything else
 * about the forecast, including where it came from and when it was issued, is
 * the fresh one's, because that is the issue this plan was built on.
 *
 * @param stored - The forecast the season already carried.
 * @param ahead - The fresh forecast, already sliced to today onward.
 * @param today - Today, as `YYYY-MM-DD`.
 * @returns The forecast to store.
 */
function splicedForecast(stored: Forecast, ahead: Forecast, today: string): Forecast {
  const behind: readonly ForecastDay[] = stored.days.filter((day) => day.date < today);
  return { ...ahead, days: [...behind, ...ahead.days] };
}

/**
 * A plan with every card the rebuild took back moved off the days that drew it.
 *
 * Two judgements reach this, and both are the engine's rather than the app's. A
 * superseded card is one a fresher candidate replaced, which is a warning whose
 * event or band moved under it; a withdrawn card is one the fresh generator no
 * longer proposes at all, because the frost walked back out of the forecast or
 * the rain covered the watering. Either way the gardener must not go on reading
 * it: left in, they would hold a warning naming one night beside its replacement
 * naming another, or one naming a night the forecast no longer has.
 *
 * The days behind today are kept verbatim and the replay never emits them, so
 * nothing under `replaySeason` can move one and the caller has to.
 *
 * **The card is moved rather than deleted, and that is the whole shape of this
 * function.** It goes from `released`, which every screen reads, to `withdrawn`,
 * which no screen reads and `carriedTasks` counts: the card really did go out,
 * it was on the gardener's stage and it spent a slot of their week, so
 * `releasedInTheWeekBefore` must go on counting it. Deleting it instead handed
 * that slot back, which is the account's own answer through
 * `countReleasedThisWeek` and the season simulator's through its ledger, and it
 * made the device the odd one out.
 *
 * **A card the gardener has answered is never moved**, wherever it sits.
 * `replaySeason` already keeps an answered job out of its own open set, so it
 * cannot propose one for retirement; this is the second guard on the same rule,
 * at the point the plan is written rather than at the point it is read. The
 * failure it stands against is silent and cannot be undone: the diary is
 * written from the cards on the days behind today, so dropping one takes an
 * entry for work the gardener really did off the book for good.
 *
 * @param days - The whole plan, both halves already spliced at today.
 * @param takenBack - The identities the rebuild retired or withdrew.
 * @param answered - The jobs the gardener has already settled.
 * @returns The same days, each with those cards moved across.
 */
function withoutTheCardsTakenBack(
  days: readonly WireSeededDay[],
  takenBack: readonly string[],
  answered: ReadonlySet<string>,
): readonly WireSeededDay[] {
  const gone = new Set(takenBack.filter((id) => !answered.has(id)));
  if (gone.size === 0) return days;
  return days.map((day) => {
    const moved = day.released.filter((candidate) => gone.has(candidate.id));
    if (moved.length === 0) return day;
    return {
      ...day,
      released: day.released.filter((candidate) => !gone.has(candidate.id)),
      withdrawn: [...day.withdrawn, ...moved],
    };
  });
}

/** Everything a card can still be about, out of the garden as it now stands. */
interface HeldSubjects {
  /** Every space the gardener still has. */
  readonly spaces: ReadonlySet<string>;
  /** Every plant still standing in one of them. */
  readonly plantings: ReadonlySet<string>;
}

/**
 * What the garden still holds, as the two identities a candidate names.
 *
 * @param spaces - The garden as it now stands.
 * @returns The spaces and the plants a card may still speak for.
 */
function heldSubjects(spaces: readonly GardenSpace[]): HeldSubjects {
  return {
    spaces: new Set(spaces.map((space) => space.id)),
    plantings: new Set(spaces.flatMap((space) => space.plantings.map((planting) => planting.id))),
  };
}

/**
 * Whether the garden still holds what one card speaks for.
 *
 * The space and the plant, which are the two identities every candidate carries
 * and the whole of what a card can be about. The container is not one of them
 * and needs to be: a container that goes takes its plants with it, in
 * `withoutContainer` on the device and in `archive_container`'s own statement on
 * the account, so a card about a container that has gone is a card about a plant
 * the garden no longer holds.
 *
 * @param candidate - The card.
 * @param held - What the garden still holds.
 * @returns Whether it still has a subject.
 */
function stillInTheGarden(candidate: WireCandidate, held: HeldSubjects): boolean {
  if (!held.spaces.has(candidate.garden_space_id)) return false;
  return candidate.planting_id === null || held.plantings.has(candidate.planting_id);
}

/**
 * A plan with the work promised for something the garden no longer holds taken
 * out of the days behind today.
 *
 * The days ahead of today need none of this, because they are thrown away and
 * planned again from the garden as it now stands. The days behind today are kept
 * verbatim, and that is what lets a card outlive its own subject: a job is handed
 * to every day its window covers, so a watering card released on Tuesday for a
 * bed the gardener took out on Wednesday was still on Thursday morning's screen,
 * stating a depth of water over a container that is not there. It also went on
 * spending the week, because the days behind today are handed to `replaySeason`
 * as the work the garden is already carrying and `releasedInTheWeekBefore` counts
 * every one of them: the bed that went was still taking its share of the one hour
 * the gardener has, from beds that are still being tended.
 *
 * **A card the gardener has answered is never taken out**, wherever it sits, for
 * the reason `withoutTheCardsTakenBack` gives above: the diary is written from the cards
 * on the days behind today, so dropping one takes an entry for work the gardener
 * really did off the book for good. A gardener who watered a bed on Tuesday
 * watered it, whatever they did with the bed on Wednesday.
 *
 * It runs on every rebuild rather than on the ones that make a garden smaller,
 * and it costs nothing where nothing went: a plan whose every card still has a
 * subject is handed straight back. One reading rather than one per cause is what
 * stops the next thing that can take a plant out of a garden forgetting it.
 *
 * @param days - The whole plan, oldest first.
 * @param spaces - The garden as it now stands.
 * @param today - Today, as `YYYY-MM-DD`.
 * @param answered - The jobs the gardener has already settled.
 * @returns The same days, each less whatever it promised for something gone.
 */
function withoutWorkForWhatIsGone(
  days: readonly WireSeededDay[],
  spaces: readonly GardenSpace[],
  today: string,
  answered: ReadonlySet<string>,
): readonly WireSeededDay[] {
  const held = heldSubjects(spaces);
  const kept = days.map((day) => {
    if (day.date >= today) return day;
    const stands = (candidate: WireCandidate): boolean =>
      answered.has(candidate.id) || stillInTheGarden(candidate, held);
    const released = day.released.filter(stands);
    // The withdrawn list is read for the count of the gardener's week, so a card
    // for a bed that has gone has to leave it too or that bed goes on taking a
    // share of the one hour there is.
    const withdrawn = day.withdrawn.filter(stands);
    return released.length === day.released.length && withdrawn.length === day.withdrawn.length
      ? day
      : { ...day, released, withdrawn };
  });
  return kept.every((day, at) => day === days[at]) ? days : kept;
}

/** A candidate on its way back to the shape the device stores. */
function toWire(candidate: TaskCandidate): WireCandidate {
  return {
    ...candidate,
    window_start: candidate.window_start.toISOString(),
    window_end: candidate.window_end.toISOString(),
  };
}

/**
 * A garden that has just grown, which is one more space or one more plant.
 *
 * The two are one event to the plan: a rebuild from today across every space
 * under the one shared weekly budget, with work already promised free to move.
 * They differ in one word of the sentence the day says about it, so the noun
 * travels with the rebuild rather than being worked out afterwards.
 */
export interface GrownGardenInput extends ReplanInput {
  /** What the gardener just added, and how many of them. */
  readonly added: WireReplanAdded;
}

/** A rebuilt plan, before anything has been decided about what to say about it. */
interface Rebuilt {
  readonly wire: WireSeededSeason;
  readonly movedJobs: number;
}

/**
 * The season a refused rebuild hands back, which is the garden and the standing
 * plan.
 *
 * The garden the caller was given, because that half is a fact the gardener
 * stated: a bed they described, a plant they chose, a crop record the garden now
 * names. It survives whatever else is true. The plan is the half that cannot be
 * rebuilt, so it stays exactly as it stood and the next fresh forecast rebuilds
 * around it, which is the sentence `withStocked`, `withRemoved` and
 * `rebuiltAround` in `use-season.tsx` each already say in their own words.
 *
 * The forecast is not touched either. A forecast that cannot carry a rebuild is
 * not one worth storing over the one the season already has: the stored one is
 * what dates the stale-weather band, and replacing it with something further
 * behind would make that band say something less true.
 *
 * @param input - The rebuild that was refused.
 * @returns The season to store.
 */
function withoutRebuilding(input: ReplanInput): WireSeededSeason {
  return { ...input.wire, spaces: input.spaces, crops: Object.fromEntries(input.crops) };
}

/**
 * The plan rebuilt from today, and what it moved.
 *
 * Everything before today is kept exactly as it was. A day that has already
 * happened is a day the gardener lived through, and the diary files against it,
 * so a rebuild that rewrote last week would rewrite a record of what was done.
 * Those same days are handed to the engine as what the garden is already
 * carrying, which is what keeps the shared weekly budget a promise across the
 * seam: jobs released in the week behind today have already been spent.
 *
 * It says nothing about itself. What the day is told is the caller's answer,
 * because the two callers have two different answers to give.
 *
 * **A rebuild the weather cannot carry is refused rather than carried out.**
 * The engine plans the days of the forecast it is handed, so weather that is
 * entirely behind today plans no days at all and the gardener is left holding a
 * season that reaches nothing while the day screen goes on drawing cards carried
 * forward from earlier days. Ten of the callers already asked
 * `forecastStillReaches` before reaching this function, which is a rule kept by
 * convention at every door rather than by the room; this is the same rule made
 * total, on the argument `fromToday` above already makes about the slice it
 * takes for itself. Refusing here says nothing to the gardener on purpose: the
 * season keeps the weather it had, so the day's own quiet strip already writes
 * "I have not been able to check your weather since {day}", and a second
 * sentence would be the product explaining itself twice. See
 * `useForecastRefresh`, which says the same about a fetch that failed.
 *
 * @param input - The stored season, every space, the crops, the weather and today.
 * @returns The season, carrying whatever account of a rebuild it already had, or
 *          null where the weather could not carry the rebuild.
 */
function rebuiltSeason(input: ReplanInput): Rebuilt | null {
  const { wire, today } = input;
  if (!forecastCarriesARebuild(input.forecast, today)) return null;
  const ahead = fromToday(input.forecast, today);
  // Settled before either reading of the past is taken, because both of them
  // carry a stale card forward: `before` puts it back on the gardener's screen
  // and `carried` spends their week on it. See `withoutWorkForWhatIsGone`.
  const kept = withoutWorkForWhatIsGone(wire.days, input.spaces, today, input.answered);
  const before = kept.filter((day) => day.date < today);
  const carried = seasonFromWire({ ...wire, days: kept }).days.filter((day) => day.date < today);

  const replayed = replaySeason({
    spaces: input.spaces,
    crops: input.crops,
    // The cell the season already holds, which the terrain guard has had its say
    // about. Guarding it again would pull the planting window in a second time.
    climate: wire.climate,
    // The one crossing from the stored recording to the series the rules read;
    // see `readForecast` in `@trellis/domain`.
    forecast: readForecast(ahead),
    // Today, which is the seam this whole function is built around: the days
    // behind it are kept and the days from it are replanned. Taking it off the
    // forecast instead would open the plan on tomorrow whenever today's weather
    // row is missing, and today's row would then belong to neither half.
    from: today,
    // The same week the first plan was built against, part for part. A rebuild
    // spends the week the gardener answered rather than a fresh one, which is
    // why the plan carries it at all.
    timeInvestment: wire.timeInvestment,
    carried,
    answered: [...input.answered],
  });

  const days: readonly WireSeededDay[] = withoutTheCardsTakenBack(
    [
      ...before,
      ...replayed.days.map((day) => ({
        date: day.date,
        released: day.released.map(toWire),
        held: day.held,
        withdrawn: day.withdrawn.map(toWire),
      })),
    ],
    replayed.withdrawn,
    input.answered,
  );

  return {
    // Trimmed after the replay rather than before it, because the days behind
    // today are what the engine was just handed as the work the garden is
    // already carrying. Cutting them first would take the gardener's spent week
    // out of the count that the plan above was built against.
    wire: trimmedSeason({
      wire: {
        ...wire,
        spaces: input.spaces,
        crops: Object.fromEntries(input.crops),
        forecast: splicedForecast(wire.forecast, ahead, today),
        days,
      },
      today,
      answered: input.answered,
    }),
    movedJobs: movedJobsBetween(wire.days, days, today),
  };
}

/**
 * The plan rebuilt around something the gardener just added, and what it moved.
 *
 * The account of it opens unsaid, and the day fills that in the first time it
 * draws the line. The day the rebuild happened is deliberately not recorded:
 * adding a space leaves the gardener on the Garden tab, so the day screen is
 * usually not opened again until the next morning, and keying the line to the
 * rebuild would lose it for every gardener who adds a space in the evening. See
 * `notice.ts`, which decides, and `day/use-plan-moved.ts`, which records.
 *
 * @param input - The rebuild, and what was added to cause it.
 * @returns The season to store, with its own account of what changed.
 */
export function replannedSeason(input: GrownGardenInput): WireSeededSeason {
  const rebuilt = rebuiltSeason(input);
  // A refused rebuild moved nothing, so it has nothing to say and must not
  // overwrite the account of the last rebuild that did move something.
  if (rebuilt === null) return withoutRebuilding(input);
  return {
    ...rebuilt.wire,
    replan: { saidOn: null, movedJobs: rebuilt.movedJobs, added: input.added },
  };
}

/**
 * The plan rebuilt with nothing said about it, which is what six of the seven
 * rebuilds are.
 *
 * The sentence the day says about a rebuild is written for something the
 * gardener added: "I have moved two jobs to fit your new space in." Weather
 * arriving is not something they did, and a seed going in, a plant growing on, a
 * job finished for good and a plant watered are things they did that the
 * sentence has no noun for, so all of them leave the last account of a rebuild
 * exactly as it was
 * rather than narrating a fresh count under words that are not true of it.
 * Writing a sentence for any of them is a question for the design system, and
 * this file must not answer it by inventing one.
 *
 * @param input - The stored season, every space, the crops, the weather and today.
 * @returns The season to store, carrying whatever account of a rebuild it had.
 */
function quietlyRebuilt(input: ReplanInput): WireSeededSeason {
  const rebuilt = rebuiltSeason(input);
  return rebuilt === null
    ? withoutRebuilding(input)
    : { ...rebuilt.wire, replan: input.wire.replan };
}

/**
 * The plan rebuilt around a planting that has just gone into the ground.
 *
 * The gardener answering a sowing job Done is what moves a planting from
 * `planned` to `active`, and that is the state the engine generates almost
 * everything from: watering, thinning, staking, frost, harvest. So the plan the
 * gardener is holding was built for a garden that no longer exists and has to be
 * built again, and it is the whole garden for the reason adding a space is the
 * whole garden: the weekly budget is the gardener's rather than the bed's.
 *
 * The stored forecast rather than a fresh one. A sowing is answered wherever the
 * gardener is standing, which is a bed with no signal as often as not, and the
 * weather the plan already holds is the weather it was already drawn on.
 * `forecastStillReaches` in `season/sown.ts` is the guard on that, and it is the
 * caller's to make.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function resownSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around something the gardener now has.
 *
 * The acquisition rule is the one rule in the engine that reads a supply mark,
 * and it reads it as a gate: a supply the gardener says they have raises no job
 * at all. So a mark that reached the garden and not the plan would leave the
 * card the gardener has just dealt with standing on every morning left in its
 * window, which is what the mark exists to stop.
 *
 * Where the thing was the plant itself, the answer also put a plant in the
 * garden, so this rebuild does the job `resownSeason` does as well: a bought
 * plant that has just crossed to `active` is a plant fourteen further rules can
 * speak about and the plan in the gardener's hand was built for a garden without
 * it. See `plantingAfterAcquiring` and `season/stocked.ts`.
 *
 * The whole garden, for the reason `resownSeason` is the whole garden: the hour
 * a week is the gardener's rather than the bed's, so a job dropping out of the
 * week has to be able to let work in another bed through.
 *
 * The stored forecast rather than a fresh one, and for the same reason again: a
 * seed job is answered standing in a shed or a shop, which is the worst signal
 * a gardener has all week. `forecastStillReaches` in `season/sown.ts` is the
 * guard on that, and it is the caller's to make.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function restockedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt against a fresher forecast, saying nothing about what moved.
 *
 * The same rebuild as above and a different thing to have happened. Adding a
 * space is something the gardener did, so the captain's decision of 12 August
 * 2026 requires they be told their week was re-cut around it, and
 * `planMovedLine` is the sentence that tells them: "I have moved two jobs to
 * fit your new space in." A forecast arriving is not something the gardener
 * did, that sentence is not true of it, and no card writes one that is. So the
 * account of the last rebuild is left exactly as it was rather than being
 * overwritten with a count the day would narrate under the wrong words.
 *
 * The gardener is not left in the dark by that. The plan is drawn from the
 * weather, so a job the fresh forecast moved is drawn where the fresh forecast
 * puts it, and `screens-season-today.html` already states that a season is
 * computed from a plan and a forecast. Whether the design system wants a
 * sentence of its own for a weather-driven rebuild is a question for the design
 * system, and this file must not answer it by inventing one.
 *
 * @param input - The stored season, every space, the crops, the fresh weather
 *        and today.
 * @returns The season to store.
 */
export function reforecastSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around a plant the gardener has just looked at.
 *
 * The fourth rebuild, and the one the whole growth chain hangs on. Every curated
 * record gates its second stage on something only a person standing in the
 * garden can know, so a planting the gardener has answered about is at a stage
 * the plan was never built for: thinning, staking, pinching, feeding and picking
 * are all generated from a stage rather than from a date. Rebuilding is what
 * turns that answer into work on the day.
 *
 * The whole garden and the shared weekly budget, for the reason `resownSeason`
 * is the whole garden: the hour a week is the gardener's rather than the bed's,
 * and a stage that has just opened four new jobs has to be able to move work in
 * another bed rather than being added on top of a week that is already full.
 *
 * The stored forecast rather than a fresh one, and for the same reason again: a
 * question about a plant is answered standing in front of the plant, which is
 * where the signal is worst. `forecastStillReaches` in `season/sown.ts` is the
 * guard, and it is the caller's to make.
 *
 * Nothing is said about it. The plan-moved sentence is written for something the
 * gardener added and there is no card that writes one for a plant that grew, so
 * this leaves the last account of a rebuild exactly as it was; see
 * `quietlyRebuilt`.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function restagedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around a plant the gardener has just worked on.
 *
 * The fifth rebuild, and the other half of the growth chain the fourth opened.
 * Nine of the thirty-five curated records gate `vegetative` on a completed
 * planting-out job, so answering that job is what carries those plants past
 * `seedling` and into every rule a later stage asks for; a day of a
 * hardening-off run is the other thing a finished job settles, and the rule that
 * offers the next day of the run reads the count off the planting.
 *
 * The whole garden and the shared weekly budget, for the reason `resownSeason`
 * is the whole garden: the hour a week is the gardener's rather than the bed's,
 * and a stage that has just opened four new jobs has to be able to move work in
 * another bed rather than being added on top of a week that is already full.
 *
 * The stored forecast rather than a fresh one, and for the same reason again: a
 * planting-out job is answered standing over the bed, which is where the signal
 * is worst. `forecastStillReaches` in `season/sown.ts` is the guard, and it is
 * the caller's to make.
 *
 * Nothing is said about it, for the reason `restagedSeason` says nothing: the
 * plan-moved sentence is written for something the gardener added, and there is
 * no card that writes one for a plant that grew.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function reworkedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around a job the gardener has just finished for good.
 *
 * The sixth rebuild, and the only one whose whole point is that a card goes
 * away. A one-time job is offered again on every morning its rule fires, which
 * for staking is one every seven days from the day the plant is tall enough
 * until the season ends, so a record that reached the garden and not the plan
 * would leave the gardener holding the card they have just dealt with on every
 * one of those mornings. `oneTimeJobIsDone` in the engine is what reads the
 * record, and this is what puts it in front of the engine.
 *
 * The whole garden, for the reason `resownSeason` is the whole garden: the hour
 * a week is the gardener's rather than the bed's, so a job dropping out of the
 * week has to be able to let work in another bed through.
 *
 * The stored forecast rather than a fresh one, and for the same reason again: a
 * stake is driven in standing over the bed, which is where the signal is worst.
 * `forecastStillReaches` in `season/sown.ts` is the guard, and it is the
 * caller's to make.
 *
 * Nothing is said about it, for the reason `restagedSeason` says nothing: the
 * plan-moved sentence is written for something the gardener added, and there is
 * no card that writes one for a job that is finished.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function resettledSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around a plant the gardener has just watered.
 *
 * The seventh rebuild, and the one that touches the largest family in the
 * product. Both watering rules hold their card back while the plant was watered
 * fewer days ago than its own stage's `task_cadence_days`, and both read
 * `planting.last_watered_on`, so a day that reached the garden and not the plan
 * would leave the gardener holding tomorrow's card for a plant they watered this
 * morning. That is exactly what the app did until 21 August 2026, when nothing
 * wrote the field at all.
 *
 * The whole garden, for the reason `resownSeason` is the whole garden: the hour
 * a week is the gardener's rather than the bed's, so a watering job dropping out
 * of the week has to be able to let work in another bed through.
 *
 * The stored forecast rather than a fresh one, and for the same reason again: a
 * watering is answered standing over the bed with a can in the other hand, which
 * is where the signal is worst. `forecastStillReaches` in `season/sown.ts` is
 * the guard, and it is the caller's to make.
 *
 * Nothing is said about it, for the reason `restagedSeason` says nothing: the
 * plan-moved sentence is written for something the gardener added, and there is
 * no card that writes one for a plant that has had a drink.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function rewateredSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around a bed the gardener has just shaded.
 *
 * The eighth rebuild, and the shape of it is the seventh's. `ruleHeatProtect`
 * holds its card back while the shade over the crop in that container is still
 * standing, and it reads `planting.shade_up_until`, so a cloth that reached the
 * garden and not the plan would leave the gardener holding tomorrow's card for a
 * bed they shaded this morning. That is exactly what the app did until 21 August
 * 2026, when nothing wrote the field at all: one radish batch was handed
 * eighteen of them over a month.
 *
 * The whole garden, the stored forecast and nothing said about it, for the three
 * reasons `rewateredSeason` above gives.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function reshadedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around a crop the gardener has just answered about.
 *
 * The ninth rebuild, and the shape of it is the eighth's. `askIfFinished` reads
 * the empty-handed run and the day the gardener said there was more to come, and
 * `settledSpace` reads the status, so an answer that reached the garden and not
 * the plan would leave the gardener holding tomorrow morning's question about a
 * crop they said was finished last night, and every watering and picking card
 * behind it. That is the whole of what this fixes: two radish sowings from April
 * 2027 were still being planned for in April 2028.
 *
 * The whole garden, the stored forecast and nothing said about it, for the three
 * reasons `rewateredSeason` above gives.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function repickedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around a garden the gardener has just taken something out of.
 *
 * The tenth rebuild, and the first that makes a garden smaller. The whole
 * garden, for the reason adding a space is the whole garden: a gardener has one
 * hour a week rather than one hour per bed, so the work a deleted bed stops
 * asking for is work another bed can now be offered. Rebuilding the remaining
 * spaces alone would leave the week spent on jobs nothing is going to do.
 *
 * The stored forecast rather than a fresh one, for the reason `resownSeason`
 * takes one: the act is answered wherever the gardener is standing.
 *
 * Nothing is said about it, and that is the drawing rather than an omission.
 * `component-confirm-destructive.html`: "The screen closes onto the surface the
 * thing used to be on, and the thing is not there. That is the receipt." A band
 * counting what moved would be the product narrating a loss the gardener chose
 * and had just been shown the figures for.
 *
 * @param input - The stored season, every space that is left, the crops, its own
 *        weather and today.
 * @returns The season to store.
 */
export function removedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around a bed the gardener has just rested, or started again,
 * or one thing in a bed.
 *
 * One rebuild for both, because they are one act on two grains and the engine
 * answers each the same way: a resting bed is refused outright by
 * `generateCandidates` and a plant standing in a resting container is left out
 * by `resolvePlantings`, so in both cases the work stops being proposed rather
 * than being filtered somewhere downstream. Splitting them would be two exports
 * differing in nothing but their prose.
 *
 * The tenth rebuild, and the one that changes what the product is willing to
 * ask for at all. `generateCandidates` refuses a resting space outright, so the
 * bed proposes nothing; and because the weekly cap counts what was released
 * rather than what was considered, the work it stops asking for is work the
 * other beds can now be offered. The captain settled both halves as one
 * sentence on 24 August 2026: "a resting space generates nothing and spends
 * none of the weekly time budget."
 *
 * The whole garden, for the reason adding a space is the whole garden: a
 * gardener has one hour a week rather than one hour per bed. Starting a bed
 * again is the same rebuild in the other direction, and it is the same call:
 * what makes a bed rest is a field on the space, and this is the plan being
 * drawn on the garden as it now stands.
 *
 * The stored forecast rather than a fresh one, for the reason `resownSeason`
 * takes one: the act is answered wherever the gardener is standing.
 *
 * Nothing is said about what moved. `garden-paused-space.html` gives the
 * resting bed its own band and the day nothing at all, and the plan-moved
 * sentence has a noun for a space that was added and none for one that stopped
 * asking. Writing one here would be this file answering a question that is the
 * design system's; see `quietlyRebuilt`.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function restedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around a greenhouse that has just been fitted with something.
 *
 * A thermometer and a set of vents are hardware, and hardware arrives after the
 * house does. Both are read by the engine and both make it speak more precisely
 * rather than differently: `greenhouseCeiling` takes the cautious end of the
 * published rise where there is a thermometer to correct it with and the other
 * end where there is nothing to read, and the ventilation rule states what to
 * open. So a house that gains a thermometer is a house the venting card can
 * name a real figure on, and the plan it was built for no longer exists.
 *
 * The stored forecast rather than a fresh one, and nothing said about it, for
 * the reasons `restedSeason` above takes both.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function refittedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}

/**
 * The plan rebuilt around what there is in a bed to plant in.
 *
 * One rebuild for all four of the answers a container carries, because they are
 * one fact from the engine's side: how much growing there is here. A depth
 * decides which crops the bed can hold at all, a length and a width decide how
 * many plants a sowing card hands out through `plantCountFor`, a count decides
 * how many of the thing there are, and whether it is already filled decides
 * whether the gardener is asked to buy compost for it. Splitting them would be
 * four exports differing in nothing but their prose.
 *
 * A container added is the same rebuild, for the same reason: it is more of the
 * same fact.
 *
 * The stored forecast rather than a fresh one, and nothing said about it, for
 * the reasons `restedSeason` above takes both.
 *
 * @param input - The stored season, every space, the crops, its own weather and today.
 * @returns The season to store.
 */
export function recontainedSeason(input: ReplanInput): WireSeededSeason {
  return quietlyRebuilt(input);
}
