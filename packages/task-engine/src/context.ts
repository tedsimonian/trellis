import { isContainerResting } from '@trellis/domain';
import type {
  ClimateCell,
  Forecast,
  GardenSpace,
  Planting,
  Task,
  UnitPreferences,
  WeeklyTimeBudget,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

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
  readonly forecast: Forecast;
  /**
   * How much time the gardener said they have in a week, or null where nobody
   * has been asked.
   *
   * Injected for the same reason the clock and the unit settings are: it is an
   * account's answer and never the engine's. `profiles.weekly_time_budget` is
   * `NOT NULL`, so every real gardener has one; null is for the two callers
   * that run the engine with no profile behind them at all, the season
   * simulator and the seeded season, and it leaves the per-day and per-space
   * caps to do the work on their own.
   */
  readonly timeBudget: WeeklyTimeBudget | null;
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
