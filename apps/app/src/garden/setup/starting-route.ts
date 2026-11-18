import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, GrowingPlace } from '@trellis/domain';
import {
  insistedRouteFor,
  offerFor,
  plantOutDay,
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
  sowFromLine,
  NO_SOWING_LEFT_AT_ALL,
  STARTING_ROUTE_LABEL,
  thatStartsItSooner,
  THE_GROUND_IS_NOT_WARM_ENOUGH_YET,
  THE_ONLY_WAY_FROM_SEED,
} from './onboarding-copy';

export interface SeasonFrame {
  readonly climate: ClimateCell;
  readonly place: GrowingPlace;
  readonly at: Date;
}

export interface RouteJudgement extends SeasonFrame {
  readonly containers?: SowingContainers;
  readonly soilTemperatureC: number | null;
}

function routesFor(crop: CropRecord, judgement: RouteJudgement): StartingRoutes {
  return startingRoutesFor({ crop, ...judgement });
}

export function routesAfterPicks(input: {
  readonly current: readonly StartingAnswer[];
  readonly picks: readonly string[];
  readonly catalogue: readonly CropRecord[];
  readonly judgement: RouteJudgement | null;
}): readonly StartingAnswer[] {
  const { current, picks, catalogue, judgement } = input;
  const answers: StartingAnswer[] = [];
  for (const slug of picks) {
    const already = current.find((answer) => answer.slug === slug);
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
    route === 'bought_plants' ? boughtPlantsGoOut(crop, judgement) : offerFor(routes, route).opens;
  return { route, opens };
}

function boughtPlantsGoOut(crop: CropRecord, judgement: RouteJudgement): Date | null {
  const { climate, place, at } = judgement;
  const query = { crop, climate, place };
  const day = plantOutDay(query, seasonYearFor(query, at));
  return day !== null && day.getTime() > at.getTime() ? day : null;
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
  readonly onlyWay: StartingRoute | null;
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
  const startRoutes = routes.offers
    .filter((offer) => offer.blocked === null || offer.route === answer.route)
    .map((offer) => offer.route);
  const standing = answer.along === null ? answer.route : ALREADY_GROWING;
  return {
    slug: answer.slug,
    name: crop.common_name,
    why: whyOf(routes),
    onlyWay: onlyWayOf(routes),
    choices: [
      ...startRoutes.map((route) => ({ route, label: STARTING_ROUTE_LABEL[route] })),
      { route: ALREADY_GROWING, label: IT_IS_ALREADY_GROWING },
    ],
    standing,
    alongChoices: alongChoicesFor(crop),
    along: answer.along,
  };
}

function onlyWayOf(routes: StartingRoutes): StartingRoute | null {
  const open = routes.offers.filter((offer) => offer.blocked === null);
  const [only] = open;
  return open.length === 1 && only !== undefined ? only.route : null;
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
  const sowFrom = onlyWayOpening(routes);
  if (sowFrom !== null) return sowFrom;
  const lines = [...recommendationSaid(routes), ...soilSentence(routes)];
  return lines.length === 0 ? null : lines.join(' ');
}

function recommendationSaid(routes: StartingRoutes): readonly string[] {
  const { recommended, because } = routes;
  return recommended === null || because === null ? [] : [becauseOf(because, recommended)];
}

function onlyWayOpening(routes: StartingRoutes): string | null {
  const offer = onlyWayOffer(routes);
  const opens = offer?.opens ?? null;
  if (offer === null || opens === null) return null;
  return sowFromLine(dayAndMonth(windowDateOf(opens)), offer.warmEnoughToday === false);
}

function onlyWayOffer(routes: StartingRoutes): ReturnType<typeof offerFor> | null {
  const { recommended, because } = routes;
  if (because?.kind !== 'it_is_how_this_crop_is_sown' || recommended === null) return null;
  return offerFor(routes, recommended);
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
