import type { CropRecord } from '@trellis/crop-schema/pure';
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
import { PLANTS_PER_FIRST_PLANTING, sourceOf, startingStageFor } from '../onboarding/space';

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
 * ---------------------------------------------------------------------------
 * What is not built, and why it is absent rather than approximated
 * ---------------------------------------------------------------------------
 *
 * The card settles a fourth refusal, "No room in this bed", with the position
 * stated in two figures: "There is 0.1 m² free and the smallest thing I would
 * put in it needs 0.4 m²". Neither figure can be read.
 *
 * The area a container gives is derivable, because a bed's `volume_l` is its
 * length by its width by its depth and the depth is stored beside it. What one
 * plant takes out of that area is not: a footprint needs the gap between rows as
 * well as the gap along one, and `spacing_in_row_cm` is the only spacing a
 * curated record carries. `onboarding/shortlist.ts` already refuses to square it
 * for the sentence this refusal is built from.
 *
 * `suitability.container_volume_min_l` is curated, cited and unread, and it is
 * not the missing figure either: it is the smallest container the crop can be
 * grown in, not the room one plant takes up in a shared bed. Reading it as an
 * occupancy would let a gardener put a hundred lettuces in one raised bed and
 * would state a number its own source does not stand behind, which is the one
 * thing this product must never do. A field marked low confidence silences the
 * task built on it; a figure no field answers silences the sentence built on it
 * for the same reason.
 *
 * So the refusal is raised for the captain rather than approximated, and with it
 * go the two strings that only it uses, "Nothing fits this bed today" and "No
 * room in this bed". A bed that offers nothing still says so: the shortlist's
 * own two silences cover a catalogue that suits nothing here and a year that has
 * run down, and both are drawn.
 */

/**
 * How the flow chooses between two containers that both suit a crop.
 *
 * The card says "the one with the most room left", and room left is the figure
 * the section above cannot read. This is the closest thing that can be: the
 * container standing the fewest plants, and the largest of those where two are
 * level. It states nothing to anybody, which is what separates it from the
 * refusal: choosing the emptier bed is a behaviour, and telling a gardener how
 * much of it is free would be a claim.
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
 * The two ways the calendar shuts the sowing route, which is what flips a pick
 * from a seed to a plant somebody else raised.
 *
 * Two of the three calendar refusals and not all three. Past its sowing window
 * and too late to start this year both mean there is no way to have that crop
 * this year except to buy the plant, so a gardener who chose it anyway is
 * holding a tray. Runs past your season means the route in is still open and the
 * crop simply will not finish, so choosing it anyway is a gardener taking a
 * short crop rather than a gardener who came home from a garden centre.
 */
const SOWING_ROUTE_SHUT: readonly StruggleKind[] = ['no_sowing_left', 'too_late_this_year'];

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
}

/**
 * One planting, as the gardener's own copy of their garden holds it.
 *
 * Chosen and not yet in the ground, which is what `planned` says, and one plant,
 * which is what every planting this product creates starts at: the count is
 * changed afterwards on the space, with the stepper under the plot.
 *
 * @param input - The space, the crop, how it struggles and today.
 * @returns The planting, or null where nothing in the space could hold it.
 */
export function plantingFor(input: NewPlantingInput): Planting | null {
  const container = containerForCrop(input.space, input.crop);
  if (container === null) return null;
  const source = sourceForPick(input.crop, input.struggle);
  return {
    id: `${input.space.id}-${input.crop.slug}-${input.today}`,
    container_id: container.id,
    crop_slug: input.crop.slug,
    quantity: PLANTS_PER_FIRST_PLANTING,
    source,
    status: 'planned',
    current_stage_key: startingStageFor(source),
    stage_entered_on: input.today,
    hardening_off_days_done: 0,
    planting_year_index: 1,
    supply_marks: [],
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
 * not fit. It is unreachable through the screen, because a crop with no
 * container is on neither list, and it is dropped rather than thrown because a
 * control that greys out and says nothing is worse than a garden with one fewer
 * plant in it.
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
  const plantings: Planting[] = [];
  const crops = new Map<string, CropRecord>();
  for (const slug of picks) {
    const row = rows.get(slug);
    if (row === undefined) continue;
    const planting = plantingFor({ space, crop: row.crop, struggle: row.struggle, today });
    if (planting === null) continue;
    plantings.push(planting);
    crops.set(slug, row.crop);
  }
  return { plantings, crops };
}
