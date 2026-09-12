import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  capacityFor,
  containerFactsOf,
  containerSuitsCrop,
  plantCountFor,
  type CapacityBasis,
  type StartingRoute,
} from '@trellis/task-engine';
import {
  CONTAINER_KIND_NAMES,
  minutesAWeekOf,
  uniformContainerKind,
  type ClimateCell,
  type Container,
  type GardenSpace,
  type Planting,
  type SpacePurpose,
  type TimeInvestment,
  type UnitPreferences,
} from '@trellis/domain';

import type { StartingAnswer } from '../onboarding/answers';
import { lengthIn } from '../onboarding/bands';
import {
  shortlistFor,
  type Shortlist,
  type ShortlistRow,
  type SpaceFacts,
  type Struggle,
} from '../onboarding/shortlist';
import { routeFor } from '../onboarding/route';
import { raisedUnderCoverField, sourceForPick, startingStageFor } from '../onboarding/space';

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
 * What every list in this product is narrowed by, which is nothing.
 *
 * `trying_it` excludes no category and puts the easiest crop first, so passing
 * it is the shortlist being asked for all of itself. It is a named constant
 * rather than the literal at the call site because it is a decision on the
 * record with a date and a reason on it, in the shape `PLANS_ARE_IN_FORCE`
 * already takes: the captain ruled on 11 September 2026 that what a bed is for
 * may not narrow it after the bed exists, and the day the product wants to ask
 * the question again is the day this constant goes rather than the day somebody
 * works out what a bare `'trying_it'` in a call was standing for.
 *
 * `shortlistFor` keeps its own parameter, because the narrowing is the design
 * system's published rule and setting up's own list is drawn from it; what
 * changed is that no surface in the product supplies anything else.
 */
const SHORTLIST_IS_NOT_NARROWED: SpacePurpose = 'trying_it';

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
 * **The crop behind it is pickable, and this is the sentence that says why it
 * will not fit.** It is the reason on a `wrong_container` row, and every card of
 * the catalogue carries the control that says yes anyway, whatever its status.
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
  /** What the gardener said they would give, which sets the list's length. */
  readonly timeInvestment: TimeInvestment;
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
 * **The bed's own stored answer is not read here, and nothing in the product
 * reads it now.** The captain played the space view on 11 September 2026 and
 * ruled the question out after a bed is described: "it is just an initial
 * question asked to help set up the space in the beginning, but does not need
 * to affect the garden after creation as the user can pick any plant they want
 * to grow potentially". Setting up had already stopped asking it on 5 September
 * 2026, so this was the last reader of a column nothing could write any more:
 * a bed described before that day went on being narrowed towards flowers while
 * the bed beside it was offered everything, and no screen anywhere said why.
 * So both callers pass `trying_it`, which excludes no category and puts the
 * easiest crop first, and the gardener narrows the list themselves by choosing
 * off it. `garden_spaces.purpose` stays where it is and no migration goes with
 * the cut, which is the convention the onboarding cut of 5 September set.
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
    purpose: SHORTLIST_IS_NOT_NARROWED,
    // Crossed here, once, because the shortlist reads a figure and the gardener
    // gave three parts. This is the one crossing on this road: the screen, the
    // flow and the route above it all carry what was said.
    minutesAWeek: minutesAWeekOf(input.timeInvestment),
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
 * that container and whatever else is arriving with it. More are still added
 * afterwards, on the `Add more` form the plant's own screen opens. Nothing takes
 * a count back down since 11 September 2026, so a group that was started larger
 * than the gardener meant is removed rather than reduced.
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
   * Every tick this space had nowhere to put, in the order they were ticked.
   *
   * Empty on the ordinary run, which is every tick landing in a container. It is
   * carried rather than inferred by the caller for the reason `crops` is: the
   * walk that placed the ticks is the only thing that knows which of them it
   * could not place, and a caller asking again would be asking a second time
   * whether this bed can hold a crop.
   */
  readonly unplaced: readonly UnplacedPick[];
}

