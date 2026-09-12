import { lastDayHasPassed, type ClimateCell, type Exposure, type Planting } from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { canBeBoughtAsPlants } from './acquire.js';
import { sowingWaysFor, type SowingWay, type WayBlocked } from './sowing-outlook.js';

/**
 * How a crop is started, as a question the gardener settles and the product
 * answers first.
 *
 * The captain settled it on 25 August 2026: a gardener may need to raise
 * seedlings in a tray and move them on, or may sow straight into the bed, and
 * which of those happens is theirs to choose, with the product recommending
 * against the crop's own record and the climate of the place they are in.
 *
 * **It was inferred until then, and inferring it was wrong in two directions.**
 * `sourceForPick` in the app read how a crop was reached on the plant list, so a
 * gardener who came home from a garden centre in April with the sowing window
 * wide open was written down as sowing seed. And `raisedUnderCoverFor` left the
 * answer undecided on the sixteen records that name both ways, where it was then
 * settled by whichever of the two sowing jobs the gardener happened to answer
 * first. Both are the product deciding something only the gardener knows.
 *
 * **Three sources and every one of them moves the answer.** The record says
 * which ways of starting exist at all and how warm the seed needs the ground to
 * be. The climate cell dates each of those ways, so which one can be started
 * soonest is a fact about the place rather than about the crop. And the
 * forecast's own soil reading says whether a seed could really go into the bed
 * this morning, which is the same reading `sowDirectHold` holds a direct sowing
 * on: a window can be open on a bed that is still too cold to sow into, and a
 * gardener choosing that route is owed that sentence rather than a card that
 * never comes.
 *
 * **The two seed routes are sequential rather than competing**, which is a fact
 * about how each is dated rather than a rule anybody wrote: a sowing under cover
 * is counted back from the day the plants go out, and an outdoor sowing opens at
 * the frost those plants were waiting for. Swept over the whole curated
 * catalogue against the Minneapolis cell on 25 August 2026, there is no crop and
 * no day of the year on which both are open at once. So which route to take is
 * almost always which one the calendar has reached, and the tie-break below is
 * for a cell where the two do meet rather than for one that exists today.
 *
 * **Nothing here narrows what the gardener may do.** All three are named whether
 * or not the product can plan each, because a route missing from a list of three
 * says nothing at all and a route named with its reason says everything. That is
 * the rule `grow-anyway.ts` already keeps at the other end of the same screen:
 * the product suggests, and refuses only where it can honestly build no plan.
 *
 * **Nothing here derives a window.** `sowingWaysFor` is the one derivation, and
 * the crop shortlist, the sowing rules and this all read it, because a second
 * reading of which ways exist is how the shortlist and the rules came to
 * disagree about one crop three times running.
 */

/**
 * The three ways a planting of a crop can begin.
 *
 * Closed at three because `plantings.source` has two values and
 * `plantings.raised_under_cover` has three states, and these are the three
 * combinations that describe a real beginning: a seed in a tray, a seed in the
 * bed, and a plant somebody else raised. There is no fourth, and the answer
 * needs no column of its own.
 */
export type StartingRoute =
  /** Seed into a tray under cover, hardened off, and planted out. */
  | 'under_cover'
  /** Seed straight into the bed, pot or bag the crop is grown to harvest in. */
  | 'where_it_grows'
  /** A young plant somebody else raised, brought home and planted out. */
  | 'bought_plants';

/**
 * The three, in the order a screen draws them.
 *
 * The record's own order rather than the recommendation's: the two sowings
 * first, because they are what a crop record states, and buying last, because it
 * is the way in when a sowing is out of reach. A screen names the recommended
 * one in words above the question rather than by moving it to the top, which is
 * `asked-screen.tsx`'s own rule about not putting words in the gardener's mouth.
 */
export const STARTING_ROUTES: readonly StartingRoute[] = [
  'under_cover',
  'where_it_grows',
  'bought_plants',
];

/** The two of the three that begin at a seed, which is where a sowing rule has a say. */
export type SeedRoute = Extract<StartingRoute, 'under_cover' | 'where_it_grows'>;

/**
 * Both of them, in `STARTING_ROUTES` order.
 *
 * The one list, read by the judgement above and by the two sowing rules alike,
 * so a third way of starting a seed could not reach one of them and not the
 * other.
 */
