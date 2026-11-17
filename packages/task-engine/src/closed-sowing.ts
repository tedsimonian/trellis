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
  seasonQueryIn,
  seasonYearIn,
  sowingQueryIn,
  type IndoorSowWindow,
  type SowWindow,
} from './dates.js';
import { insistedIndoorSowWindow, insistedSowWindow } from './insisted-sow-window.js';
import { reachesTheGround } from './planting-out.js';
import { sowingWaysFor } from './sowing-outlook.js';
import {
  insistedRouteFor,
  SEED_ROUTES,
  seedRouteOf,
  startingRoutesFor,
  type SeedRoute,
} from './starting-routes.js';

const ONE_ROUTE = 1;

const FIRST_DAY_OF_THE_YEAR = 1;

export function standsInAFinalPosition(context: GenerationContext, planting: Planting): boolean {
  const container = context.space.containers.find((row) => row.id === planting.container_id);
  return container !== undefined && isFinalPosition(container.kind);
}

const ROUTE_STANDS_HERE: Readonly<
  Record<SeedRoute, (context: GenerationContext, resolved: ResolvedPlanting) => boolean>
> = {
  where_it_grows: (context, resolved) =>
    resolved.crop.sowing.propagation_methods.includes('direct_sow') &&
    standsInAFinalPosition(context, resolved.planting),
  under_cover: (context, resolved) =>
    resolved.crop.sowing.propagation_methods.includes('sow_indoor_transplant') &&
    reachesTheGround(resolved.crop, context.space),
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

function advisedSeedRoute(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): SeedRoute | null {
  const routes = startingRoutesFor({
    crop: resolved.crop,
    climate: context.climate,
    at: seasonStartFor(context, resolved.planting),
    place: context.space,
    containers: context.space.containers,
    soilTemperatureC: null,
  });
  const advised = routes.recommended ?? insistedRouteFor(routes);
  return SEED_ROUTES.find((route) => route === advised) ?? null;
}

function wantedSeedRoute(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  standing: readonly SeedRoute[],
): SeedRoute | null {
  return (
    seedRouteOf(resolved.planting) ??
    onlyRouteStandingHere(standing) ??
    advisedSeedRoute(context, resolved)
  );
}

export function sowingRouteFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): SeedRoute | null {
  if (!waitsOnASowing(resolved.planting)) return null;
  const standing = SEED_ROUTES.filter((route) => ROUTE_STANDS_HERE[route](context, resolved));
  const wanted = wantedSeedRoute(context, resolved, standing);
  return standing.find((route) => route === wanted) ?? null;
}

export function directSowWindowFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  weeks: CuratedRange,
): SowWindow | null {
  return (
    nextSowWindow(sowingQueryIn(context, resolved.crop, weeks), passDay(context)) ??
    insistedSowWindow(context, resolved, weeks)
  );
}

export function indoorSowWindowFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): IndoorSowWindow | null {
  const stated = indoorSowWindow(
    seasonQueryIn(context, resolved.crop),
    seasonYearIn(context, resolved.crop),
  );
  if (stated === null) return null;
  return insistedIndoorSowWindow(context, resolved) ?? stated;
}

function directSowingShutOn(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const weeks = resolved.crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined || directSowWindowFor(context, resolved, weeks) !== null) return null;
  const year = passDay(context).getUTCFullYear();
  return lastOutdoorSowingWindow(sowingQueryIn(context, resolved.crop, weeks), year).closes;
}

function anIndoorWindowStandsThisYear(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): boolean {
  const today = passDay(context);
  const window = indoorSowWindowFor(context, resolved);
  return (
    window !== null &&
    !lastDayHasPassed(window.closes, today) &&
    window.opens.getUTCFullYear() <= today.getUTCFullYear()
  );
}

function indoorSowingShutOn(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const thisYear = indoorSowWindow(
    seasonQueryIn(context, resolved.crop),
    passDay(context).getUTCFullYear(),
  );
  if (anIndoorWindowStandsThisYear(context, resolved)) return null;
  return closedBefore(insistedIndoorSowWindow(context, resolved) ?? thisYear, passDay(context));
}

function closedBefore(window: IndoorSowWindow | null, today: Date): Date | null {
  if (window === null) return null;
  return lastDayHasPassed(window.closes, today) ? window.closes : null;
}

function directSowingClosedOn(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const weeks = resolved.crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) return null;
  const year = passDay(context).getUTCFullYear();
  return lastOutdoorSowingWindow(sowingQueryIn(context, resolved.crop, weeks), year).closes;
}

function indoorSowingClosedOn(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const year = passDay(context).getUTCFullYear();
  const thisYear = indoorSowWindow(seasonQueryIn(context, resolved.crop), year);
  return (insistedIndoorSowWindow(context, resolved) ?? thisYear)?.closes ?? null;
}

function directSowingOpensOn(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const weeks = resolved.crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  return weeks === undefined ? null : (directSowWindowFor(context, resolved, weeks)?.opens ?? null);
}

const SOWING_CLOSED_ON: Readonly<
  Record<SeedRoute, (context: GenerationContext, resolved: ResolvedPlanting) => Date | null>
> = { where_it_grows: directSowingClosedOn, under_cover: indoorSowingClosedOn };

const SOWING_OPENS_ON: Readonly<
  Record<SeedRoute, (context: GenerationContext, resolved: ResolvedPlanting) => Date | null>
> = {
  where_it_grows: directSowingOpensOn,
  under_cover: (context, resolved) => indoorSowWindowFor(context, resolved)?.opens ?? null,
};

function closedWithNothingSown(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  route: SeedRoute,
): Date | null {
  const closedOn = SOWING_CLOSED_ON[route](context, resolved);
  if (closedOn === null || !lastDayHasPassed(closedOn, passDay(context))) return null;
  const plannedOn = parseIsoDate(resolved.planting.stage_entered_on);
  return plannedOn.getTime() > closedOn.getTime() ? null : closedOn;
}

function opensAgainThisYear(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  route: SeedRoute,
): boolean {
  const opensOn = SOWING_OPENS_ON[route](context, resolved);
  return opensOn !== null && opensOn.getUTCFullYear() <= passDay(context).getUTCFullYear();
}

export function sowingOverForTheYear(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): Date | null {
  const route = sowingRouteFor(context, resolved);
  const closedOn = route === null ? null : closedWithNothingSown(context, resolved, route);
  return route === null || opensAgainThisYear(context, resolved, route) ? null : closedOn;
}

export function sowingShutOn(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const route = sowingRouteFor(context, resolved);
  if (route === 'where_it_grows') return directSowingShutOn(context, resolved);
  return route === 'under_cover' ? indoorSowingShutOn(context, resolved) : null;
}

function nextSowingChance(context: GenerationContext, resolved: ResolvedPlanting): Date | null {
  const route = sowingRouteFor(context, resolved);
  if (route === null) return null;
  const nextYear = new Date(Date.UTC(passDay(context).getUTCFullYear() + 1, 0, 1));
  const opens = sowingWaysFor(
    resolved.crop,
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
  resolved: ResolvedPlanting,
): HeldReason | null {
  const shutOn = sowingShutOn(context, resolved);
  if (shutOn === null) return null;
  const next = nextSowingChance(context, resolved);
  return {
    kind: 'sowing_shut',
    shut_on: formatIsoDate(shutOn),
    next_chance_on: next === null ? null : formatIsoDate(next),
  };
}

export function wantsDirectSowing(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  return sowingRouteFor(context, resolved) === 'where_it_grows';
}