/**
 * Why a crop the gardener ticked is not in the garden.
 *
 * One reason today, and it is a fact about the space rather than about the crop:
 * nothing standing in this bed is a container the crop's own curated record
 * names, or the deepest one that is is too shallow for it. Both of those are
 * `containerSuitsCrop`, which is the shortlist's own gate rather than a second
 * reading of it, so a row that said the bed was wrong and this answer cannot
 * come apart.
 *
 * A union of one rather than a bare string, because the next reason to be found
 * has to be named where the sentence about it is written rather than folded into
 * this one.
 */
export type UnplacedReason = 'no_container_suits';

/** One tick this space could not take, and why it could not. */
export interface UnplacedPick {
  /** The curated record, which is what the sentence about it names. */
  readonly crop: CropRecord;
  readonly reason: UnplacedReason;
}

/** Every row of the narrowing, whichever of its three lists a crop is on. */
function everyRowOf(shortlist: Shortlist): readonly ShortlistRow[] {
  return [...shortlist.offered, ...shortlist.fits, ...shortlist.struggles];
}

/** How many crops already stand in one container, which is the share each takes. */
function cropsIn(space: GardenSpace, container: Container): number {
  return space.plantings.filter((planting) => planting.container_id === container.id).length;
}

/** One tick the space could take, and the container it lands in. */
interface PlacedPick {
  readonly row: ShortlistRow;
  readonly container: Container;
}

/** What a run of ticks comes to: the ones with somewhere to go, and the rest. */
interface PlacedPicks {
  readonly placed: readonly PlacedPick[];
  readonly unplaced: readonly UnplacedPick[];
}

/**
 * Every tick sorted into the ones this space can hold and the ones it cannot.
 *
 * One walk producing both halves, so the count on the control and the sentence
 * above it are read off one answer. Two walks would be two answers to one
 * question, and the gardener can see both at once.
 *
 * **A slug the narrowing never offered is left out of both halves.** It is the
 * one drop here that stays silent, and it stays silent because there is nothing
 * truthful to say: a pick carries a slug alone, so a slug with no row has no
 * curated record behind it and no name a gardener would recognise. It is also
 * unreachable from the screen, because every tick comes off a row of the same
 * narrowing this is asked with.
 *
 * **A container the gardener chose takes every tick, so nothing is unplaced.**
 * They said where the plant goes before they said what it is, the list they
 * chose from was narrowed to that one container, and a row it cannot hold still
 * carries the control that says yes anyway. Refusing here would be the product
 * overruling an answer it asked for, which is the rule `grow-anyway.ts` keeps at
 * the other end of the season. So the sentences above speak for the bed's own
 * flow alone, which is the one that chooses a container per crop and can find
 * none.
 *
 * @param space - The space the plants are going into.
 * @param picks - The slugs the gardener ticked, in the order they ticked them.
 * @param shortlist - The narrowing, which says how each crop struggles.
 * @param chosen - The container the gardener chose, or null where the flow chooses.
 * @returns The ticks with somewhere to go, and the ticks without.
 */
function placePicks(
  space: GardenSpace,
  picks: readonly string[],
  shortlist: Shortlist,
  chosen: Container | null = null,
): PlacedPicks {
  const rows = new Map(everyRowOf(shortlist).map((row) => [row.crop.slug, row]));
  const placed: PlacedPick[] = [];
  const unplaced: UnplacedPick[] = [];
  for (const slug of picks) {
    const row = rows.get(slug);
    if (row === undefined) continue;
    const container = chosen ?? containerForCrop(space, row.crop);
    if (container === null) unplaced.push({ crop: row.crop, reason: 'no_container_suits' });
    else placed.push({ row, container });
  }
  return { placed, unplaced };
}

/**
 * Which of the gardener's ticks this space has nowhere to put, in tick order.
 *
 * Asked while they are still choosing rather than after they have pressed,
 * because a refusal at the door is honest and a refusal after the questions have
 * been answered is not; `entitlement/caps.ts` makes the same argument about a
 * plan that holds no more. It is what the screen's own control counts down from
 * and what the card above it names, so nothing the gardener ticked can be
 * dropped without the screen having said so first.
 *
 * @param space - The space the plants are going into.
 * @param picks - The slugs the gardener ticked, in the order they ticked them.
 * @param shortlist - The narrowing, which says how each crop struggles.
 * @param chosen - The container the gardener chose, or null where the flow chooses.
 * @returns The ticks with nowhere to go, in the order they were ticked.
 */