export const SEED_ROUTES: readonly SeedRoute[] = ['under_cover', 'where_it_grows'];

/**
 * Whether one of the three is a way of starting a seed.
 *
 * A narrowing rather than a membership test, so a caller holding one of the
 * three ends up holding one of the two rather than casting.
 *
 * @param route - One of the three.
 * @returns True where the route begins at a seed.
 */
export function isSeedRoute(route: StartingRoute): route is SeedRoute {
  return SEED_ROUTES.some((seed) => seed === route);
}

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
 *
 * **It moved here from the app on 12 September 2026, to stand beside its own
 * inverse.** The app writes a planting through `beginningFor` and the two sowing
 * rules read one back through `seedRouteOf`, so the two directions have to agree
 * about what a stored pair means. Two files spelling that out separately is how
 * a planting comes to be written on one route and planned on the other.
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

/**
 * Which way of starting a seed this planting records, or null where it records
 * none.
 *
 * **The inverse of `beginningFor`, read off the same table**, so the route a
 * screen wrote and the route a rule reads back cannot be two different routes.
 * A planting somebody else raised matches neither of the two seed routes and
 * answers null, which is the same answer a seed whose `raised_under_cover` is
 * absent gets: null here means "this planting does not say", never "it says no".
 *
 * **Nothing is inferred.** `plantings.raised_under_cover` is the gardener's own
 * answer, put there by the route question both flows that create a planting ask,
 * and an absent one is a question nobody has answered rather than a false. What
 * a rule may do with that silence is the rule's own judgement and is not made
 * here; see `sowingRouteFor` in `generate.ts`.
 *
 * @param planting - The planting as it stands.
 * @returns The route it records, or null.
 */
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

/**
 * Why the product could not plan one of the three.
 *
 * The three that come off a sowing way are `WayBlocked`'s own, restated rather
 * than widened, so the reason a gardener reads and the reason the shortlist
 * filtered on are one judgement. The other three are this module's, because each
 * is about a route rather than about one window.
 */
export type RouteBlocked =
  | WayBlocked
  /**
   * The record does not name this way of starting the crop at all.
   *
   * `sowing.propagation_methods` is where that is stated, and it is a curated
   * claim rather than a gap: a beetroot is sown where it will grow because its
   * root does not survive being moved, and the record saying so is the record
   * being right. It is told apart from `figures_are_missing`, which is the
   * record naming a way and then marking a figure behind it low, because the two
   * are different sentences to a gardener: one says this is not how the crop is
   * grown, and the other says the product does not know enough to say.
   */
  | 'not_a_way_this_crop_starts'
  /** Every window this route had this year has closed. */
  | 'window_has_shut'
  /**
   * The record publishes neither the day the plants go out nor the run they do
   * first, so the job that brings them home could not be dated.
   *
   * `canBeBoughtAsPlants` is that judgement and it is the record's rather than
   * the calendar's; fourteen of the thirty-five curated records answer no.
   */
  | 'no_plants_to_buy';

/** One of the three ways, and what became of it here this year. */
export interface RouteOffer {
  readonly route: StartingRoute;
  /** Why the product could not plan it, or null where it could. */
  readonly blocked: RouteBlocked | null;
  /**
   * The day it opens, or null where it is open today or no calendar dates it.
   *
   * Null on `bought_plants` always: the day plants are wanted is counted back
   * from the hardening-off run by the acquisition family, and restating it here
   * would be a second dating of one job.
   */
  readonly opens: Date | null;
  /** The last day it is taken this year, or null where no calendar dates it. */
  readonly closes: Date | null;
  /**
   * Whether the ground is warm enough today for the seed this route puts in it,
   * or null where nothing answers.
   *
   * The one thing the forecast decides, and it decides it for `where_it_grows`
   * alone: `sowDirectHold` holds a direct sowing where today's soil is under the
   * record's `soil_temp_germination_min_c`, so a window can be open on a bed the
   * seed will not go into. Cantaloupe and watermelon are the worked example that
   * AGENTS.md already carries: both have a three-day outdoor window, and the
   * archived soil sits near 10 C against the 18.3 C both records publish, so the
   * route is open and held on every one of those three days.
   *
   * Null covers three honest silences: a bench under cover and a bought plant
   * are not measured against the ground at all, a record that publishes no
   * germination minimum has nothing to be under, and a day the forecast does not
   * cover was never read. All three draw nothing, which is the answer a crop
   * field marked low confidence already gets.
   */
  readonly warmEnoughToday: boolean | null;
}

