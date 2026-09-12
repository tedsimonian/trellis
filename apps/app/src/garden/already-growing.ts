import type { CropRecord } from '@trellis/crop-schema/pure';
import { containerFactsOf, plantCountFor } from '@trellis/task-engine';
import {
  canHoldAFinalPosition,
  isFinalPosition,
  CONTAINER_KIND_NAMES,
  type ClimateCell,
  type Container,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';

import { SOMETHING_IS_ALREADY_GROWING } from '../onboarding/answers';
import { conditionsFor, firstUnmet } from '../onboarding/conditions';
import type { QuestionId } from '../onboarding/questions';
import {
  maturityOf,
  type CatalogueRow,
  type Shortlist,
  type ShortlistRow,
  type SpaceFacts,
  type StruggleKind,
} from '../onboarding/shortlist';

/**
 * What is already growing in a container the gardener is describing.
 *
 * `garden-containers.html` draws the last question as two screens. The first is
 * whether the container already holds its fill, which
 * `apps/app/src/onboarding/questions.ts` has asked since 24 August 2026. This is
 * the second: whether anything is growing in it, and the card is explicit about
 * what saying yes does, which is that the plant list is narrowed to this
 * container and what the gardener names lands as already growing rather than as
 * something to sow.
 *
 * One module for both surfaces, because setting up and adding a container to a
 * bed the gardener already has are the same question about the same kind of
 * thing. Nothing here draws anything and nothing here writes a sentence: the
 * narrowing is `onboarding/conditions.ts`'s own comparison and every reason on a
 * row is a sentence that module already wrote.
 *
 * ## Why this list is not the shortlist
 *
 * `docs/design-requests/2026-08-24-what-a-space-lets-you-change.md` raised
 * setting up as the hard half, on the reading that the container is described at
 * step 3 and the list is drawn from a shortlist that reads what the bed is for,
 * which was asked two steps later.
 *
 * That is true of the shortlist and it is not true of this list. Purpose decides
 * what the product **offers**, which is `eligibleFor` and `offered` in that
 * module and nothing else; `struggleFor` takes `SpaceFacts`, and there is no
 * purpose on it, "on purpose: purpose decides what is offered, never what is
 * possible". Nothing is offered here at all. The gardener is stating a fact
 * about their own bed, and a bed the gardener said is for food can perfectly
 * well have a marigold standing in it: narrowing by purpose would make that fact
 * unstateable.
 *
 * So every fact this list reads is answered by the time the question is asked.
 * Where the gardener grows is step 2, what the container is and how deep it is
 * are questions one and two, how much sun it gets is question three, and the
 * climate cell comes off the place at step 1.
 *
 * ## Two things setting up's own narrowing does that this one must not
 *
 * Both come from one fact, which is that the plant is already in the ground, so
 * nothing about getting it there applies to it.
 *
 * `speakableIn` drops a crop the product could build no sowing job for today,
 * so a crop marked low confidence on its sowing figures is on none of the three
 * lists it narrows, and the catalogue in front of them stands it with its
 * sowing row crossed. A plant already growing needs no sowing job, and refusing
 * to let a gardener name a plant they are looking at would be the product
 * hiding something it can see. So this reads the whole curated catalogue.
 *
 * And some of the struggles are about a route in rather than about the place.
 * `SETTLED_BY_BEING_IN_THE_GROUND` below is that reading, written as a total
 * record so a struggle added to `StruggleKind` fails to compile until somebody
 * has said which side it falls on.
 */

/**
 * Whether being in the ground already settles this struggle.
 *
 * True where the struggle is about how the crop gets into the ground, which is
 * behind a plant that is standing in it: past its sowing window, too late to
 * start this year, sown outdoors only, no curated route out of the tray and no
 * sowing figures the product would stand behind are all statements about a
 * sowing nobody is going to make.
 *
 * False where it is a fact about the place, which stays true of a plant already
 * there and is worth saying: a carrot standing in a bed too shallow for it is
 * still in a bed too shallow for it, and the row says so. The fill is on that
 * side too, because a plant in the wrong compost goes on being in the wrong
 * compost long after it was put there.
 */
const SETTLED_BY_BEING_IN_THE_GROUND: Readonly<Record<StruggleKind, boolean>> = {
  runs_past_your_season: false,
  needs_to_be_outside: false,
  wrong_container: false,
  not_deep_enough: false,
  wrong_fill: false,
  not_enough_sun: false,
  too_late_this_year: true,
  no_sowing_left: true,
  no_sowing_to_stand_behind: true,
  sown_outdoors_only: true,
  never_reaches_the_ground: true,
};

/**
 * Whether answering question six this way opens the list.
 *
 * One rule for both surfaces, because setting up and adding a container to a
 * bed the gardener already has draw the same question and must not disagree
 * about which press opens the list behind it. The answer rather than the
 * question alone, because `no` is a real answer that records and moves on.
 *
 * @param id - Which of the six questions was answered.
 * @param value - The answer, as the identity it was offered under.
 * @returns True where the list of what is growing is what comes next.
 */
export function opensTheGrowingList(id: QuestionId, value: string): boolean {
  return id === 'alreadyGrowing' && value === SOMETHING_IS_ALREADY_GROWING;
}

/** Everything the narrowing is made from. */
export interface GrowingListInput {
  /** Every curated crop, in whatever order the catalogue holds them. */
  readonly catalogue: readonly CropRecord[];
  /** The place, the container, the sun and the cell, as the shortlist reads them. */
  readonly facts: SpaceFacts;
  /** Writes a length in centimetres in the gardener's own units. */
  readonly depthOf: (centimetres: number) => string;
  /** What the container is called, in the gardener's words, for a refusal that names it. */
  readonly containerName: string;
}

/** A crop's name, for the one ordering this list has. */
function byName(a: { readonly crop: CropRecord }, b: { readonly crop: CropRecord }): number {
  return a.crop.common_name.localeCompare(b.crop.common_name);
}

/**
 * The crops a gardener can name as already growing in this container.
 *
 * A `Shortlist` rather than a shape of its own, because `PlantGroups` is what
 * draws it and two shapes for one drawing is how two lists of one catalogue come
 * to disagree. `offered` is empty and `size` is nought, which is the honest
 * reading of a list that offers nothing: nothing is being recommended, so no
 * band decides how long it is and no row is left off. `catalogue` is the whole
 * of what was walked, answered condition by condition, because this list already
 * reads every curated crop rather than a narrowing of them.
 *
 * @param input - The catalogue, the facts, the units and the container's name.
 * @returns Every curated crop, in the two groups the list draws.
 */
export function growingList(input: GrowingListInput): Shortlist {
  const { facts, depthOf, containerName } = input;
  // One comparison per crop, read by both lists. The catalogue takes the whole
  // report and the two groups below take its first crossed condition, which is
  // what `struggleFor` answers, so this list and a card drawn from the same
  // shortlist can never disagree about the same plant.
  const everyCrop: readonly CatalogueRow[] = input.catalogue
    .map((crop) => ({ crop, report: conditionsFor({ crop, facts, depthOf, containerName }) }))
    .sort(byName);

  const fits: ShortlistRow[] = [];
  const struggles: ShortlistRow[] = [];
  for (const { crop, report } of everyCrop) {
    const struggle = firstUnmet(report);
    if (struggle === null || SETTLED_BY_BEING_IN_THE_GROUND[struggle.kind]) {
      // The crop's own maturity clause, which is what every list in this flow
      // opens a row with. Never a reason the crop is on the list, because the
      // product did not put it there.
      fits.push({ crop, reason: `${maturityOf(crop)}.`, report, struggle: null });
    } else {
      struggles.push({ crop, reason: struggle.reason, report, struggle });
    }
  }
  return {
    offered: [],
    fits: fits.sort(byName),
    struggles: struggles.sort(byName),
    catalogue: everyCrop,
    size: 0,
    offeredNothingBecause: null,
  };
}

/** Everything the list for a container joining a bed is made from. */
export interface ContainerGrowingInput {
  /** The space the container is joining, which answers the exposure and the sun. */
  readonly space: GardenSpace;
  /** The container, as the gardener has just described it. */
  readonly container: Container;
  /** The cell the season was planned against, after the terrain guard. */
  readonly climate: ClimateCell;
  /** Every curated crop. */
  readonly catalogue: readonly CropRecord[];
  /** Writes a length in centimetres in the gardener's own units. */
  readonly depthOf: (centimetres: number) => string;
  /** The day the question is being asked on. */
  readonly today: Date;
}

/**
 * The same list, for a container joining a bed the gardener already has.
 *
 * It reads the one container being described rather than the space's own, which
 * is where it parts from `factsForSpace` in `add-planting.ts`: that one asks
 * whether a crop suits the bed anywhere in it, and this asks whether it suits
 * the thing the gardener is standing over. Everything else about the place is
 * the space's, because the place is what the space already answered.
 *
 * @param input - The space, the container, the cell, the catalogue and the day.
 * @returns Every curated crop, in the two groups the list draws.
 */
export function growingListForContainer(input: ContainerGrowingInput): Shortlist {
  return growingList({
    catalogue: input.catalogue,
    facts: {
      exposure: input.space.exposure,
      containers: [containerFactsOf(input.container)],
      sunHours: input.space.sun_hours_estimate,
      climate: input.climate,
      today: input.today,
    },
    depthOf: input.depthOf,
    containerName: CONTAINER_KIND_NAMES[input.container.kind],
  });
}

/** Everything one already-growing plant is built from. */
export interface GrowingPlantingInput {
  /** The identity the planting is minted under, which the caller's own flow owns. */
  readonly id: string;
  /** The container it stands in, which the gardener has just described. */
  readonly container: Container;
  /** Whether the place the container sits in could hold a final position at all. */
  readonly canHoldAFinalPosition: boolean;
  readonly crop: CropRecord;
  /** How many crops share this one container, which the count is divided by. */
  readonly sharing: number;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
}

/**
 * One crop the gardener says is already growing, as a planting.
 *
 * **`active` and not `planned`, which is the whole of what the question buys.**
 * `data/enums/planting_status.yaml` says `planned` is the state a sowing task is
 * generated for, and a gardener describing a bed that already has plants in it
 * is describing plants nobody is going to sow. Before this, that gardener was
 * handed seed to buy and seed to sow for what was already in the ground, which
 * is the first morning `garden-containers.html` describes and rejects.
 *
 * **The source is `seedling` because that is what the field decides.**
 * `planting_source.yaml`'s own summary says the value decides where on the stage
 * spine the planting begins, and `seedling` is defined there as starting at
 * `seedling` and skipping sowing and germination entirely, which is exactly true
 * of a plant that is up. Writing `seed` instead would stand it at `sown`, and
 * `startingStageFor` says what that costs: a plant standing at `sown` is a bare
 * row of seed to the frost rule. Neither value is read for anything else here,
 * because both sowing rules and the acquisition rule speak only for a `planned`
 * planting.
 *
 * **How far along it is, the product does not know and does not guess.** The
 * plant enters at the first stage of its own spine and the engine asks what it
 * looks like, which is the `observe.confirm` job every curated record's second
 * stage is gated on. That is the product's one honest way of learning a stage
 * and it needs nothing new: see `packages/task-engine/src/observe.ts`.
 *
 * **Where it was raised is read off the container rather than off the crop.**
 * `raisedUnderCoverField` answers true for every `seedling`, which is right for a
 * tray somebody bought and wrong for a plant standing in a bed: `isUnderCover`
 * reads the field on every stage up to the one the plant waits at, so a true
 * here would keep the rain and the frost off a plant standing in the open. A
 * container that is a final position in a place that can hold one is a plant
 * growing where it grows, and anything else is a plant still under cover.
 *
 * @param input - The identity, the container, the crop, the share and the day.
 * @returns The planting.
 */
export function growingPlanting(input: GrowingPlantingInput): Planting {
  const underCover = !(input.canHoldAFinalPosition && isFinalPosition(input.container.kind));
  return {
    id: input.id,
    container_id: input.container.id,
    crop_slug: input.crop.slug,
    quantity: plantCountFor({
      container: input.container,
      crop: input.crop,
      sharing: input.sharing,
    }),
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: input.today,
    // The day the product was told rather than the day the seed went in, which
    // nobody is asked for because nobody could be expected to know it to the
    // day. Its one reader is `seasonYearOf`, which wants the season this plant
    // belongs to, and a plant standing in the bed this morning belongs to this
    // one. Absent is what the schema means by a planting that has not started,
    // which is the opposite of what `active` says.
    started_on: input.today,
    raised_under_cover: underCover,
    hardening_off_days_done: 0,
    planting_year_index: 1,
    supply_marks: [],
    // Nothing has been asked of a plant the product has only just been told
    // about, which is what both of these say. See `season/once.ts` and
    // `empty_handed_pickings` in the domain.
    jobs_done: [],
    empty_handed_pickings: 0,
  };
}

/**
 * Every crop the gardener named, as the plantings that go into one container.
 *
 * The share is the whole named set rather than one crop at a time, because the
 * container is divided between them: three crops in one bed are three thirds of
 * it and never three beds' worth. Callers that are also putting plants in on
 * their own account pass what else is arriving through `sharedWith`.
 *
 * A crop the catalogue has no record for is left out rather than planted, which
 * is the same rule `plantingsFor` keeps: it can only arrive from a slug nothing
 * on the list produced.
 *
 * @param input - The container, the place, the catalogue, the day and the names.
 * @returns One planting per named crop, in the order they were named.
 */
export function growingPlantings(input: {
  readonly idPrefix: string;
  readonly container: Container;
  readonly exposure: Parameters<typeof canHoldAFinalPosition>[0];
  readonly catalogue: Readonly<Record<string, CropRecord>>;
  readonly named: readonly string[];
  readonly today: string;
  /** How many other crops share this container, nought where none do. */
  readonly sharedWith?: number;
}): readonly Planting[] {
  const found = input.named.flatMap((slug) => {
    const crop = input.catalogue[slug];
    return crop === undefined ? [] : [crop];
  });
  const sharing = found.length + (input.sharedWith ?? 0);
  return found.map((crop) =>
    growingPlanting({
      id: `${input.idPrefix}-${crop.slug}`,
      container: input.container,
      canHoldAFinalPosition: canHoldAFinalPosition(input.exposure),
      crop,
      sharing,
      today: input.today,
    }),
  );
}
