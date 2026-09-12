import { isContainerResting, parseIsoDate } from '@trellis/domain';
import type {
  ClimateCell,
  ForecastReading,
  GardenSpace,
  Planting,
  Task,
  UnitPreferences,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

/**
 * Whether the forecast a pass was built from reaches the day being planned.
 *
 * Two different facts that look like one once a single day's rows are in hand,
 * which is the whole reason this is carried rather than worked out. A day with
 * no row of its own is silence where the forecast covers that day and distance
 * where it stops before it, and the slice a rule reads has already thrown away
 * which of the two it is: an empty day list is silence on the scheduled pass
 * and distance on the far side of a replayed season, so no count of rows can
 * answer it.
 *
 * `reaches_today` means the forecast covers this day whether or not it holds a
 * row for it, so an absent row is the source having answered short. A live
 * forecast is issued for the day the pass is standing on, so it always reaches
 * today; a recording reaches every day up to its last row.
 *
 * `stops_short_of_today` means the forecast ends before this day, so nothing was
 * ever said about it. That is the ordinary distance of a plan: a plan reaches
 * the autumn frost and a forecast reaches about a week, so on a replayed season
 * most days of the plan stand here.
 */
export type ForecastReach = 'reaches_today' | 'stops_short_of_today';

/**
 * Everything the generator is allowed to see.
 *
 * Assembled by a pure read before generation starts. The generator itself has
 * no I/O, no clock of its own and no model, which is what makes the same
 * context always produce the same candidates and therefore what makes a whole
 * season replayable and the volume cap testable.
 */
export interface GenerationContext {
  /**
   * The instant the pass runs at. Injected, never read from the clock.
   *
   * This one indirection is the difference between a testable engine and an
   * untestable one, and it is why an ESLint rule bans `Date.now()` and an
   * argument-less `new Date()` inside this package.
   */
  readonly at: Date;
  /**
   * The calendar day that instant falls on, in the garden's own timezone.
   *
   * `YYYY-MM-DD`, and the one answer to "which day is the pass standing on".
   * Injected for the reason the clock is, and separately from it because the two
   * are not the same fact: a forecast row and a frost band are keyed on the
   * garden's own calendar date, and the UTC date of the instant is a different
   * date for half the world at five in the morning. A Seoul pass at 05:00 local
   * runs at 20:00 UTC the day before, so a frost that night counted as a night
   * away and the card named it by the weekday after the one it fell on.
   *
   * `Intl` is what turns an instant into a garden's own day and Hermes does not
   * ship it everywhere, which is why this arrives already answered rather than
   * being worked out here. Every caller that walks a season a day at a time
   * already has the date in hand.
   */
  readonly today: string;
  /**
   * The gardener's two unit settings, injected for the same reason the clock is.
   *
   * The generator emits no task language, but a held reason and a precondition
   * are prose a person reads, so amendment A6 reaches them: whether a figure is
   * written in millimetres or in inches is the account's choice and never the
   * engine's. Nothing the generator *decides* reads this; it only decides how a
   * number already decided on is written down.
   */
  readonly units: UnitPreferences;
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  /**
   * The weather, with its days reachable only by the calendar.
   *
   * A reading rather than the recording it came out of, which is what stops a
   * rule reading a row's place in the list as a fact about the calendar: the
   * first row is not today, and the row after this one is not tomorrow. See
   * `ForecastDays` in `@trellis/domain`, which says what that closed and why it
   * had to be closed in the type rather than at each call site.
   */
  readonly forecast: ForecastReading;
  /**
   * Whether that forecast reaches `today` at all. See `ForecastReach`.
   *
   * Stated by the caller that still held the whole forecast, which is
   * `forecastFrom` in `replay.ts` for a replay and the pass assembly for the
   * scheduled pass, and never worked out from `forecast.days` here. It is a
   * field rather than a predicate for the reason `today` is one: by the time a
   * rule reads the forecast, the fact has already been sliced out of it.
   */
  readonly forecastReach: ForecastReach;
  /**
   * How much time the gardener said they have, as minutes a week, or null where
   * nobody has been asked.
   *
   * Injected for the same reason the clock and the unit settings are: it is an
   * account's answer and never the engine's. It arrives as a figure rather than
   * as the gardener's own words because the one gate that reads it counts a
   * trailing `WEEKLY_RELEASE_WINDOW_DAYS` window per profile, so a week is the
   * grain the planner really reasons at, and ten minutes a week, an hour a
   * fortnight and two hours a month are three ways of saying one thing to it.
   * `minutesAWeekOf` is the one crossing from an amount, a unit and a period.
   *
   * The three columns behind it are `NOT NULL`, so every real gardener has a
   * figure; null is for the two callers that run the engine with no profile
   * behind them at all, the season simulator and the seeded season, and it
   * leaves the per-day and per-space caps to do the work on their own.
   */
  readonly minutesAWeek: number | null;
  /** Tasks already open for this space, for duplicate suppression and the volume cap. */
  readonly openTasks: readonly Task[];
  /**
   * Tasks in this space whose window has closed with nothing said about them.
   *
   * Separate from `openTasks` because the two are read for opposite reasons.
   * `openTasks` is what the space is already carrying, and it is what stops a
   * second copy of a job being offered. This is what the space has stopped
   * carrying without ever learning the outcome, and it is the whole input to the
   * `observe.confirm` family: a job here is a gap in the record, and asking about
   * it is the only way the product hears a fact instead of assuming one.
   *
   * Still `released` and past `window_end`, which is what "nothing said" means: a
   * completion, a cancellation or an expiry all move the status, so a task that
   * has had any of the three is not here.
   */
  readonly unanswered: readonly Task[];
  /** How many tasks this space has already had released today. */
  readonly releasedToday: number;
  /**
   * How many tasks this gardener has already had released in the trailing week.
   *
   * Counted across every space they own, and not just this one, because the
   * budget it is checked against is their time and a bed does not have any.
   * `WEEKLY_RELEASE_WINDOW_DAYS` says how long the window is.
   */
  readonly releasedThisWeek: number;
}

/**
 * The day the pass is standing on, at the midnight every window bound sits on.
 *
 * **This is the one reading of "now" the generator makes.** Every date this
 * engine reasons about is a calendar day placed at its own UTC midnight: a
 * forecast row, a frost band, a sowing window, a planting date and both ends of
 * every task window. That placement is a label rather than an instant, and it
 * is what makes a season replayable; `lastUsableDate` reads it back the same
 * way. So the pass's own position has to be stated in the same frame, and the
 * garden's own calendar day is the only thing that can state it.
 *
 * `context.at` is the other thing, and it is a real instant. The two agree in
 * every replay, because a walk steps at UTC midnight and hands over the day it
 * built that instant from, and they disagree in `apps/engine`, which runs at a
 * real time of day. Every defect this closes is a comparison that mixed them.
 * A Chicago pass at five in the morning is 10:00 UTC, so `windowFor` gave a
 * one-day job a window ending at 10:00 UTC tomorrow and `lastUsableDate` named
 * tomorrow for a job the replay names today; and a `trellis/forecast.changed`
 * pass in a Minneapolis evening is already past the UTC end of the garden's own
 * day, so the frost window for that same night closed before it opened and the
 * card was held.
 *
 * Two things in the engine still read `context.at` and both are right to.
 * `candidateId` keys a candidate's identity on the UTC date of the instant,
 * which is an identity rather than a reading of the calendar; re-keying it
 * would mint a fresh candidate for every job in every live garden, so it is
 * deliberately left alone. And the greenhouse thermometer's own age is measured
 * in hours between two real timestamps, which is not a calendar question at all.
 *
 * @param context - The generation context, which carries the pass's own day.
 * @returns That day, at its own UTC midnight.
 */
export function passDay(context: GenerationContext): Date {
  return parseIsoDate(context.today);
}

/** A planting paired with the crop record it points at, once existence is proved. */
export interface ResolvedPlanting {
  readonly planting: Planting;
  readonly crop: CropRecord;
}

/**
 * Pairs each planting with its crop record, and leaves out the ones no rule may
 * speak for.
 *
 * Two reasons a planting is dropped here rather than being carried into
 * generation and rejected later.
 *
 * A planting whose crop is missing, because a generator that cannot see the crop
 * cannot produce a candidate about it in the first place. The validator's
 * entity-existence check still runs, and covers the case where a candidate names
 * a planting or container that is not in the space at all.
 *
 * And a planting standing in a container the gardener has rested. This is the
 * one seam resting a container needs and it is the same argument
 * `generateCandidates` makes for a resting bed one line further up: the plants
 * in it propose nothing rather than proposing work that is filtered somewhere
 * downstream, which is what keeps them out of the weekly count without the count
 * having to know anything about resting. Every rule reads what this returns,
 * including the two that reason over a container rather than over one planting
 * and the acquisition that raises a fill job, so there is nothing for any of
 * them to be told.
 *
 * Nothing is held for either, for the reason a resting bed holds nothing: a held
 * reason is the day accounting for a job it considered and declined, and neither
 * of these was ever considered.
 *
 * @param context - The assembled context.
 * @returns Only the plantings whose crop record is present and whose container
 *          the gardener is still tending.
 */
export function resolvePlantings(context: GenerationContext): readonly ResolvedPlanting[] {
  const resting = new Set(
    context.space.containers.filter(isContainerResting).map((container) => container.id),
  );
  const resolved: ResolvedPlanting[] = [];
  for (const planting of context.space.plantings) {
    if (resting.has(planting.container_id)) continue;
    const crop = context.crops.get(planting.crop_slug);
    if (crop !== undefined) resolved.push({ planting, crop });
  }
  return resolved;
}