/**
 * Why the product would take the route it recommends.
 *
 * A closed set of facts with named figures rather than a sentence, for the
 * reason `packages/domain/src/held.ts` is one: the words belong to the app,
 * where the design system's caps and the gardener's own units are, and the
 * engine states what it found.
 */
export type RouteReason =
  /**
   * Both seed routes can be planned and this one is reached first.
   *
   * `on` is the day the recommended route can be started and `instead` is the
   * day the other one could, so the app can say both without counting again.
   */
  | { readonly kind: 'it_starts_sooner'; readonly on: Date; readonly instead: Date }
  /**
   * Both seed routes start on the same day, so what separates them is the work.
   *
   * Sowing where it will grow is one act; the tray is a sowing, a fortnight of
   * hardening off and a planting out, so the shorter road wins where the
   * calendar says nothing.
   */
  | { readonly kind: 'fewer_steps' }
  /** One sowing can be planned, and a sowing is what the record states. */
  | { readonly kind: 'it_is_how_this_crop_is_sown' }
  /**
   * No sowing of this crop is taken here again this year, so plants are the way
   * in.
   *
   * `on` is the day the last of them shut where a calendar dated one, and null
   * where every sowing was out of reach for a reason with no date on it.
   */
  | { readonly kind: 'no_sowing_left'; readonly on: Date | null };

/** What the product can do about starting one crop in one place today. */
export interface StartingRoutes {
  /** All three, in `STARTING_ROUTES` order, whether or not each can be planned. */
  readonly offers: readonly RouteOffer[];
  /** The one the product would take, or null where it can plan none of them. */
  readonly recommended: StartingRoute | null;
  /** Why, and null only where there is no recommendation to explain. */
  readonly because: RouteReason | null;
}

/** What a route judgement is made from. */
export interface StartingInput {
  readonly crop: CropRecord;
  /** The cell for the place, after the terrain guard. */
  readonly climate: ClimateCell;
  /** The day being asked about. */
  readonly at: Date;
  /**
   * What the space is exposed to.
   *
   * The whole of what the place decides, for the reason `sowingWaysFor` gives:
   * onboarding offers a windowsill tray to an indoor space alone, so no space a
   * gardener can build makes the exposure and the container disagree about
   * whether seed could go straight into it.
   */
  readonly exposure: Exposure;
  /**
   * Today's soil temperature in degrees Celsius where the seed would go, or null
   * where the forecast does not cover this day.
   *
   * Null stands aside rather than refusing, which is what `sowDirectHold`
   * already does with it: a plan reaches past the forecast horizon, and there is
   * no correction to make on a day nothing was measured.
   */
  readonly soilTemperatureC: number | null;
}

/** One route's windows, gathered from the ways the record states for it. */
interface RouteWindows {
  /** Whether the record states this route at all. */
  readonly stated: boolean;
  /** Why every stated way is unplannable, or null where one is fine. */
  readonly blocked: RouteBlocked | null;
  readonly opens: Date | null;
  readonly closes: Date | null;
}

/** The earliest of these instants, or null where there are none. */
function earliest(days: readonly Date[]): Date | null {
  return days.length === 0 ? null : new Date(Math.min(...days.map((day) => day.getTime())));
}

/** The latest of these instants, or null where there are none. */
function latest(days: readonly Date[]): Date | null {
  return days.length === 0 ? null : new Date(Math.max(...days.map((day) => day.getTime())));
}

/**
 * What one seed route amounts to, out of the ways the record states for it.
 *
 * A route is one or more windows: sowing under cover has exactly one a year, and
 * sowing where it will grow has the curated spring band and the late window
 * counted back from the frost. So the route is open where any of its ways is,
 * and it is blocked where every one of them is.
 *
 * The block reported is the first way's, which is the record's own order. Every
 * way of one route in one space is blocked for the same reason in practice,
 * because `blockedHere` asks the exposure and `silencingField` asks the record
 * and neither varies between two windows of one route; where they somehow did,
 * the first is the honest one to name rather than a joined sentence.
 *
 * @param ways - Every way the record states, with what became of each.
 * @param underCover - Which route is being gathered.
 * @param at - The day being asked about.
 * @returns The route's windows.
 */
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
    // Null where one of them is already open, which is the reading
    // `SowingOutlook.available` takes as well: the day is what a gardener is
    // waiting for, and a route open today has nothing to wait for.
    opens: opens !== null && opens.getTime() > at.getTime() ? opens : null,
    closes: latest(ahead.map((way) => way.closes)),
  };
}

