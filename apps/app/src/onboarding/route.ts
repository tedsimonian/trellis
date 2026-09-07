import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, Exposure, Planting } from '@trellis/domain';
import {
  offerFor,
  plannableRouteCount,
  startingRoutesFor,
  type RouteBlocked,
  type RouteOffer,
  type RouteReason,
  type StartingRoute,
  type StartingRoutes,
} from '@trellis/task-engine';

import { dayAndMonth, windowDateOf } from '../day/calendar';

import type { StartingAnswer } from './answers';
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
} from './copy';

/**
 * How each crop the gardener picked is started, and which of those they still
 * get a say in.
 *
 * The captain settled it on 25 August 2026, section 11 of
 * `data/trellis-captain-decisions/2026-08-24-mvp-scope-and-garden-spaces.md`:
 * "they may need to start from trays to sow seedlings and then transplant them
 * into pots, or they'll sow directly from seeds, but this should be recommended
 * based on what the user's preferences are or that the AI asks them, on top of
 * that, based on their geolocation climate."
 *
 * Until then nothing asked. `sourceForPick` read how the crop was reached on the
 * plant list and `raisedUnderCoverFor` read the crop record, so a crop naming
 * both sowing routes was settled by whichever sowing job the gardener happened
 * to answer first, months later, with nothing on any screen having said so.
 * Sixteen of the thirty-five curated records name both.
 *
 * **The product supplies the judgement and the gardener supplies the answer**,
 * which is `component-inputs.html`'s own prime directive and the shape the sun
 * question landed in the same week. `startingRoutesFor` in `@trellis/task-engine`
 * is the judgement, and it is the engine's rather than this app's because it
 * composes the sowing windows the shortlist and the generator already read.
 * Nothing here restates a window, a figure or a refusal.
 *
 * **A crop is only asked about where there is genuinely a choice.** A radish is
 * sown where it will grow and cannot be bought as a plant, so there is one route
 * and asking would be the product putting a question in front of an answer it
 * has already given. `asked` is that test and `flow.ts` reads it to decide how
 * many screens the shortlist's own step has.
 */

/** Where a planting of a crop begins, which is the two columns a route decides. */
export interface PlantingBeginning {
  readonly source: Planting['source'];
  /** What `plantings.raised_under_cover` holds. */
  readonly raisedUnderCover: boolean;
}

/**
 * What each route means as a planting.
 *
 * A total record over the three, so a fourth route fails to compile here rather
 * than falling through and being written as a seed. It needs no column of its
 * own and no migration: `plantings.source` and `plantings.raised_under_cover`
 * already carry every combination that describes a real beginning, both already
 * reach the account, and there is no fourth pair to express.
 *
 * A bought plant is under cover because somebody else raised it there, which is
 * `raisedUnderCoverFor`'s own answer for a seedling and is restated here rather
 * than reached for, because this table is what a reader checks against.
 */
const BEGINNING_BY_ROUTE: Readonly<Record<StartingRoute, PlantingBeginning>> = {
  under_cover: { source: 'seed', raisedUnderCover: true },
  where_it_grows: { source: 'seed', raisedUnderCover: false },
  bought_plants: { source: 'seedling', raisedUnderCover: true },
};

/**
 * The two columns a chosen route writes.
 *
 * @param route - What the gardener settled on.
 * @returns Where that planting begins.
 */
export function beginningFor(route: StartingRoute): PlantingBeginning {
  return BEGINNING_BY_ROUTE[route];
}

/** What a run of the route judgement is made from, beyond the crop itself. */
export interface RouteJudgement {
  /** The cell for the place, after the terrain guard. */
  readonly climate: ClimateCell;
  /** What the space is exposed to. */
  readonly exposure: Exposure;
  /** The day the gardener is standing in. */
  readonly at: Date;
  /**
   * Today's soil temperature where a seed would go, or null where nothing has
   * measured it.
   *
   * Null through setting up, which has no forecast until the garden is planted,
   * and a real reading through adding a plant, which reads the season's own.
   * Null draws nothing rather than a guess, which is the answer a crop field
   * marked low confidence already gets.
   */
  readonly soilTemperatureC: number | null;
}

