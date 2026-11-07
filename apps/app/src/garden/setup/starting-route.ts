import type { CropRecord } from '@trellis/crop-schema/pure';
import { calendarOf, type ClimateCell, type GrowingPlace } from '@trellis/domain';
import {
  dateFromLastFrost,
  insistedRouteFor,
  offerFor,
  seasonYearFor,
  startingRoutesFor,
  type RouteReason,
  type SowingContainers,
  type StartingRoute,
  type StartingRoutes,
} from '@trellis/task-engine';

import { dayAndMonth, windowDateOf } from '../../model/calendar';

import {
  JUST_STARTED,
  type HowFarAlong,
  type StartingAnswer,
} from '../../model/onboarding-answers';
import { alongOffered, alongLabel } from '../already-growing';
import {
  BOTH_START_ON_THE_SAME_DAY,
  IT_IS_ALREADY_GROWING,
  noSowingLeftAfter,
  NO_SOWING_LEFT_AT_ALL,
  STARTING_ROUTE_LABEL,
  thatStartsItSooner,
  THE_GROUND_IS_NOT_WARM_ENOUGH_YET,
  THE_ONLY_WAY_FROM_SEED,
} from './onboarding-copy';

export interface RouteJudgement {
  readonly climate: ClimateCell;
  readonly place: GrowingPlace;
  readonly containers?: SowingContainers;
  readonly at: Date;
  readonly soilTemperatureC: number | null;
}

function routesFor(crop: CropRecord, judgement: RouteJudgement): StartingRoutes {
  return startingRoutesFor({ crop, ...judgement });
}

export function routesAfterPicks(input: {
  readonly held: readonly StartingAnswer[];
  readonly picks: readonly string[];
  readonly catalogue: readonly CropRecord[];
  readonly judgement: RouteJudgement | null;
}): readonly StartingAnswer[] {
  const { held, picks, catalogue, judgement } = input;
  const answers: StartingAnswer[] = [];
  for (const slug of picks) {
    const already = held.find((answer) => answer.slug === slug);
    if (already !== undefined) {
      answers.push(already);
      continue;
    }
    const fresh = judgement === null ? null : freshAnswer(slug, catalogue, judgement);
    if (fresh !== null) answers.push(fresh);
  }
  return answers;
}

function freshAnswer(
  slug: string,
  catalogue: readonly CropRecord[],
  judgement: RouteJudgement,
): StartingAnswer | null {
  const crop = catalogue.find((record) => record.slug === slug);
  if (crop === undefined) return null;
  const routes = routesFor(crop, judgement);
  const route = routes.recommended ?? insistedRouteFor(routes);
  if (route === null) return null;
  return { slug, route, along: null };
}

export interface StartPlan {
  readonly route: StartingRoute;
  readonly opens: Date | null;
}

export function startPlanFor(crop: CropRecord, judgement: RouteJudgement): StartPlan | null {
  const routes = routesFor(crop, judgement);
  const route = routes.recommended;
  if (route === null) return null;
  const opens =
    route === 'bought_plants' ? plantOutDay(crop, judgement) : offerFor(routes, route).opens;
  return { route, opens };
}

function plantOutDay(crop: CropRecord, judgement: RouteJudgement): Date | null {
  const { climate, place, at } = judgement;
  const offset = crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  const day = dateFromLastFrost(
    climate,
    calendarOf(place),
    seasonYearFor({ crop, climate, place }, at),
    offset.min,
    crop.suitability.frost_tolerance,
  );
  return day.getTime() > at.getTime() ? day : null;
}

export const ALREADY_GROWING = 'already_growing' as const;

export type StartingChoice = StartingRoute | typeof ALREADY_GROWING;

export function routeChosen(
  routes: readonly StartingAnswer[],
  slug: string,
  choice: StartingChoice,
): readonly StartingAnswer[] {
  return routes.map((answer) => {
    if (answer.slug !== slug) return answer;
    if (choice === ALREADY_GROWING) return { ...answer, along: answer.along ?? JUST_STARTED };
    return { ...answer, route: choice, along: null };
  });
}