/**
 * Whether the ground is warm enough today for this crop's seed.
 *
 * The same two facts `sowDirectHold` reads, in the same order, so the
 * recommendation and the hold cannot disagree about one bed on one morning.
 *
 * @param crop - The curated record.
 * @param soil - Today's soil temperature, or null where nothing was measured.
 * @returns Null where either side is unmeasured, and the comparison otherwise.
 */
function warmEnoughForSeed(crop: CropRecord, soil: number | null): boolean | null {
  const minimum = crop.sowing.soil_temp_germination_min_c;
  if (soil === null || minimum === undefined) return null;
  return soil >= minimum;
}

/** The offer for one seed route, built from its windows. */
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

/**
 * The route a gardener can buy the plants for, or the reason they cannot.
 *
 * No calendar of its own: `plantNeedFor` in `acquire.ts` dates the job that
 * brings plants home backwards from the day the hardening-off run opens, and
 * naming a day here would be a second dating of one job. No soil reading either,
 * because a bought plant goes out through `transplant`, which reads the frost
 * rather than the ground.
 *
 * @param crop - The curated record.
 * @returns The offer.
 */
function boughtPlantsOffer(crop: CropRecord): RouteOffer {
  return {
    route: 'bought_plants',
    blocked: canBeBoughtAsPlants(crop) ? null : 'no_plants_to_buy',
    opens: null,
    closes: null,
    warmEnoughToday: null,
  };
}

/** The day one plannable route can be started on, which is today where it is open. */
function startsOn(offer: RouteOffer, at: Date): Date {
  return offer.opens ?? at;
}

/**
 * Which of the two seed routes the product takes where the calendar separates
 * them not at all.
 *
 * Sowing where it will grow is one act; the tray is a sowing, a fortnight of
 * hardening off and a planting out. So the shorter road wins wherever the two
 * start on the same day.
 *
 * **One constant rather than two spellings of one rule.** Two readers ask it,
 * and they have to give one answer: `betweenTheSeedRoutes` asks it of two routes
 * whose windows open on the same day, and `insistedRouteFor` asks it of two the
 * gardener chose after both had shut, whose insisted runs open on the same day
 * by construction.
 */
const THE_SHORTER_ROAD: SeedRoute = 'where_it_grows';

/** Which of the two seed routes wins, and why, when both can be planned. */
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

/** The day the last sowing of this crop shut, or null where none is dated. */
function lastSowingDay(offers: readonly RouteOffer[]): Date | null {
  // Mapped and filtered in one pass, so the day is narrowed rather than cast.
  return latest(
    offers.flatMap((offer) =>
      offer.blocked === 'window_has_shut' && offer.closes !== null ? [offer.closes] : [],
    ),
  );
}

/** Which route the product would take, out of the ones it can plan. */
function adviseOn(
  at: Date,
  offers: readonly RouteOffer[],
): Pick<StartingRoutes, 'recommended' | 'because'> {
  const open = offers.filter((offer) => offer.blocked === null);
  const seeds = open.filter((offer) => isSeedRoute(offer.route));

  if (seeds.length === 0) {
    // Buying is the way in when the sowing is out of reach, which is the reading
    // `sourceForPick` already took: the record states seed, and a tray somebody
    // else raised is what is left once every way of sowing one has closed.
    if (open.length === 0) return { recommended: null, because: null };
    return {
      recommended: 'bought_plants',
      because: { kind: 'no_sowing_left', on: lastSowingDay(offers) },
    };
  }

  const underCover = seeds.find((offer) => offer.route === 'under_cover');
  const inTheBed = seeds.find((offer) => offer.route === 'where_it_grows');
  if (underCover === undefined || inTheBed === undefined) {
    // One sowing, and buying beside it is not a competitor for it: the record
    // states the seed, and the gardener may still choose to buy.
    return {
      recommended: seeds[0]?.route ?? null,
      because: { kind: 'it_is_how_this_crop_is_sown' },
    };
  }
  const chosen = betweenTheSeedRoutes(at, underCover, inTheBed);
  return { recommended: chosen.route, because: chosen.because };
}