/**
 * What the product can do about starting one crop here today.
 *
 * A thin composition rather than a second judgement: everything it decides is
 * `startingRoutesFor`'s, and what this adds is the shape the app already holds
 * its inputs in.
 *
 * @param crop - The curated record.
 * @param judgement - The place, the day and what the ground is doing.
 * @returns All three routes, the recommendation and its reason.
 */
export function routesFor(crop: CropRecord, judgement: RouteJudgement): StartingRoutes {
  return startingRoutesFor({ crop, ...judgement });
}

/**
 * The answers after the ticks moved, keeping every answer the gardener gave.
 *
 * Recomputed from the picks rather than accumulated, so unticking a crop takes
 * its answer with it and re-ticking one the gardener had already answered gets
 * their answer back rather than the recommendation again. The recommendation is
 * worked out on the day the crop was picked, which is the honest day for it:
 * that is the day the gardener was standing in and the day the windows were read
 * against.
 *
 * **A crop the product can plan no route for gets no entry at all.** There is no
 * recommendation to state and nothing to ask, so `sourceForPick` falls back to
 * the reading it made before this existed. That is reachable through "Grow it
 * anyway" on a crop every window has shut for and that cannot be bought as a
 * plant, which `insisted.ts` then offers a sowing from the day it was chosen.
 *
 * @param input.held - The answers as they stand.
 * @param input.picks - Every crop ticked, in the order they were ticked.
 * @param input.catalogue - Every curated record.
 * @param input.judgement - The place, the day and what the ground is doing, or
 *        null before there is a place to judge against.
 * @returns The answers, one entry per pick the product has a recommendation for.
 */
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

/** The entry a crop just ticked gets, or null where there is nothing to say. */
function freshAnswer(
  slug: string,
  catalogue: readonly CropRecord[],
  judgement: RouteJudgement,
): StartingAnswer | null {
  const crop = catalogue.find((record) => record.slug === slug);
  if (crop === undefined) return null;
  const routes = routesFor(crop, judgement);
  const { recommended } = routes;
  if (recommended === null) return null;
  return { slug, route: recommended, asked: plannableRouteCount(routes) > 1 };
}

/**
 * The crops the gardener still gets a say in, in the order they were ticked.
 *
 * What the shortlist's own step walks. It is read off the answers rather than
 * worked out again, because `flow.ts` is pure over the answers alone and cannot
 * reach a crop record, a climate cell or the clock, and a second reading of
 * which crops have a choice is a second place for it to disagree with the
 * screens.
 *
 * @param routes - Every answer held.
 * @returns The ones with more than one route behind them.
 */
export function routesToAsk(routes: readonly StartingAnswer[]): readonly StartingAnswer[] {
  return routes.filter((answer) => answer.asked);
}

/**
 * The answers with one crop's route replaced.
 *
 * @param routes - Every answer held.
 * @param slug - The crop being answered.
 * @param route - What the gardener pressed.
 * @returns The answers.
 */
export function routeChosen(
  routes: readonly StartingAnswer[],
  slug: string,
  route: StartingRoute,
): readonly StartingAnswer[] {
  return routes.map((answer) => (answer.slug === slug ? { ...answer, route } : answer));
}

/**
 * The route settled for one crop, or null where nothing settled one.
 *
 * @param routes - Every answer held.
 * @param slug - The crop.
 * @returns The route, or null.
 */
export function routeFor(routes: readonly StartingAnswer[], slug: string): StartingRoute | null {
  return routes.find((answer) => answer.slug === slug)?.route ?? null;
}

/**
 * One route the gardener can take, as a control.
 *
 * The label and the value the press records, which is the shape every closed
 * question in this flow already offers its answers in.
 */
export interface RouteChoice {
  readonly route: StartingRoute;
  readonly label: string;
}

