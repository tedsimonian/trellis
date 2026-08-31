import {
  formatIsoDate,
  parseIsoDate,
  HOURS_PER_DAY,
  WEEKLY_RELEASE_WINDOW_DAYS,
  WINDOW_BOUNDS_BY_FAMILY,
  type ClimateCell,
  type Planting,
  type PlantingStatus,
} from '@trellis/domain';
import { endOfTheGrowingSeason } from '@trellis/task-engine';

import { addDays } from '../day/calendar';
import type { WireSeededDay, WireSeededSeason } from '../generated/seeded-season';

/**
 * The plan, cut back to the season the gardener is standing in.
 *
 * **The stored season only ever grew.** `rebuiltSeason` keeps every day behind
 * today and plans forward from it, so each rebuild adds days and never takes
 * one away: measured at 183 days and 262,634 bytes after two months, and at
 * 1,071 days and 1,315,341 bytes after five yearly returns, which is
 * twenty-one per cent of a storage limit the app cannot raise. The forecast
 * grows the same way, because `splicedForecast` keeps every row behind today
 * for the weather line to read.
 *
 * **The captain settled what goes on 24 August 2026: keep the diary, trim plan
 * days.** The diary is what the gardener made and cannot be regenerated; a plan
 * day can be rebuilt from the record at any time and is what drives the growth.
 * So a day outside the current season keeps only what the diary is written from
 * and loses the rest, and the forecast is cut at the same boundary, because a
 * weather row for a day no screen can reach is exactly as dead as the plan day
 * it belongs to.
 *
 * **The boundary is the garden's, never the calendar's.** A season ends when its
 * last standing planting ends, so the garden's plantings are laid out as spans
 * and the current season is the last unbroken run of them: the gaps between two
 * runs are the winters nothing stood through. Nothing here reads 1 January or
 * any other date. That is also what keeps a perennial's season open, and it
 * falls out rather than being a case anything tests for: a plant that carries
 * over leaves its run open, so the run it belongs to swallows every year after
 * it and nothing behind it is cut.
 *
 * Pure, and it runs inside `rebuiltSeason` rather than beside it, because that
 * is the one place a plan's days are carried forward and a second seam would be
 * a second answer to how long a season is kept.
 */

/**
 * Whether a planting of this status carries on into the season after its own.
 *
 * Exhaustive over `PlantingStatus`, so a status added to
 * `data/enums/planting_status.yaml` has to be answered here rather than quietly
 * keeping a season open for ever.
 *
 * `overwintering` and `dormant` are the perennial's two and both are the
 * catalogue saying the plant is alive through the winter. `active` is a plant
 * still growing, and it carries on for the same reason: nothing here reads a
 * date, so nothing here can end a plant a date has not ended.
 *
 * The three terminal ones are over: `harvested` is "finished and taken",
 * `failed` is "died or never produced", `removed` is "pulled out deliberately".
 * `planned` is over with them, and that is the one row worth reading twice. A
 * chosen plant belongs to the season it was chosen into and to no other: a
 * gardener cannot sow a 2027 choice in 2028, and the sowing windows behind it
 * are the same year's. So it holds its own season open and never the next one.
 */
const CARRIES_ON_BY_STATUS: Readonly<Record<PlantingStatus, boolean>> = {
  planned: false,
  active: true,
  overwintering: true,
  dormant: true,
  harvested: false,
  failed: false,
  removed: false,
};

/**
 * The longest window any family is ever given, in whole days.
 *
 * Derived from the bounds table rather than written down, because a family whose
 * window grows must not silently start having its own days cut from under it.
 */
const LONGEST_WINDOW_DAYS = Math.ceil(
  Math.max(...Object.values(WINDOW_BOUNDS_BY_FAMILY).map((bounds) => bounds.maxHours)) /
    HOURS_PER_DAY,
);

