import type { CuratedRange } from '@trellis/crop-schema/pure';
import {
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  calendarOf,
  lastDayHasPassed,
  parseIsoDate,
  type Planting,
  type TaskFamily,
} from '@trellis/domain';

import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';
import {
  indoorSowWindow,
  lastOutdoorSowingWindow,
  seasonYearIn,
  type IndoorSowWindow,
  type SowWindow,
} from './dates.js';
import { dateOfFirstAutumnFrost } from './frost-anchor.js';
import { sowingOutlookFor } from './sowing-outlook.js';

const HOURS_PER_DAY = 24;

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

const DAYS_PER_WEEK = 7;

function everyRouteIsShut(context: GenerationContext, item: ResolvedPlanting): boolean {
  const outlook = sowingOutlookFor(
    item.crop,
    context.climate,
    passDay(context),
    context.space,
    context.space.containers,
  );
  return outlook.kind === 'shut';
}

export function insistedSowWindow(
  context: GenerationContext,
  item: ResolvedPlanting,
  weeks: CuratedRange,
): SowWindow | null {
  if (!everyRouteIsShut(context, item)) return null;
  const last = lastOutdoorSowingWindow(
    item.crop,
    context.climate,
    seasonYearIn(context, item.crop),
    weeks,
    context.space,
  );
  const frost = dateOfFirstAutumnFrost(
    context.climate,
    calendarOf(context.space),
    seasonYearIn(context, item.crop),
    item.crop.suitability.frost_tolerance,
  );
  const run = insistedSowing(item.planting, 'sow.direct', last.closes, passDay(context), frost);
  return run === null
    ? null
    : { ...run, lateAnchored: false, dating: 'chosen_after_the_window_shut' };
}

export function insistedIndoorSowWindow(
  context: GenerationContext,
  item: ResolvedPlanting,
): IndoorSowWindow | null {
  if (!everyRouteIsShut(context, item)) return null;
  const stated = indoorSowWindow(
    item.crop,
    context.climate,
    seasonYearIn(context, item.crop),
    context.space,
  );
  if (stated === null) return null;
  const run = insistedSowing(item.planting, 'sow.indoor', stated.closes, passDay(context), null);
  if (run === null) return null;
  return {
    ...run,
    plantOut: addDays(run.opens, Math.round(stated.leadWeeks * DAYS_PER_WEEK)),
    leadWeeks: stated.leadWeeks,
  };
}
