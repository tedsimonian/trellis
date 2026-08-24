import type { CropRecord } from '@trellis/crop-schema/pure';
import { plantCountFor } from '@trellis/task-engine';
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

import { bearingFromDegrees, type AspectAnswer } from '../onboarding/answers';
import { lengthIn } from '../onboarding/read-back';
import {
  containerSuitsCrop,
  shortlistFor,
  type FactContainer,
  type Shortlist,
  type SpaceFacts,
  type Struggle,
  type StruggleKind,
} from '../onboarding/shortlist';
import { raisedUnderCoverField, sourceOf, startingStageFor } from '../onboarding/space';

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
    containerSuitsCrop(crop, factContainer(container)),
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

/** One container as the narrowing sees it. */
function factContainer(container: Container): FactContainer {
  return { kind: container.kind, depthCm: container.depth_cm };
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
 * @param space - The space.
 * @returns The name, with the article the sentence needs.
 */
export function containerNameFor(space: GardenSpace): string {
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
 * @param space - The space the plant is going into.
 * @param climate - The cell the season was planned against, after the guard.
 * @param today - The day the question is being asked on.
 * @returns The facts.
 */
function factsForSpace(space: GardenSpace, climate: ClimateCell, today: Date): SpaceFacts {
  return {
    exposure: space.exposure,
    containers: space.containers.map(factContainer),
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
}

/**
 * The shortlist for a space that already has plants in it.
 *
 * Four things about the answer differ from step 5 of adding a space and none of
 * them is in this call: the list is shorter because the closed windows moved
 * crops behind the escape route, the line names a place rather than six answers
 * just given, what is already growing is carried onto the screen, and the month
 * is this month. All four fall out of the facts, which is the card's own point:
 * "The component is identical and four things about the answer are not."
 *
 * A space with no stated purpose is offered everything, which is what
 * `trying_it` means: it is a real answer rather than the absence of one, and a
 * fixture written before the question existed has genuinely not answered it.
 *
 * @param input - The space, the catalogue, the cell, the week, the units and the day.
 * @returns Every curated crop, sorted into the groups the design system draws.
 */
export function shortlistForSpace(input: SpaceShortlistInput): Shortlist {
  return shortlistFor({
    catalogue: input.catalogue,
    facts: factsForSpace(input.space, input.climate, input.today),
    purpose: input.space.purpose ?? 'trying_it',
    timeBudget: input.timeBudget,
    depthOf: (centimetres) => lengthIn(centimetres, input.units),
    containerName: containerNameFor(input.space),
  });
}

/**
 * Which way the space faces, in the answer the shortlist's own line is keyed on.
 *
 * `not_sure` where the space carries no bearing, which is the same first-class
 * answer the compass offers rather than a default filling a gap: a space written
 * with no `aspect_degrees` is a space whose gardener said they did not know.
 *
 * @param space - The space.
 * @returns The bearing.
 */
export function bearingFor(space: GardenSpace): AspectAnswer {
  return bearingFromDegrees(space.aspect_degrees) ?? 'not_sure';
}

/**
 * The three refusals that shut the sowing route, which is what flips a pick from
 * a seed to a plant somebody else raised.
 *
 * The test is the same for all three: there is no way to have that crop this
 * year except to buy the plant, so a gardener who chose it anyway is holding a
 * tray. Past its sowing window and too late to start this year are the calendar
 * shutting it. Sown outdoors only is the space shutting it, on every day of
 * every year: the record states nothing but a direct sowing, which
 * `ruleSowDirect` takes in an outdoor space and nowhere else.
 *
 * Runs past your season is deliberately not among them. It means the route in is
 * still open and the crop simply will not finish, so choosing it anyway is a
 * gardener taking a short crop rather than a gardener who came home from a
 * garden centre.
 */
const SOWING_ROUTE_SHUT: readonly StruggleKind[] = [
  'no_sowing_left',
  'too_late_this_year',
  'sown_outdoors_only',
];

/**
 * Whether this pick is a seed or a plant somebody else raised, worked out.
 *
 * The captain settled it on 17 August 2026 rather than spend a second question
 * on it, and settled the cost in the same breath: a gardener who comes home from
 * a garden centre in April with the window wide open is given a sowing task they
 * will not do, and a gardener who sows a seed in August is given the task that
 * brings plants home. What is wrong in either case is the first task and not the
 * planting, and the crop, the container and everything the plot draws are right
 * either way.
 *
 * A crop no record ever sows is a bought plant whatever the date says, which is
 * `sourceOf`'s own answer and is not overridden here.
 *
 * @param crop - The curated record.
 * @param struggle - How the crop does not fit, or null where it does.
 * @returns Where this planting begins.
 */
export function sourceForPick(crop: CropRecord, struggle: Struggle | null): Planting['source'] {
  if (sourceOf(crop) === 'seedling') return 'seedling';
  const shut = struggle !== null && SOWING_ROUTE_SHUT.includes(struggle.kind);
  return shut ? 'seedling' : 'seed';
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
}

/**
 * One planting, as the gardener's own copy of their garden holds it.
 *
 * Chosen and not yet in the ground, which is what `planned` says. How many
 * plants it holds is derived rather than started at one: `plantCountFor` reads
 * the ground the chosen container offers and the crop's own published standing
 * spacing, and the share it takes is this plant beside whatever else stands in
 * that container and whatever else is arriving with it. The count is still
 * corrected afterwards on the space, with the stepper under the plot.
 *
 * @param input - The space, the crop, how it struggles, today and what else is arriving.
 * @returns The planting, or null where nothing in the space could hold it.
 */
export function plantingFor(input: NewPlantingInput): Planting | null {
  const container = containerForCrop(input.space, input.crop);
  if (container === null) return null;
  const source = sourceForPick(input.crop, input.struggle);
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
    ...raisedUnderCoverField(input.crop, source),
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
 * @param space - The space the plants are going into.
 * @param picks - The slugs the gardener ticked, in the order they ticked them.
 * @param shortlist - The narrowing, which says how each crop struggles.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The plantings and the records behind them.
 */
export function plantingsFor(
  space: GardenSpace,
  picks: readonly string[],
  shortlist: Shortlist,
  today: string,
): ChosenPlants {
  const rows = new Map(
    [...shortlist.offered, ...shortlist.fits, ...shortlist.struggles].map((row) => [
      row.crop.slug,
      row,
    ]),
  );
  const chosen = picks.flatMap((slug) => {
    const row = rows.get(slug);
    if (row === undefined) return [];
    const container = containerForCrop(space, row.crop);
    return container === null ? [] : [{ row, containerId: container.id }];
  });
  // How many of this act's own ticks land in each container, so each planting
  // takes a share of the ground rather than the whole of it. Counted before any
  // planting is built, because a first tick that took the whole bed and a second
  // that took half of it would be two answers to one question.
  const arriving = new Map<string, number>();
  for (const { containerId } of chosen) {
    arriving.set(containerId, (arriving.get(containerId) ?? 0) + 1);
  }

  const plantings: Planting[] = [];
  const crops = new Map<string, CropRecord>();
  for (const { row, containerId } of chosen) {
    const planting = plantingFor({
      space,
      crop: row.crop,
      struggle: row.struggle,
      today,
      othersArriving: (arriving.get(containerId) ?? 1) - 1,
    });
    if (planting === null) continue;
    plantings.push(planting);
    crops.set(row.crop.slug, row.crop);
  }
  return { plantings, crops };
}