/**
 * How far behind today the plan is kept whole whatever the season says.
 *
 * A rebuild hands the days behind today back to the engine as what the garden is
 * already carrying: `openIn` reads a card whose window still covers today, and
 * `releasedInTheWeekBefore` reads what the gardener's week has already been
 * spent on. Both of those readings reach backwards, so a boundary landing inside
 * them would take work the gardener really was given out of the count and let
 * the next rebuild promise more than the week holds.
 *
 * The longest window plus the week the volume cap counts, which is every day
 * either reading can reach.
 */
const PLAN_CARRY_DAYS = LONGEST_WINDOW_DAYS + WEEKLY_RELEASE_WINDOW_DAYS;

/** What the trim is being made against. */
export interface TrimInput {
  /** The season as it stands, days already composed. */
  readonly wire: WireSeededSeason;
  /** Today, in the garden's own timezone, as `YYYY-MM-DD`. */
  readonly today: string;
  /**
   * The jobs an answer has already closed.
   *
   * `ReplanInput.answered` exactly, which is `settledTasks` off the answer log.
   * It is a superset of what the diary is written from and that is what makes it
   * the right set to keep: a diary entry is built from a completion, every
   * completion settles its job, so a candidate this set names is a candidate the
   * book may still have to resolve. Keeping a declined job's candidate as well
   * costs a handful of rows and means the product can still say what a gardener
   * answered.
   */
  readonly answered: ReadonlySet<string>;
}

/** How long one planting was part of the garden, left open while it stands. */
interface Span {
  /** The first day it was in the garden. */
  readonly since: string;
  /** The day it ended, or null while it is still standing. */
  readonly until: string | null;
}

/**
 * The first day this planting was part of the garden.
 *
 * The day it went in, and the day it entered the stage it stands on where
 * nothing went in: `started_on` is absent exactly while a planting is still
 * `planned`, and `stage_entered_on` is then the day the gardener chose it,
 * which is the day that choice joined the garden.
 */
function inTheGardenSince(planting: Planting): string {
  return planting.started_on ?? planting.stage_entered_on;
}

/**
 * How long one planting was part of the garden.
 *
 * **A plant that is over is taken to have been part of the garden until the end
 * of its own growing season, and that is deliberately the latest day it could
 * have been.** Nothing on a planting records the day it stopped: the frost
 * ending writes only the status, and a harvest ending writes the day into the
 * answer log rather than onto the plant. `endOfTheGrowingSeason` is the engine's
 * own last day of a season and the day `end.ts` reads to end a tender plant, so
 * it is the one date already in the product for this. Reading it late is what
 * makes a whole season one span: a radish pulled in May and a succession batch
 * sown in July belong to one season, and a span that stopped in May would let
 * the batch open a season of its own and cut the spring out from under the
 * gardener's own book.
 *
 * @param planting - The planting.
 * @param climate - The cell the season was planned against.
 * @returns Its span, left open where the plant carries on.
 */
function spanOf(planting: Planting, climate: ClimateCell): Span {
  const since = inTheGardenSince(planting);
  if (CARRIES_ON_BY_STATUS[planting.status]) return { since, until: null };
  const year = parseIsoDate(since).getUTCFullYear();
  const ends = formatIsoDate(endOfTheGrowingSeason(climate, year));
  return { since, until: ends > since ? ends : since };
}

/** Whether a span begins while a run is still going. */
function joins(run: Span, span: Span): boolean {
  return run.until === null || span.since <= run.until;
}

/** The later of two endings, where an open one is later than any day. */
function laterOf(was: string | null, is: string | null): string | null {
  if (was === null || is === null) return null;
  return was > is ? was : is;
}

/**
 * The garden's plantings as unbroken runs, oldest first.
 *
 * A run is a stretch during which the garden held at least one plant, and the
 * gaps between two runs are the winters nothing stood through. That is the
 * captain's rule read literally: a season ends when its last standing planting
 * ends, so a season is exactly one of these runs.
 *
 * @param spans - One span per planting, in any order.
 * @returns The runs, in date order.
 */
function runsOf(spans: readonly Span[]): readonly Span[] {
  const runs: Span[] = [];
  for (const span of [...spans].sort((left, right) => left.since.localeCompare(right.since))) {
    const open = runs.at(-1);
    if (open !== undefined && joins(open, span)) {
      runs[runs.length - 1] = { since: open.since, until: laterOf(open.until, span.until) };
      continue;
    }
    runs.push(span);
  }
  return runs;
}

