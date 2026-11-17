import type { CuratedRange } from '@trellis/crop-schema/pure';
import {
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  frostRegimeOf,
  lastDayHasPassed,
  parseIsoDate,
  type Planting,
  type TaskFamily,
  HOURS_PER_DAY,
  DAYS_PER_WEEK,
} from '@trellis/domain';

import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';
import {
  indoorSowWindow,
  lastOutdoorSowingWindow,
  seasonYearIn,
  type IndoorSowWindow,
  type SowWindow,
  seasonQueryIn,
  sowingQueryIn,
} from './dates.js';
import { dateOfFirstAutumnFrost } from './frost-anchor.js';
import { sowingOutlookFor } from './sowing-outlook.js';

type SowingFamily = Extract<TaskFamily, 'sow.direct' | 'sow.indoor'>;

interface InsistedSowing {
  readonly opens: Date;
  readonly closes: Date;
}

function runDays(family: SowingFamily): number {
  return WINDOW_BOUNDS_BY_FAMILY[family].maxHours / HOURS_PER_DAY;
}

function earlierOf(day: Date, limit: Date | null): Date {
  return limit !== null && limit.getTime() < day.getTime() ? limit : day;
}

function insistedSowing(
  planting: Planting,
  family: SowingFamily,
  shutOn: Date,
  at: Date,
  lastDay: Date | null,
): InsistedSowing | null {
  const opens = parseIsoDate(planting.stage_entered_on);
  if (opens.getTime() <= shutOn.getTime() || opens.getTime() > at.getTime()) return null;
  const closes = earlierOf(addDays(opens, runDays(family)), lastDay);
  return lastDayHasPassed(closes, at) ? null : { opens, closes };
}

function everyRouteIsShut(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  const outlook = sowingOutlookFor(
    resolved.crop,
    context.climate,
    passDay(context),
    context.space,
    context.space.containers,
  );
  return outlook.kind === 'shut';
}

export function insistedSowWindow(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  weeks: CuratedRange,
): SowWindow | null {
  if (!everyRouteIsShut(context, resolved)) return null;
  const last = lastOutdoorSowingWindow(
    sowingQueryIn(context, resolved.crop, weeks),
    seasonYearIn(context, resolved.crop),
  );
  const frost = dateOfFirstAutumnFrost(
    context.climate,
    frostRegimeOf(context.space),
    seasonYearIn(context, resolved.crop),
    resolved.crop.suitability.frost_tolerance,
  );
  const run = insistedSowing(resolved.planting, 'sow.direct', last.closes, passDay(context), frost);
  return run === null
    ? null
    : { ...run, lateAnchored: false, dating: 'chosen_after_the_window_shut' };
}

export function insistedIndoorSowWindow(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): IndoorSowWindow | null {
  if (!everyRouteIsShut(context, resolved)) return null;
  const stated = indoorSowWindow(
    seasonQueryIn(context, resolved.crop),
    seasonYearIn(context, resolved.crop),
  );
  if (stated === null) return null;
  const run = insistedSowing(
    resolved.planting,
    'sow.indoor',
    stated.closes,
    passDay(context),
    null,
  );
  if (run === null) return null;
  return {
    ...run,
    plantOut: addDays(run.opens, Math.round(stated.leadWeeks * DAYS_PER_WEEK)),
    leadWeeks: stated.leadWeeks,
  };
}
