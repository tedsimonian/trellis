import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  containerFactsOf,
  containerSuitsCrop,
  plantCountFor,
  type StartingRoute,
} from '@trellis/task-engine';
import {
  CONTAINER_KIND_NAMES,
  uniformContainerKind,
  type ClimateCell,
  type Container,
  type GardenSpace,
  type Planting,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';

import type { StartingAnswer } from '../onboarding/answers';
import { lengthIn } from '../onboarding/bands';
import {
  shortlistFor,
  type Shortlist,
  type SpaceFacts,
  type Struggle,
} from '../onboarding/shortlist';
import { routeFor } from '../onboarding/route';
import { raisedUnderCoverField, sourceForPick, startingStageFor } from '../onboarding/space';

import { nothingWillHoldLine, THE_LIST_MOVED } from './copy';

/**
 * Putting a plant in a space the gardener already has.
 *
 * `scenario-add-planting.html` is the flow, and the whole of it is one question:
 * which crop. Seven of the eight questions adding a space asks are already
 * answered by the space itself, and the eighth, what to call it, is not asked
 * because a planting is told apart by its crop. So this module answers the three
 * things the flow works out rather than asks: which crops to offer, which
 * container each one goes in, and whether the gardener is holding a seed or a
 * plant somebody else raised.
 *
 * Pure, and it draws nothing. The narrowing itself is `onboarding/shortlist.ts`
 * unchanged, because the card says outright that the screen is setting up's own
 * shortlist "computed for a bed that already has plants in it part way through a
 * season". Two narrowing rules would let the shortlist and the list behind its
 * escape route disagree about why a crop was left off.
 *
 * **This flow states nothing about how full a bed already is.** The captain
 * settled it on 18 August 2026: how much room a bed has left is not a figure
 * this product can read, so no refusal is built on one and none is pending. A
 * bed that offers nothing still says so, through the shortlist's own two
 * silences: a catalogue that suits nothing here, and a year that has run down.
 * Both are drawn. `containerForCrop` below is where the same rule bites.
 */

/**
 * How the flow chooses between two containers that both suit a crop.
 *
 * The card asks for the one with the most room left. Both halves of that figure
 * can now be read: `bedGrowingAreaCm2` gives the ground a bed offers, because a
 * bed's `volume_l` is its length by its width by its depth, and `plantCountFor`
 * gives what one plant takes out of it from the crop's own published standing
 * spacing. `suitability.container_volume_min_l` is still not the second figure,
 * whatever its name suggests: it is the smallest container the crop can be grown
 * in rather than the room one plant takes up in a shared bed, so reading it as an
 * occupancy would let a gardener put a hundred lettuces in one raised bed.
 *
 * The ranking is deliberately left as it was all the same: the container standing
 * the fewest plants, and the largest of those where two are level. A count of
 * plants is what "emptier" means to a gardener looking at two beds, and it needs
 * neither an area nor a spacing to be true of a pot. Ranking on free ground
 * instead would silently prefer the bed with the roomier crop in it, which is a
 * product decision rather than a correction and belongs with the space settings
 * surface that is being drawn separately.
 *
 * It still states nothing to anybody, and that is the line it keeps: choosing the
 * emptier bed is a behaviour, and telling a gardener how much of one is free
 * would be a claim the space settings surface has not been drawn to make.
 *
 * @param space - The space the plant is going into.
 * @param crop - The curated record for the crop.
 * @returns The container it goes in, or null where nothing in the space suits it.
 */
export function containerForCrop(space: GardenSpace, crop: CropRecord): Container | null {
  const suited = space.containers.filter((container) =>
    containerSuitsCrop(crop, containerFactsOf(container)),
  );
  const ranked = [...suited].sort((a, b) => roomOrder(space, a, b));
  return ranked[0] ?? null;
}

/** The emptier container first, then the larger, then the gardener's own order. */
function roomOrder(space: GardenSpace, a: Container, b: Container): number {
  const standing = plantsIn(space, a) - plantsIn(space, b);
  if (standing !== 0) return standing;
  return heldBy(b) - heldBy(a);
}

/** How many plants stand in one container, counted off the plantings themselves. */
function plantsIn(space: GardenSpace, container: Container): number {
  return space.plantings
    .filter((planting) => planting.container_id === container.id)
    .reduce((total, planting) => total + planting.quantity, 0);
}

/** How much this container holds altogether, or nothing where no figure says. */
function heldBy(container: Container): number {
  return (container.volume_l ?? 0) * container.quantity;
}

/**
 * What the containers in this space are called, in the gardener's own words.
 *
 * The one name where every container is the same kind, which is every space
 * onboarding builds. Where they differ the deepest one's name is used, and the
 * sentence it goes in stays true either way: it is only ever written when no
 * container in the space suits the crop, so naming any one of them states
 * something true, and the deepest is the one the gardener would have reached
 * for. The design system publishes no phrase for "none of the containers you
 * have", and coining one here would be a one-off the system never wrote.
 *
 * **That sentence is drawn, which is what makes the crop behind it pickable.**
 * It is the reason on a `wrong_container` row, the escape route draws those
 * rows, and every row it draws there carries the control that says yes anyway.
 * `plantingsFor` at the foot of this file is where such a pick lands.
 *
 * **Where the gardener chose a container, that container is what is named.**
 * The sentence is drawn on a row of a list narrowed to that one container, so
 * naming the bed's own mixture would answer a refusal about a pot with the word
 * for a bed.
 *
 * @param space - The space.
 * @param container - The container the gardener chose, or null where the flow
 *        chooses for itself.
 * @returns The name, with the article the sentence needs.
 */
export function containerNameFor(space: GardenSpace, container: Container | null = null): string {
  if (container !== null) return CONTAINER_KIND_NAMES[container.kind];
  const only = uniformContainerKind(space.containers);
  if (only !== null) return CONTAINER_KIND_NAMES[only];
  const deepest = [...space.containers].sort((a, b) => b.depth_cm - a.depth_cm)[0];
  return CONTAINER_KIND_NAMES[deepest?.kind ?? 'pot'];
}

/**
 * The space as the narrowing sees it, read off the space rather than answered.
 *
 * `garden-plot.html`'s own table with a third column, which is the card's whole
 * argument for one question: where the gardener grows, what is in the space, and
 * which way it faces were all answered when the space was described, and asking
 * again "would be asking a gardener to restate an answer they can see two rows
 * down".
 *
 * **A chosen container narrows the facts to that one container.** A gardener
 * who opened this flow from a container's own screen has already said where the
 * plant is going, so offering a crop the rest of the bed could hold and this
 * container cannot would be the product recommending something it is about to
 * refuse. Every other fact stays the bed's, because a container has no exposure,
 * no sun and no climate of its own.
 *
 * @param space - The space the plant is going into.
 * @param climate - The cell the season was planned against, after the guard.
 * @param today - The day the question is being asked on.
 * @param container - The container the gardener chose, or null where the flow
 *        chooses for itself.
 * @returns The facts.
 */
export function factsForSpace(
  space: GardenSpace,
  climate: ClimateCell,
  today: Date,
  container: Container | null = null,
): SpaceFacts {
  return {
    exposure: space.exposure,
    containers: (container === null ? space.containers : [container]).map(containerFactsOf),
    sunHours: space.sun_hours_estimate,
    climate,
    today,
  };
}

/** Everything the shortlist for an existing space is made from. */
export interface SpaceShortlistInput {
  readonly space: GardenSpace;
  /** Every curated crop, in whatever order the catalogue holds them. */
  readonly catalogue: readonly CropRecord[];
  /** The cell the season was planned against, after the terrain guard. */
  readonly climate: ClimateCell;
  /** The band the gardener said their week holds, which sets the list's length. */
  readonly timeBudget: WeeklyTimeBudget;
  /** The gardener's own units, which every figure in a reason is written in. */
  readonly units: UnitPreferences;
  /** The day the question is being asked on. */
  readonly today: Date;
  /**
   * The container the gardener chose, or nothing where the flow chooses.
   *
   * Present where the flow was opened from a container's own screen, which is
   * the door the captain asked for on 11 September 2026: "then be able to add
   * plants to that container". It narrows the list to what that one container
   * can hold; see `factsForSpace`.
   */
  readonly container?: Container | null;
}

/**
 * The shortlist for a space that already has plants in it.
 *
 * Four things about the answer differ from step 4 of adding a space and none of
 * them is in this call: the list is shorter because the closed windows moved
 * crops behind the escape route, the line names a place rather than the answers
 * just given, what is already growing is carried onto the screen, and the month
 * is this month. All four fall out of the facts, which is the card's own point:
 * "The component is identical and four things about the answer are not."
 *
 * The bed's own stored answer is read here and nowhere else in the product.
 * Setting up stopped asking what a bed is for on 5 September 2026 and passes a
 * literal `trying_it`, so this flow is the one caller that can narrow the list
 * on a purpose, which is what the row on the bed's own settings is answered
 * for. A space with no stated answer is offered everything, which is what
 * `?? 'trying_it'` means: it is a real answer rather than the absence of one,
 * and a bed written before the question existed has genuinely not answered it.
 *
 * **A chosen container makes a fifth difference**, and it is the only one that
 * is in this call: the list is narrowed to what that one container can hold, so
 * a crop the bed's deepest bed would take and this pot would not is drawn as a
 * struggle rather than as a recommendation. `factsForSpace` is where that
 * narrowing is made and argued for.
 *
 * @param input - The space, the catalogue, the cell, the week, the units, the
 *        day and the container the gardener chose where they chose one.
 * @returns Every curated crop, sorted into the groups the design system draws.
 */
export function shortlistForSpace(input: SpaceShortlistInput): Shortlist {
  const container = input.container ?? null;
  return shortlistFor({
    catalogue: input.catalogue,
    facts: factsForSpace(input.space, input.climate, input.today, container),
    purpose: input.space.purpose ?? 'trying_it',
    timeBudget: input.timeBudget,
    depthOf: (centimetres) => lengthIn(centimetres, input.units),
    containerName: containerNameFor(input.space, container),
  });
}

/** Everything one new planting is built from. */
export interface NewPlantingInput {
  readonly space: GardenSpace;
  readonly crop: CropRecord;
  /** How the crop does not fit this space, or null where it does. */
  readonly struggle: Struggle | null;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
  /**
   * How many other plants this same act is putting into the same container.
   *
   * Nought where one crop is being planted on its own, which is what a caller
   * with one tick passes. It exists because the count is derived from the ground
   * the container offers, and a bed cannot give the whole of that ground to each
   * of three crops planted in one press: `plantingsFor` counts the ticks landing
   * in each container and hands each planting the rest of them, so three crops
   * into one bed take a third of it each rather than three beds' worth between
   * them. The plants already standing in the container are counted here too, off
   * the space itself.
   */
  readonly othersArriving?: number;
  /**
   * How the gardener said this crop is started, or nothing where nothing asked.
   *
   * `route.ts` only ever offers a route the product could plan, so an answer of
   * `bought_plants` has already passed `canBeBoughtAsPlants` and needs no second
   * guard here.
   */
  readonly route?: StartingRoute | null;
  /**
   * The container the gardener chose, or nothing where the flow chooses.
   *
   * A chosen container is used whatever the crop's own record says about it,
   * which is the one place this flow does not consult `containerSuitsCrop`. The
   * gardener chose the container and then chose the crop knowing what the row
   * said about the pairing, and the standing rule is that the product may say a
   * plant is a poor fit and must still let them plant it. Where nothing is
   * chosen, `containerForCrop` picks as it always has.
   */
  readonly container?: Container | null;
}

/**
 * One planting, as the gardener's own copy of their garden holds it.
 *
 * Chosen and not yet in the ground, which is what `planned` says. How many
 * plants it holds is derived rather than started at one: `plantCountFor` reads
 * the ground the chosen container offers and the crop's own published standing
 * spacing, and the share it takes is this plant beside whatever else stands in
 * that container and whatever else is arriving with it. The count is still
 * corrected afterwards on the plant's own screen, with the counted field.
 *
 * How it is started is the gardener's own answer where they were asked one, and
 * the reading `sourceForPick` has always made where nothing asked. Both flows
 * that create a planting go through that one function, so setting up and adding
 * a plant later write the same two columns from the same press.
 *
 * @param input - The space, the crop, how it struggles, today and what else is arriving.
 * @returns The planting, or null where nothing in the space could hold it.
 */
export function plantingFor(input: NewPlantingInput): Planting | null {
  const container = input.container ?? containerForCrop(input.space, input.crop);
  if (container === null) return null;
  const route = input.route ?? null;
  const source = sourceForPick(input.crop, input.struggle, route);
  const standing = input.space.plantings.filter(
    (planting) => planting.container_id === container.id,
  ).length;
  return {
    id: `${input.space.id}-${input.crop.slug}-${input.today}`,
    container_id: container.id,
    crop_slug: input.crop.slug,
    quantity: plantCountFor({
      container,
      crop: input.crop,
      sharing: standing + (input.othersArriving ?? 0) + 1,
    }),
    source,
    status: 'planned',
    current_stage_key: startingStageFor(source),
    stage_entered_on: input.today,
    hardening_off_days_done: 0,
    planting_year_index: 1,
    supply_marks: [],
    // Nothing has been done to a plant nobody has planted yet, which is the
    // whole of what this field says about it. See `season/once.ts`.
    jobs_done: [],
    // Nobody has been out for it, so the empty-handed run has not begun. See
    // `empty_handed_pickings` in the domain: nought is what a plant nobody has
    // picked from carries, and it is not the same as a plant that has stopped.
    empty_handed_pickings: 0,
    ...raisedUnderCoverField(input.crop, source, route),
  };
}

/**
 * A tick that came to no plant, because nothing in the space could hold the crop.
 *
 * `containerForCrop` answers null where `containerSuitsCrop` refuses every
 * container the bed holds, on the two curated gates, which are the kind of
 * container and how deep it is. It is a fact about the bed rather than about the
 * moment, so it reads the same in a minute and the same tomorrow.
 *
 * The reason is the shortlist row's own, carried rather than written again: it
 * is the sentence the gardener read on the row they ticked, and a second sentence
 * about the same crop is a second place for the two to disagree about it.
 */
export interface NowhereToGo {
  readonly kind: 'nothing_holds_it';
  /** The crop, so a caller can name it without a second lookup. */
  readonly crop: CropRecord;
  /** Why, in the words the row already said it in. */
  readonly reason: string;
}

/**
 * A tick naming a crop the narrowing no longer holds at all.
 *
 * The picks and the narrowing are two readings taken at two moments, and the
 * second is taken again when the phone's own calendar turns over, so a crop
 * whose last sowing window shut overnight leaves all three lists under a tick
 * that is still standing. Narrow, and real: `speakableIn` is what drops it.
 */
export interface NotOnAnyList {
  readonly kind: 'not_on_any_list';
  /** What was ticked, which is all that is known about it. */
  readonly slug: string;
}

/** A tick that came to no plant, and which of the two reasons it was. */
export type DroppedPick = NowhereToGo | NotOnAnyList;

/** What the gardener's ticks come to: the plants, and the records behind them. */
export interface ChosenPlants {
  /** One planting per crop ticked, in the order they ticked them. */
  readonly plantings: readonly Planting[];
  /**
   * The curated record behind every one of them, keyed by slug.
   *
   * Carried out of the same walk rather than looked up again, because the season
   * needs both halves and a second lookup is a second chance for the two to
   * disagree about which record a slug means.
   */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /**
   * Every tick that came to no plant, in the order they were ticked.
   *
   * Empty on every ordinary press, which is what makes it worth carrying: the
   * flow used to drop a tick and say nothing about which one or why, so the one
   * surface that could tell the gardener anything said the sentence for a write
   * the network dropped. `whyNothingWasPlanted` is what turns this into that
   * sentence.
   */
  readonly dropped: readonly DroppedPick[];
}

/** Everything the gardener's ticks are turned into plants from. */
export interface ChosenPlantsInput {
  /** The space the plants are going into. */
  readonly space: GardenSpace;
  /** The slugs the gardener ticked, in the order they ticked them. */
  readonly picks: readonly string[];
  /** The narrowing, which says how each crop struggles. */
  readonly shortlist: Shortlist;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
  /** How the gardener said each crop is started, where they were asked. */
  readonly routes?: readonly StartingAnswer[];
  /**
   * The container the gardener chose, or nothing where the flow chooses.
   *
   * One container for every tick rather than one per tick, because the flow is
   * opened from one container's own screen and the question it asks is which
   * crops go in *this* one.
   */
  readonly container?: Container | null;
}

/**
 * Every planting the gardener's ticks come to, in the order they ticked them.
 *
 * A crop the space cannot hold is left out rather than planted somewhere it does
 * not fit.
 *
 * **The gardener can reach it, and this file said the opposite here until 20
 * August 2026.** `containerNameFor` above is the answer: it writes the name that
 * goes in the refusal drawn for exactly this crop, that refusal is a row of the
 * escape route's "will struggle here" group, and every row of that group carries
 * the control that says yes anyway. It is not confined to the two container
 * refusals either, because `struggleFor` answers with the first thing it finds,
 * so a crop that runs past the season and has no container suited to it is drawn
 * with the season sentence and is dropped here all the same.
 *
 * Dropped rather than thrown, because a control that greys out and says nothing
 * is worse than a garden with one fewer plant in it. Where it was the only tick
 * `useAddPlanting` has nothing to plant and says so; where it was one tick of
 * several the plant simply does not arrive, and nothing is said. Closing that
 * last gap is a product decision rather than a correction: onboarding plants the
 * same crop in the one container it is describing, so the two flows would have
 * to be told apart before the control could be taken off the row.
 *
 * **A chosen container is never refused**, so a flow opened from a container's
 * own screen drops nothing at all: the gardener said where the plant goes, the
 * list they chose from was narrowed to that container, and a row the container
 * cannot hold still carries the control that says yes anyway. That is the same
 * rule `grow-anyway.ts` keeps at the other end of the season, and it is why the
 * silence above is only ever the space-wide flow's.
 *
 * @param input - The space, the ticks, the narrowing, the day, the routes and
 *        the container the gardener chose where they chose one.
 * @returns The plantings and the records behind them.
 */
export function plantingsFor(input: ChosenPlantsInput): ChosenPlants {
  const { space, picks, shortlist, today } = input;
  const rows = new Map(
    [...shortlist.offered, ...shortlist.fits, ...shortlist.struggles].map((row) => [
      row.crop.slug,
      row,
    ]),
  );
  const dropped: DroppedPick[] = [];
  const chosen = picks.flatMap((slug) => {
    const row = rows.get(slug);
    if (row === undefined) {
      dropped.push({ kind: 'not_on_any_list', slug });
      return [];
    }
    const into = input.container ?? containerForCrop(space, row.crop);
    if (into === null) {
      dropped.push({ kind: 'nothing_holds_it', crop: row.crop, reason: row.reason });
      return [];
    }
    return [{ row, container: into }];
  });
  // How many of this act's own ticks land in each container, so each planting
  // takes a share of the ground rather than the whole of it. Counted before any
  // planting is built, because a first tick that took the whole bed and a second
  // that took half of it would be two answers to one question.
  const arriving = new Map<string, number>();
  for (const { container } of chosen) {
    arriving.set(container.id, (arriving.get(container.id) ?? 0) + 1);
  }

  const plantings: Planting[] = [];
  const crops = new Map<string, CropRecord>();
  for (const { row, container } of chosen) {
    const planting = plantingFor({
      space,
      crop: row.crop,
      struggle: row.struggle,
      today,
      container,
      othersArriving: (arriving.get(container.id) ?? 1) - 1,
      route: routeFor(input.routes ?? [], row.crop.slug),
    });
    // Never taken, because the container this planting goes in was resolved
    // above and `plantingFor` refuses nothing else. It is the narrowing rather
    // than a third way for a tick to be dropped, so nothing is recorded here.
    if (planting === null) continue;
    plantings.push(planting);
    crops.set(row.crop.slug, row.crop);
  }
  return { plantings, crops, dropped };
}

/**
 * The row's own words, where exactly one tick was refused.
 *
 * Null for every other count, because a sentence carrying one crop's reason
 * after naming three of them would be saying something true of one of the three.
 *
 * @param nowhere - The ticks the bed could not hold.
 * @returns The reason, or null.
 */
function soleReason(nowhere: readonly NowhereToGo[]): string | null {
  const [only] = nowhere;
  if (nowhere.length !== 1 || only === undefined) return null;
  return only.reason;
}

/**
 * Why nothing at all was planted, in the words the gardener reads.
 *
 * Asked only where `plantingsFor` came back with no plantings, which is every
 * tick refused: a press that planted something says nothing about the ticks it
 * dropped, and that silence is an open product decision rather than a defect
 * this answers. See `plantingsFor` above.
 *
 * The two reasons are two sentences, and the bed's own is the one that speaks
 * where both are present: a tick nothing will hold is a fact about the garden
 * the gardener can act on, and a tick that left the list is the product asking
 * to be told again. Naming both would be two answers to one question.
 *
 * @param dropped - Every tick that came to no plant.
 * @returns The sentence under the failure card's own heading.
 */
export function whyNothingWasPlanted(dropped: readonly DroppedPick[]): string {
  const nowhere = dropped.flatMap((pick) => (pick.kind === 'nothing_holds_it' ? [pick] : []));
  if (nowhere.length === 0) return THE_LIST_MOVED;
  return nothingWillHoldLine(
    nowhere.map((pick) => pick.crop.common_name),
    soleReason(nowhere),
  );
}
