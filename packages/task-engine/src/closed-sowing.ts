import type { CuratedRange } from '@trellis/crop-schema/pure';
import {
  formatIsoDate,
  fromDayOfYear,
  isFinalPosition,
  lastDayHasPassed,
  parseIsoDate,
  type HeldReason,
  type Planting,
} from '@trellis/domain';

import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';
import {
  indoorSowWindow,
  lastOutdoorSowingWindow,
  nextSowWindow,
  seasonYearIn,
  type IndoorSowWindow,
  type SowWindow,
} from './dates.js';
import { insistedIndoorSowWindow, insistedSowWindow } from './insisted.js';
import { reachesTheGround } from './planting-out.js';
import { sowingWaysFor } from './sowing-outlook.js';
import {
  insistedRouteFor,
  SEED_ROUTES,
  seedRouteOf,
  startingRoutesFor,
  type SeedRoute,
} from './starting.js';

const ONE_ROUTE = 1;

const FIRST_DAY_OF_THE_YEAR = 1;

export function standsInAFinalPosition(context: GenerationContext, planting: Planting): boolean {
  const container = context.space.containers.find((row) => row.id === planting.container_id);
  return container !== undefined && isFinalPosition(container.kind);
}

const ROUTE_STANDS_HERE: Readonly<
  Record<SeedRoute, (context: GenerationContext, item: ResolvedPlanting) => boolean>
> = {
  where_it_grows: (context, item) =>
    item.crop.sowing.propagation_methods.includes('direct_sow') &&
    standsInAFinalPosition(context, item.planting),
  under_cover: (context, item) =>
    item.crop.sowing.propagation_methods.includes('sow_indoor_transplant') &&
    reachesTheGround(item.crop, context.space),
};

function waitsOnASowing(planting: Planting): boolean {
  return planting.status === 'planned' && planting.source === 'seed';
}

function onlyRouteStandingHere(standing: readonly SeedRoute[]): SeedRoute | null {
  return standing.length === ONE_ROUTE ? (standing[0] ?? null) : null;
}

function seasonStartFor(context: GenerationContext, planting: Planting): Date {
  const newYear = fromDayOfYear(passDay(context).getUTCFullYear(), FIRST_DAY_OF_THE_YEAR);
  const planned = parseIsoDate(planting.stage_entered_on);
  return planned.getTime() > newYear.getTime() ? planned : newYear;
}

function advisedSeedRoute(context: GenerationContext, item: ResolvedPlanting): SeedRoute | null {
  const routes = startingRoutesFor({
    crop: item.crop,
    climate: context.climate,
    at: seasonStartFor(context, item.planting),
    place: context.space,
    containers: context.space.containers,
    soilTemperatureC: null,
  });
  const advised = routes.recommended ?? insistedRouteFor(routes);
  return SEED_ROUTES.find((route) => route === advised) ?? null;
}

function wantedSeedRoute(
  context: GenerationContext,
  item: ResolvedPlanting,
  standing: readonly SeedRoute[],
): SeedRoute | null {
  return (
    seedRouteOf(item.planting) ?? onlyRouteStandingHere(standing) ?? advisedSeedRoute(context, item)
  );
}

export function sowingRouteFor(
  context: GenerationContext,
  item: ResolvedPlanting,
): SeedRoute | null {
  if (!waitsOnASowing(item.planting)) return null;
  const standing = SEED_ROUTES.filter((route) => ROUTE_STANDS_HERE[route](context, item));
  const wanted = wantedSeedRoute(context, item, standing);
  return standing.find((route) => route === wanted) ?? null;
}

export function directSowWindowFor(
  context: GenerationContext,
  item: ResolvedPlanting,
  weeks: CuratedRange,
): SowWindow | null {
  return (
    nextSowWindow(item.crop, context.climate, passDay(context), weeks, context.space) ??
    insistedSowWindow(context, item, weeks)
  );
}