/** One route the product could not plan, as a statement rather than a control. */
export interface RouteRefused {
  readonly route: StartingRoute;
  /** What it is called, so the gardener can tell which of the three is missing. */
  readonly label: string;
  /** What it means, in one line, because it is not on offer to be read from. */
  readonly meaning: string;
  /** Why the product could not plan it. */
  readonly reason: string;
}

/** The route question about one crop, as it is drawn. */
export interface RouteAsk {
  /** Which crop, so a press knows what it answered. */
  readonly slug: string;
  /** The question, naming the crop. */
  readonly title: string;
  /** The recommendation and its reason, said before the question is asked. */
  readonly body: string;
  /** The routes on offer, in the record's own order. */
  readonly choices: readonly RouteChoice[];
  /** The answer that stands, which is the recommendation until the gardener moves it. */
  readonly standing: StartingRoute;
  /** The ones the product could not plan, each with its own reason. */
  readonly refused: readonly RouteRefused[];
  /** The line under the answers. */
  readonly note: string;
}

/**
 * The route question about one crop, drawn from what the product can plan today.
 *
 * Null where the crop is not in the catalogue, which is a garden carrying a slug
 * no curated record answers to and is what `screens/missing-answer-screen.tsx`
 * states rather than a case to draw an empty question for.
 *
 * @param answer - The standing answer for this crop.
 * @param catalogue - Every curated record.
 * @param judgement - The place, the day and what the ground is doing.
 * @returns The screen, or null where there is no crop to ask about.
 */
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

/** Whether an offer is one the product could not plan, narrowed so the reason is read. */
function isRefused(offer: RouteOffer): offer is RouteOffer & { readonly blocked: RouteBlocked } {
  return offer.blocked !== null;
}

/** One route the product could not plan, in words. */
function refusalOf(offer: RouteOffer & { readonly blocked: RouteBlocked }): RouteRefused {
  return {
    route: offer.route,
    label: STARTING_ROUTE_LABEL[offer.route],
    meaning: STARTING_ROUTE_MEANING[offer.route],
    reason: STARTING_ROUTE_REFUSED[offer.blocked],
  };
}

/**
 * What the product would do about this crop and why, and what today's ground
 * says about the seed.
 *
 * The recommendation first, because `component-inputs.html`'s prime directive is
 * that the agent supplies the judgement, and a question with no judgement in
 * front of it is the product asking the gardener to make its decision for it.
 *
 * The soil sentence is last and is drawn wherever the crop could be sown where
 * it will grow and the ground is under what its record asks for, whichever route
 * is recommended: it is a fact about that route rather than about the
 * recommendation, and a gardener choosing it has to hear it before they choose.
 * Nothing is said where nothing measured the ground, which is setting up, where
 * there is no forecast until the garden is planted.
 */
function bodyOf(routes: StartingRoutes): string {
  const { recommended, because } = routes;
  const said =
    recommended === null || because === null
      ? []
      : [iWouldStartIt(recommended), becauseOf(because)];
  return [...said, ...soilSentence(routes)].join(' ');
}

/** The sentence today's ground adds, or nothing at all. */
function soilSentence(routes: StartingRoutes): readonly string[] {
  const seedInTheGround = offerFor(routes, 'where_it_grows');
  return seedInTheGround.warmEnoughToday === false ? [THE_GROUND_IS_NOT_WARM_ENOUGH_YET] : [];
}

/**
 * How each reason is said.
 *
 * A record keyed on the reason's own kind rather than a switch, so a reason
 * added to `RouteReason` fails to compile here rather than falling through and
 * leaving the recommendation unexplained.
 */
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

/** Why the product would take the route it recommends, in words. */
function becauseOf(reason: RouteReason): string {
  // The record is keyed on the union's own discriminant, so the narrowing the
  // caller cannot express is safe here and is asserted once rather than at four
  // call sites.
  const said = REASON_SAID[reason.kind] as (given: RouteReason) => string;
  return said(reason);
}