export function alongChosen(
  routes: readonly StartingAnswer[],
  slug: string,
  along: HowFarAlong,
): readonly StartingAnswer[] {
  return routes.map((answer) => (answer.slug === slug ? { ...answer, along } : answer));
}

export function alongFor(routes: readonly StartingAnswer[], slug: string): HowFarAlong | null {
  return routes.find((answer) => answer.slug === slug)?.along ?? null;
}

export function routeFor(routes: readonly StartingAnswer[], slug: string): StartingRoute | null {
  return routes.find((answer) => answer.slug === slug)?.route ?? null;
}

export interface RouteChoice {
  readonly route: StartingChoice;
  readonly label: string;
}

export interface AlongChoice {
  readonly along: HowFarAlong;
  readonly label: string;
}

export interface RouteAsk {
  readonly slug: string;
  readonly name: string;
  readonly why: string | null;
  readonly choices: readonly RouteChoice[];
  readonly standing: StartingChoice;
  readonly alongChoices: readonly AlongChoice[];
  readonly along: HowFarAlong | null;
}

export function alongChoicesFor(crop: CropRecord): readonly AlongChoice[] {
  return alongOffered(crop).map((along) => ({ along, label: alongLabel(along) }));
}

export function routeAsk(
  answer: StartingAnswer,
  catalogue: readonly CropRecord[],
  judgement: RouteJudgement,
): RouteAsk | null {
  const crop = catalogue.find((record) => record.slug === answer.slug);
  if (crop === undefined) return null;
  const routes = routesFor(crop, judgement);
  return {
    slug: answer.slug,
    name: crop.common_name,
    why: whyOf(routes),
    choices: [
      ...routes.offers
        .filter((offer) => offer.blocked === null || offer.route === answer.route)
        .map((offer) => ({ route: offer.route, label: STARTING_ROUTE_LABEL[offer.route] })),
      { route: ALREADY_GROWING, label: IT_IS_ALREADY_GROWING },
    ],
    standing: answer.along === null ? answer.route : ALREADY_GROWING,
    alongChoices: alongChoicesFor(crop),
    along: answer.along,
  };
}

export function routeAsks(
  answers: readonly StartingAnswer[],
  catalogue: readonly CropRecord[],
  judgement: RouteJudgement,
): readonly RouteAsk[] | null {
  const asks = answers.map((answer) => routeAsk(answer, catalogue, judgement));
  return asks.every((ask): ask is RouteAsk => ask !== null) ? asks : null;
}

function whyOf(routes: StartingRoutes): string | null {
  const { recommended, because } = routes;
  const said = recommended === null || because === null ? [] : [becauseOf(because, recommended)];
  const lines = [...said, ...soilSentence(routes)];
  return lines.length === 0 ? null : lines.join(' ');
}

function soilSentence(routes: StartingRoutes): readonly string[] {
  const seedInTheGround = offerFor(routes, 'where_it_grows');
  return seedInTheGround.warmEnoughToday === false ? [THE_GROUND_IS_NOT_WARM_ENOUGH_YET] : [];
}

const REASON_SAID: {
  readonly [K in RouteReason['kind']]: (
    reason: Extract<RouteReason, { kind: K }>,
    recommended: StartingRoute,
  ) => string;
} = {
  it_starts_sooner: (reason, recommended) =>
    thatStartsItSooner(
      recommended === 'under_cover',
      dayAndMonth(windowDateOf(reason.on)),
      dayAndMonth(windowDateOf(reason.instead)),
    ),
  fewer_steps: () => BOTH_START_ON_THE_SAME_DAY,
  it_is_how_this_crop_is_sown: () => THE_ONLY_WAY_FROM_SEED,
  no_sowing_left: (reason) =>
    reason.on === null
      ? NO_SOWING_LEFT_AT_ALL
      : noSowingLeftAfter(dayAndMonth(windowDateOf(reason.on))),
};

function becauseOf(reason: RouteReason, recommended: StartingRoute): string {
  const said = REASON_SAID[reason.kind] as (given: RouteReason, route: StartingRoute) => string;
  return said(reason, recommended);
}
