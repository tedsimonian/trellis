import {
  facesTheOutdoorNight,
  lastDayHasPassed,
  type ClimateCell,
  type Exposure,
  type Planting,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { canBeBoughtAsPlants } from './acquire.js';
import {
  sowingWaysFor,
  type SowingContainers,
  type SowingWay,
  type WayBlocked,
} from './sowing-outlook.js';

export type StartingRoute = 'under_cover' | 'where_it_grows' | 'bought_plants';

export type SeedRoute = Extract<StartingRoute, 'under_cover' | 'where_it_grows'>;

export const SEED_ROUTES: readonly SeedRoute[] = ['under_cover', 'where_it_grows'];

export function isSeedRoute(route: StartingRoute): route is SeedRoute {
  return SEED_ROUTES.some((seed) => seed === route);
}

export interface PlantingBeginning {
  readonly source: Planting['source'];
  readonly raisedUnderCover: boolean;
}

const BEGINNING_BY_ROUTE: Readonly<Record<StartingRoute, PlantingBeginning>> = {
  under_cover: { source: 'seed', raisedUnderCover: true },
  where_it_grows: { source: 'seed', raisedUnderCover: false },
  bought_plants: { source: 'seedling', raisedUnderCover: true },
};

export function beginningFor(route: StartingRoute): PlantingBeginning {
  return BEGINNING_BY_ROUTE[route];
}

export function seedRouteOf(planting: Planting): SeedRoute | null {
  return (
    SEED_ROUTES.find((route) => {
      const beginning = BEGINNING_BY_ROUTE[route];
      return (
        beginning.source === planting.source &&
        beginning.raisedUnderCover === planting.raised_under_cover
      );
    }) ?? null
  );
}

export type RouteBlocked =
  WayBlocked | 'not_a_way_this_crop_starts' | 'window_has_shut' | 'no_plants_to_buy';

export interface RouteOffer {
  readonly route: StartingRoute;
  readonly blocked: RouteBlocked | null;
  readonly opens: Date | null;
  readonly closes: Date | null;
  readonly warmEnoughToday: boolean | null;
}

export type RouteReason =
  | { readonly kind: 'it_starts_sooner'; readonly on: Date; readonly instead: Date }
  | { readonly kind: 'fewer_steps' }
  | { readonly kind: 'it_is_how_this_crop_is_sown' }
  | { readonly kind: 'no_sowing_left'; readonly on: Date | null };

export interface StartingRoutes {
  readonly offers: readonly RouteOffer[];
  readonly recommended: StartingRoute | null;
  readonly because: RouteReason | null;
}

export interface StartingInput {
  readonly crop: CropRecord;
  readonly climate: ClimateCell;
  readonly at: Date;
  readonly exposure: Exposure;
  readonly containers?: SowingContainers;
  readonly soilTemperatureC: number | null;
}

interface RouteWindows {
  readonly stated: boolean;
  readonly blocked: RouteBlocked | null;
  readonly opens: Date | null;
  readonly closes: Date | null;
}

function earliest(days: readonly Date[]): Date | null {
  return days.length === 0 ? null : new Date(Math.min(...days.map((day) => day.getTime())));
}

function latest(days: readonly Date[]): Date | null {
  return days.length === 0 ? null : new Date(Math.max(...days.map((day) => day.getTime())));
}

function windowsOf(ways: readonly SowingWay[], underCover: boolean, at: Date): RouteWindows {
  const mine = ways.filter((way) => way.underCover === underCover);
  if (mine.length === 0) return { stated: false, blocked: null, opens: null, closes: null };

  const open = mine.filter((way) => way.blocked === null);
  if (open.length === 0) {
    return {
      stated: true,
      blocked: mine[0]?.blocked ?? null,
      opens: null,
      closes: latest(mine.map((way) => way.closes)),
    };
  }

  const ahead = open.filter((way) => !lastDayHasPassed(way.closes, at));
  if (ahead.length === 0) {
    return {
      stated: true,
      blocked: 'window_has_shut',
      opens: null,
      closes: latest(open.map((way) => way.closes)),
    };
  }

  const opens = earliest(ahead.map((way) => way.opens));
  return {
    stated: true,
    blocked: null,
    opens: opens !== null && opens.getTime() > at.getTime() ? opens : null,
    closes: latest(ahead.map((way) => way.closes)),
  };
}

function warmEnoughForSeed(crop: CropRecord, soil: number | null): boolean | null {
  const minimum = crop.sowing.soil_temp_germination_min_c;
  if (soil === null || minimum === undefined) return null;
  return soil >= minimum;
}

function seedOffer(
  route: StartingRoute,
  windows: RouteWindows,
  warmEnoughToday: boolean | null,
): RouteOffer {
  return {
    route,
    blocked: windows.stated ? windows.blocked : 'not_a_way_this_crop_starts',
    opens: windows.stated ? windows.opens : null,
    closes: windows.stated ? windows.closes : null,
    warmEnoughToday,
  };
}

function boughtPlantsOffer(crop: CropRecord, exposure: Exposure): RouteOffer {
  return {
    route: 'bought_plants',
    blocked: canBeBoughtAsPlants(crop, exposure) ? null : 'no_plants_to_buy',
    opens: null,
    closes: null,
    warmEnoughToday: null,
  };
}

function startsOn(offer: RouteOffer, at: Date): Date {
  return offer.opens ?? at;
}

const THE_SHORTER_ROAD: SeedRoute = 'where_it_grows';

function betweenTheSeedRoutes(
  at: Date,
  underCover: RouteOffer,
  inTheBed: RouteOffer,
): { readonly route: StartingRoute; readonly because: RouteReason } {
  const coverStarts = startsOn(underCover, at);
  const bedStarts = startsOn(inTheBed, at);
  if (coverStarts.getTime() === bedStarts.getTime()) {
    return { route: THE_SHORTER_ROAD, because: { kind: 'fewer_steps' } };
  }
  const sooner = coverStarts.getTime() < bedStarts.getTime();
  return {
    route: sooner ? 'under_cover' : 'where_it_grows',
    because: {
      kind: 'it_starts_sooner',
      on: sooner ? coverStarts : bedStarts,
      instead: sooner ? bedStarts : coverStarts,
    },
  };
}

function lastSowingDay(offers: readonly RouteOffer[]): Date | null {
  return latest(
    offers.flatMap((offer) =>
      offer.blocked === 'window_has_shut' && offer.closes !== null ? [offer.closes] : [],
    ),
  );
}

function adviseOn(
  at: Date,
  offers: readonly RouteOffer[],
): Pick<StartingRoutes, 'recommended' | 'because'> {
  const open = offers.filter((offer) => offer.blocked === null);
  const seeds = open.filter((offer) => isSeedRoute(offer.route));

  if (seeds.length === 0) {
    if (open.length === 0) return { recommended: null, because: null };
    return {
      recommended: 'bought_plants',
      because: { kind: 'no_sowing_left', on: lastSowingDay(offers) },
    };
  }

  const underCover = seeds.find((offer) => offer.route === 'under_cover');
  const inTheBed = seeds.find((offer) => offer.route === 'where_it_grows');
  if (underCover === undefined || inTheBed === undefined) {
    return {
      recommended: seeds[0]?.route ?? null,
      because: { kind: 'it_is_how_this_crop_is_sown' },
    };
  }
  const chosen = betweenTheSeedRoutes(at, underCover, inTheBed);
  return { recommended: chosen.route, because: chosen.because };
}

export function startingRoutesFor(input: StartingInput): StartingRoutes {
  const { crop, climate, at, exposure, containers, soilTemperatureC } = input;
  const ways = sowingWaysFor(crop, climate, at, exposure, containers);
  const offers: readonly RouteOffer[] = [
    seedOffer('under_cover', windowsOf(ways, true, at), null),
    seedOffer(
      'where_it_grows',
      windowsOf(ways, false, at),
      warmEnoughForSeed(crop, facesTheOutdoorNight(exposure) ? soilTemperatureC : null),
    ),
    boughtPlantsOffer(crop, exposure),
  ];
  return { offers, ...adviseOn(at, offers) };
}

export function plannableRouteCount(routes: StartingRoutes): number {
  return routes.offers.filter((offer) => offer.blocked === null).length;
}

export function insistedRouteFor(routes: StartingRoutes): SeedRoute | null {
  const onlyTheCalendarShutIt = SEED_ROUTES.filter(
    (route) => offerFor(routes, route).blocked === 'window_has_shut',
  );
  if (onlyTheCalendarShutIt.length === 0) return null;
  return onlyTheCalendarShutIt.includes(THE_SHORTER_ROAD)
    ? THE_SHORTER_ROAD
    : (onlyTheCalendarShutIt[0] ?? null);
}

export function offerFor(routes: StartingRoutes, route: StartingRoute): RouteOffer {
  const found = routes.offers.find((offer) => offer.route === route);
  return (
    found ?? {
      route,
      blocked: 'not_a_way_this_crop_starts',
      opens: null,
      closes: null,
      warmEnoughToday: null,
    }
  );
}