export function unplacedIn(
  space: GardenSpace,
  picks: readonly string[],
  shortlist: Shortlist,
  chosen: Container | null = null,
): readonly UnplacedPick[] {
  return placePicks(space, picks, shortlist, chosen).unplaced;
}

/**
 * How much room one container has for one crop, as the row states it.
 *
 * The container travels with the figure because the figure is only true of that
 * container: a bed and a bag in one space answer differently for one crop, and a
 * number with no container behind it is a number a gardener cannot check.
 */
export interface CropRoom {
  /**
   * How many plants of this crop the container has room for.
   *
   * The room rather than what will be planted, and the two part in one place:
   * `plantCountFor` floors a new planting at one, so a gardener who adds a crop
   * to a bed with no ground left still gets one plant. That floor is a decision
   * of its own and is left where it is; what this states is the honest room, so
   * a full bed reads as full rather than as room for the one plant the floor
   * would hand out. The product suggests and never gates, so the control beside
   * the figure still adds the crop, and the count is correctable afterwards on
   * the plant's own screen with the counted field.
   */
  readonly count: number;
  /** Which fact that figure was counted from. */
  readonly basis: CapacityBasis;
  /** The container it is the room of. */
  readonly container: Container;
}

/** Everything a run of room readings is made from. */
export interface CropRoomInput {
  /** The space the plants are going into. */
  readonly space: GardenSpace;
  /** The slugs the gardener has ticked, in the order they ticked them. */
  readonly picks: readonly string[];
  /** The narrowing, which is every row a figure is wanted for. */
  readonly shortlist: Shortlist;
  /** The container the gardener chose, or nothing where the flow chooses. */
  readonly container?: Container | null;
}

/**
 * How many of each crop this space has room for, keyed on the crop's own slug.
 *
 * The captain asked for it on 11 September 2026: "when we add a plant to a
 * container, we need a way for them to add it to a container, and know how many
 * they can plant based on the container restrictions and the plant guide". So
 * the figure is stated on the row, before the press, rather than being something
 * a gardener works out from the garden afterwards.
 *
 * **It is one figure and not the smaller of two.** `capacityFor` answers with
 * the basis beside the count for exactly this: the container's restriction and
 * the crop's own guide are the two halves of one division rather than two
 * competing bounds, so what the surface can truthfully say is which fact the
 * figure was read off. See `CAPACITY_BASES` in `packages/task-engine`, which is
 * where that is argued and where the third basis nobody may reach for is named.
 *
 * **The figure is the one the press will really write**, because the share is
 * counted the way `plantingFor` counts it: the crops already standing in that
 * container, plus this act's own ticks landing in it, plus this crop itself. A
 * crop counts once whichever side of the tick it is on, so the number a row
 * states before it is ticked is the number it states after, and neither is a
 * guess about what ticking would do.
 *
 * **Every row gets one, not only the ticked ones**, because the question the
 * captain asked is one a gardener has before they commit. A row this space has
 * nowhere to put carries none at all, which is `unplacedIn`'s own answer said
 * once: a figure about a container that was never found would be a claim about
 * nothing.
 *
 * **A row the container will not hold carries none either**, which is
 * `capacityFor`'s own rule about its count: the arithmetic answers for a
 * container of any area, so stating it where a hard gate is unmet would say how
 * many of something fit somewhere the product has just said the crop will not
 * grow. The row is where this parts from the form that adds more: the marks
 * already on this row name the unmet condition and name it about the crop, so
 * the row says it without borrowing a sentence, and the form, which draws no
 * marks, keeps its two gate sentences.
 *
 * @param input - The space, the ticks, the narrowing and the chosen container.
 * @returns One reading per crop a container here will hold, keyed on its slug.
 */
