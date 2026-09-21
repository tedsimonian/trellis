import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, Exposure } from '@trellis/domain';
import {
  insistedRouteFor,
  offerFor,
  plannableRouteCount,
  startingRoutesFor,
  type RouteBlocked,
  type RouteOffer,
  type RouteReason,
  type SowingContainers,
  type StartingRoute,
  type StartingRoutes,
} from '@trellis/task-engine';

import { dayAndMonth, windowDateOf } from '../model/calendar';

import type { StartingAnswer } from '../model/answers';
import {
  BOTH_START_ON_THE_SAME_DAY,
  howShouldIStartIt,
  iWouldStartIt,
  noSowingLeftAfter,
  NO_SOWING_LEFT_AT_ALL,
  STARTING_ROUTE_LABEL,
  STARTING_ROUTE_MEANING,
  STARTING_ROUTE_REFUSED,
  thatStartsItSooner,
  THE_GROUND_IS_NOT_WARM_ENOUGH_YET,
  THE_ONLY_SOWING_IT_TAKES,
  WHICHEVER_YOU_PICK,
} from './onboarding-copy';

export interface RouteJudgement {
  readonly climate: ClimateCell;
  readonly exposure: Exposure;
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
  return { slug, route, asked: plannableRouteCount(routes) > 1 };
}

export function routesToAsk(routes: readonly StartingAnswer[]): readonly StartingAnswer[] {
  return routes.filter((answer) => answer.asked);
}

export function routeChosen(
  routes: readonly StartingAnswer[],
  slug: string,
  route: StartingRoute,
): readonly StartingAnswer[] {
  return routes.map((answer) => (answer.slug === slug ? { ...answer, route } : answer));
}

export function routeFor(routes: readonly StartingAnswer[], slug: string): StartingRoute | null {
  return routes.find((answer) => answer.slug === slug)?.route ?? null;
}

export interface RouteChoice {
  readonly route: StartingRoute;
  readonly label: string;
}

export interface RouteRefused {
  readonly route: StartingRoute;
  readonly label: string;
  readonly meaning: string;
  readonly reason: string;
}

export interface RouteAsk {
  readonly slug: string;
  readonly title: string;
  readonly body: string;
  readonly choices: readonly RouteChoice[];
  readonly standing: StartingRoute;
  readonly refused: readonly RouteRefused[];
  readonly note: string;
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
    title: howShouldIStartIt(crop.common_name.toLowerCase()),
    body: bodyOf(routes),
    choices: routes.offers
      .filter((offer) => offer.blocked === null)
      .map((offer) => ({ route: offer.route, label: STARTING_ROUTE_LABEL[offer.route] })),
    standing: answer.route,
    refused: routes.offers.filter(isRefused).map(refusalOf),
    note: WHICHEVER_YOU_PICK,
  };
}

function isRefused(offer: RouteOffer): offer is RouteOffer & { readonly blocked: RouteBlocked } {
  return offer.blocked !== null;
}

function refusalOf(offer: RouteOffer & { readonly blocked: RouteBlocked }): RouteRefused {
  return {
    route: offer.route,
    label: STARTING_ROUTE_LABEL[offer.route],
    meaning: STARTING_ROUTE_MEANING[offer.route],
    reason: STARTING_ROUTE_REFUSED[offer.blocked],
  };
}

function bodyOf(routes: StartingRoutes): string {
  const { recommended, because } = routes;
  const said =
    recommended === null || because === null
      ? []
      : [iWouldStartIt(recommended), becauseOf(because)];
  return [...said, ...soilSentence(routes)].join(' ');
}

function soilSentence(routes: StartingRoutes): readonly string[] {
  const seedInTheGround = offerFor(routes, 'where_it_grows');
  return seedInTheGround.warmEnoughToday === false ? [THE_GROUND_IS_NOT_WARM_ENOUGH_YET] : [];
}

const REASON_SAID: {
  readonly [K in RouteReason['kind']]: (reason: Extract<RouteReason, { kind: K }>) => string;
} = {
  it_starts_sooner: (reason) =>
    thatStartsItSooner(
      dayAndMonth(windowDateOf(reason.on)),
      dayAndMonth(windowDateOf(reason.instead)),
    ),
  fewer_steps: () => BOTH_START_ON_THE_SAME_DAY,
  it_is_how_this_crop_is_sown: () => THE_ONLY_SOWING_IT_TAKES,
  no_sowing_left: (reason) =>
    reason.on === null
      ? NO_SOWING_LEFT_AT_ALL
      : noSowingLeftAfter(dayAndMonth(windowDateOf(reason.on))),
};

function becauseOf(reason: RouteReason): string {
  const said = REASON_SAID[reason.kind] as (given: RouteReason) => string;
  return said(reason);
}