/**
 * What the product can do about starting this crop in this place today, and
 * which of it it would do.
 *
 * @param input - The record, the cell, the day, the place and today's soil.
 * @returns All three routes with what became of each, and the recommendation.
 */
export function startingRoutesFor(input: StartingInput): StartingRoutes {
  const { crop, climate, at, exposure, soilTemperatureC } = input;
  const ways = sowingWaysFor(crop, climate, at, exposure);
  const offers: readonly RouteOffer[] = [
    seedOffer('under_cover', windowsOf(ways, true, at), null),
    seedOffer(
      'where_it_grows',
      windowsOf(ways, false, at),
      warmEnoughForSeed(crop, soilTemperatureC),
    ),
    boughtPlantsOffer(crop),
  ];
  return { offers, ...adviseOn(at, offers) };
}

/**
 * How many of the three the gardener could really choose between.
 *
 * The one thing a caller asks before deciding whether to put the question at
 * all: a crop with one plannable route has nothing to settle, and a screen
 * asking about it would be the product asking a question it has already
 * answered.
 *
 * @param routes - The judgement.
 * @returns How many routes can be planned.
 */
export function plannableRouteCount(routes: StartingRoutes): number {
  return routes.offers.filter((offer) => offer.blocked === null).length;
}

/**
 * The route a crop chosen after every sowing of it had shut is started on, or
 * null where choosing it anyway buys no sowing at all.
 *
 * **A press that is honoured has to produce a plan.** `insisted.ts` is the other
 * half of that rule: a crop chosen after the last window for it shut is offered
 * its sowing from the day it was chosen, and `grow-anyway.ts` refuses the press
 * outright in the two cases where no plan could exist. A pick that is neither
 * refused nor planned is the sweet pepper failure of before 21 August 2026, two
 * cards telling a gardener to buy seed and then two hundred days of silence, and
 * `CAN_BE_OVERRULED` records it as the reason those two refusals are refusals.
 *
 * **The judgement recommends nothing here, and that is the gap this closes.**
 * `adviseOn` speaks for the ordinary calendar and knows nothing of the escape
 * hatch, so a pick every window has shut for comes back with no recommendation,
 * `routesAfterPicks` records no answer, and `plantings.raised_under_cover` is
 * left absent. `sowingRouteFor` in `generate.ts` will not choose between two
 * standing routes on a planting that says nothing, and it is right not to: which
 * of them a gardener is on is the one thing only they know. So the answer has to
 * be settled where the pick is made, on the day it is made, with the place and
 * the record both in hand.
 *
 * **Nothing here is invented, and the set is what makes that true.** A route is
 * taken only where its own offer is blocked by `window_has_shut`, which is
 * `windowsOf`'s answer for a route this record states, this place can take and no
 * curated figure silenced, whose every window is behind the gardener. That is
 * exactly the set `insistedSowWindow` and `insistedIndoorSowWindow` will build a
 * run from. A route the record does not state, a place that holds no final
 * position and a figure marked low each answer something else, and each answers
 * it here as silence.
 *
 * **Where both are shut the calendar separates them not at all.** Both insisted
 * runs open on `plantings.stage_entered_on`, the day the gardener chose the crop,
 * so there is no sooner and no later to read: `THE_SHORTER_ROAD` is the same
 * answer `betweenTheSeedRoutes` gives two routes that open on one day, and it is
 * read from the one constant rather than decided again.
 *
 * @param routes - What the product can do about starting this crop here today.
 * @returns The route, or null.
 */
export function insistedRouteFor(routes: StartingRoutes): SeedRoute | null {
  const onlyTheCalendarShutIt = SEED_ROUTES.filter(
    (route) => offerFor(routes, route).blocked === 'window_has_shut',
  );
  if (onlyTheCalendarShutIt.length === 0) return null;
  return onlyTheCalendarShutIt.includes(THE_SHORTER_ROAD)
    ? THE_SHORTER_ROAD
    : (onlyTheCalendarShutIt[0] ?? null);
}

/**
 * One route out of a judgement, by name.
 *
 * Every offer is present in every judgement, so this always finds one; the
 * fallback is a total function's price rather than a state anything reaches.
 *
 * @param routes - The judgement.
 * @param route - Which of the three.
 * @returns That route's offer.
 */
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