export function indoorSowWindowFor(
  context: GenerationContext,
  item: ResolvedPlanting,
): IndoorSowWindow | null {
  const stated = indoorSowWindow(
    item.crop,
    context.climate,
    seasonYearIn(context, item.crop),
    context.space,
  );
  if (stated === null) return null;
  return insistedIndoorSowWindow(context, item) ?? stated;
}

function directSowingShutOn(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const weeks = item.crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined || directSowWindowFor(context, item, weeks) !== null) return null;
  const year = passDay(context).getUTCFullYear();
  return lastOutdoorSowingWindow(item.crop, context.climate, year, weeks, context.space).closes;
}

function indoorSowingShutOn(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const thisYear = indoorSowWindow(
    item.crop,
    context.climate,
    passDay(context).getUTCFullYear(),
    context.space,
  );
  const window = insistedIndoorSowWindow(context, item) ?? thisYear;
  if (window === null) return null;
  return lastDayHasPassed(window.closes, passDay(context)) ? window.closes : null;
}

function directSowingClosedOn(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const weeks = item.crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) return null;
  const year = passDay(context).getUTCFullYear();
  return lastOutdoorSowingWindow(item.crop, context.climate, year, weeks, context.space).closes;
}

function indoorSowingClosedOn(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const year = passDay(context).getUTCFullYear();
  const thisYear = indoorSowWindow(item.crop, context.climate, year, context.space);
  return (insistedIndoorSowWindow(context, item) ?? thisYear)?.closes ?? null;
}

function nextSowingOpensOn(
  context: GenerationContext,
  item: ResolvedPlanting,
  route: SeedRoute,
): Date | null {
  if (route === 'under_cover') return indoorSowWindowFor(context, item)?.opens ?? null;
  const weeks = item.crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  return weeks === undefined ? null : (directSowWindowFor(context, item, weeks)?.opens ?? null);
}

export function sowingOverForTheYear(
  context: GenerationContext,
  item: ResolvedPlanting,
): Date | null {
  const route = sowingRouteFor(context, item);
  if (route === null) return null;
  const closedOn =
    route === 'where_it_grows'
      ? directSowingClosedOn(context, item)
      : indoorSowingClosedOn(context, item);
  const today = passDay(context);
  if (closedOn === null || !lastDayHasPassed(closedOn, today)) return null;
  if (parseIsoDate(item.planting.stage_entered_on).getTime() > closedOn.getTime()) return null;
  const opensOn = nextSowingOpensOn(context, item, route);
  const stillOpenThisYear = opensOn !== null && opensOn.getUTCFullYear() <= today.getUTCFullYear();
  return stillOpenThisYear ? null : closedOn;
}

export function sowingShutOn(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const route = sowingRouteFor(context, item);
  if (route === 'where_it_grows') return directSowingShutOn(context, item);
  return route === 'under_cover' ? indoorSowingShutOn(context, item) : null;
}

function nextSowingChance(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const route = sowingRouteFor(context, item);
  if (route === null) return null;
  const nextYear = new Date(Date.UTC(passDay(context).getUTCFullYear() + 1, 0, 1));
  const opens = sowingWaysFor(
    item.crop,
    context.climate,
    nextYear,
    context.space,
    context.space.containers,
  )
    .filter((way) => way.blocked === null && way.underCover === (route === 'under_cover'))
    .map((way) => way.opens.getTime());
  return opens.length === 0 ? null : new Date(Math.min(...opens));
}

export function sowingShutNoteFor(
  context: GenerationContext,
  item: ResolvedPlanting,
): HeldReason | null {
  const shutOn = sowingShutOn(context, item);
  if (shutOn === null) return null;
  const next = nextSowingChance(context, item);
  return {
    kind: 'sowing_shut',
    shut_on: formatIsoDate(shutOn),
    next_chance_on: next === null ? null : formatIsoDate(next),
  };
}