export function roomForPicks(input: CropRoomInput): ReadonlyMap<string, CropRoom> {
  const { space, picks, shortlist } = input;
  const chosen = input.container ?? null;
  const arriving = new Map<string, readonly string[]>();
  for (const pick of placePicks(space, picks, shortlist, chosen).placed) {
    const held = arriving.get(pick.container.id) ?? [];
    arriving.set(pick.container.id, [...held, pick.row.crop.slug]);
  }

  const room = new Map<string, CropRoom>();
  for (const row of everyRowOf(shortlist)) {
    const container = chosen ?? containerForCrop(space, row.crop);
    if (container === null) continue;
    const others = (arriving.get(container.id) ?? []).filter((slug) => slug !== row.crop.slug);
    const capacity = capacityFor({
      container,
      crop: row.crop,
      sharing: cropsIn(space, container) + others.length + 1,
    });
    if (!capacity.holdsTheCrop) continue;
    room.set(row.crop.slug, { count: capacity.count, basis: capacity.basis, container });
  }
  return room;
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
 * not fit, and it is reported rather than dropped in silence.
 *
 * **The gardener can reach it, and this file said the opposite here until 20
 * August 2026.** `containerNameFor` above is the answer: it writes the name that
 * goes in the refusal drawn for exactly this crop, that refusal is the reason on
 * the crop's own row, and every card of the catalogue carries the control that
 * says yes anyway. It is not confined to the two container refusals either,
 * because `struggleFor` answers with the first thing it finds, so a crop that
 * runs past the season and has no container suited to it is drawn with the
 * season sentence and is left out here all the same.
 *
 * **Left out rather than thrown, and named rather than left out quietly.** A
 * control that greys out and says nothing is worse than a garden with one fewer
 * plant in it, and a tick that disappears without a word is worse than either:
 * the gardener chose it deliberately, so `unplaced` carries every one of them
 * back with the record behind it and the screen names them before the press.
 * Until 11 September 2026 they were dropped in silence, and where the dropped
 * one was the only tick the screen said the network had not answered about a
 * refusal that never touched it.
 *
 * **A chosen container is never refused**, so a flow opened from a container's
 * own screen leaves nothing out at all and `unplaced` comes back empty.
 * `placePicks` above is where that is decided, for this walk and for the
 * screen's own reading alike, so the card drawn before the press and the
 * plantings behind it cannot disagree about a tick.
 *
 * @param input - The space, the ticks, the narrowing, the day, the routes and
 *        the container the gardener chose where they chose one.
 * @returns The plantings, the records behind them, and the ticks with nowhere to go.
 */
export function plantingsFor(input: ChosenPlantsInput): ChosenPlants {
  const { space, picks, shortlist, today } = input;
  const { placed, unplaced } = placePicks(space, picks, shortlist, input.container ?? null);
  // How many of this act's own ticks land in each container, so each planting
  // takes a share of the ground rather than the whole of it. Counted before any
  // planting is built, because a first tick that took the whole bed and a second
  // that took half of it would be two answers to one question.
  const arriving = new Map<string, number>();
  for (const { container } of placed) {
    arriving.set(container.id, (arriving.get(container.id) ?? 0) + 1);
  }

  const plantings: Planting[] = [];
  const crops = new Map<string, CropRecord>();
  const left = [...unplaced];
  for (const { row, container } of placed) {
    const planting = plantingFor({
      space,
      crop: row.crop,
      struggle: row.struggle,
      today,
      container,
      othersArriving: (arriving.get(container.id) ?? 1) - 1,
      route: routeFor(input.routes ?? [], row.crop.slug),
    });
    // Unreachable from here, because `placePicks` above has already resolved a
    // container for every tick in `placed` and that is the one thing
    // `plantingFor` answers null for. It is recorded rather than dropped all the
    // same: the guard is what keeps this total, and a total function that loses
    // a tick without saying so is the defect this whole list exists to close.
    if (planting === null) {
      left.push({ crop: row.crop, reason: 'no_container_suits' });
      continue;
    }
    plantings.push(planting);
    crops.set(row.crop.slug, row.crop);
  }
  return { plantings, crops, unplaced: left };
}

/**
 * The crops behind a run of unplaced ticks, as a sentence names them.
 *
 * Lower case, because each one is read inside a sentence rather than at the
 * start of one; `garden/copy.ts` capitalises where a name opens one.
 *
 * @param unplaced - The ticks with nowhere to go, in the order they were ticked.
 * @returns Their names, in the gardener's own words.
 */
export function namesOf(unplaced: readonly UnplacedPick[]): readonly string[] {
  return unplaced.map((pick) => pick.crop.common_name.toLowerCase());
}