/**
 * The day the current season opened, or today where the garden holds nothing.
 *
 * The first day of the last run, which is the last stretch the garden held a
 * plant through. A planting that is still standing leaves its run open, so it
 * swallows every run after it: that is the whole of "a perennial keeps its
 * season open", and it falls out of the runs rather than being a case anything
 * here tests for.
 *
 * @param wire - The season as it stands.
 * @param today - Today, as `YYYY-MM-DD`.
 * @returns The day, as `YYYY-MM-DD`.
 */
export function seasonOpenedOn(wire: WireSeededSeason, today: string): string {
  const spans = wire.spaces.flatMap((space) =>
    space.plantings.map((planting) => spanOf(planting, wire.climate)),
  );
  return runsOf(spans).at(-1)?.since ?? today;
}

/**
 * The first day the plan is kept whole from.
 *
 * The season's own opening, held back to the stretch behind today that a rebuild
 * still reads. See `PLAN_CARRY_DAYS`.
 *
 * @param wire - The season as it stands.
 * @param today - Today, as `YYYY-MM-DD`.
 * @returns The day, as `YYYY-MM-DD`.
 */
function cutFor(wire: WireSeededSeason, today: string): string {
  const floor = addDays(today, -PLAN_CARRY_DAYS) ?? today;
  const opened = seasonOpenedOn(wire, today);
  return opened < floor ? opened : floor;
}

/**
 * One day of a season that has ended, holding only what the diary reads.
 *
 * Null where nothing of it is worth keeping, which is the ordinary day: most of
 * a plan is work nobody was ever asked about twice. The held notes go whatever
 * is left, because a held reason explains a day to the screen that draws it and
 * no screen draws a day this far behind.
 *
 * The withdrawn cards go with them, and for the same reason twice over: a card
 * the gardener answered is never withdrawn, so nothing here can be part of the
 * record, and what a withdrawn card is kept for is the count of the gardener's
 * week, which stops reaching a day this far behind long before the cut does.
 */
function recordOf(day: WireSeededDay, answered: ReadonlySet<string>): WireSeededDay | null {
  const released = day.released.filter((candidate) => answered.has(candidate.id));
  if (released.length === 0) return null;
  if (
    released.length === day.released.length &&
    day.held.length === 0 &&
    day.withdrawn.length === 0
  )
    return day;
  return { date: day.date, released, held: [], withdrawn: [] };
}

/** The plan's days, with everything behind the cut reduced to what the diary reads. */
function trimmedDays(
  days: readonly WireSeededDay[],
  cut: string,
  answered: ReadonlySet<string>,
): readonly WireSeededDay[] {
  const kept: WireSeededDay[] = [];
  for (const day of days) {
    if (day.date >= cut) {
      kept.push(day);
      continue;
    }
    const record = recordOf(day, answered);
    if (record !== null) kept.push(record);
  }
  return kept;
}

/** Whether two runs of days are the very same days. */
function sameDays(was: readonly WireSeededDay[], is: readonly WireSeededDay[]): boolean {
  return was.length === is.length && was.every((day, at) => day === is[at]);
}

/**
 * The season with every plan day outside the current one cut back to the record.
 *
 * The same object back where there was nothing to cut, which is what stops the
 * store writing a season that did not change, and what makes running this over
 * already-trimmed storage do nothing at all.
 *
 * @param input - The season, today, and the jobs an answer has closed.
 * @returns The season to store.
 */
export function trimmedSeason(input: TrimInput): WireSeededSeason {
  const { wire, today } = input;
  const cut = cutFor(wire, today);
  const days = trimmedDays(wire.days, cut, input.answered);
  const rows = wire.forecast.days.filter((day) => day.date >= cut);
  if (sameDays(wire.days, days) && rows.length === wire.forecast.days.length) return wire;
  return { ...wire, forecast: { ...wire.forecast, days: rows }, days };
}
