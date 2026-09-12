import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  beginningFor,
  canBeBoughtAsPlants,
  plantCountFor,
  type StartingRoute,
} from '@trellis/task-engine';
import {
  gardenSpaceSchema,
  parseIsoDate,
  type ContainerDepthBand,
  type ContainerKind,
  type ContainerLengthBand,
  type Exposure,
  type GardenSpace,
  type GreenhouseProfile,
  type GreenhouseStructure,
  type Planting,
  type SpacePlacement,
  type UnitPreferences,
} from '@trellis/domain';

import {
  sunHoursFrom,
  type FoundPlace,
  type OnboardingAnswers,
  type SunHoursAnswer,
} from './answers';
import { bandById, bedVolumeLitres, depthBands, figureOf, lengthBands } from './bands';
import {
  A_CONTAINER,
  CONTAINER_PLURAL,
  CONTAINER_SINGULAR,
  SOME_CONTAINERS,
  containerPhrase,
} from './copy';
import { struggleFrom } from './facts';
import { isBed } from './questions';
import { routeFor } from './route';
import type { Struggle, StruggleKind } from './shortlist';

/**
 * The garden space onboarding writes, built from what the gardener said.
 *
 * The last step of the flow and the only one that produces anything durable:
 * "nothing is written to the server until the last step", which is
 * `scenario-onboarding.html`'s own note. Everything here is a rearrangement of
 * an answer or a figure computed from one, and every field the gardener was
 * never asked about is named below with what it is set to and why that claims
 * nothing.
 *
 * It ends on `gardenSpaceSchema.parse`, so a space that onboarding could not
 * legally build fails here rather than three screens later. That is the same
 * schema the simulator, the seeded fixture and the migrations all agree on.
 */

/**
 * The answers with nothing left unsaid, which is the only shape a space can be
 * built from.
 *
 * A type rather than a pile of checks inside the builder: the flow cannot reach
 * the shortlist without answering everything, so the builder should not be
 * written as though it might.
 */
export interface CompletedAnswers extends OnboardingAnswers {
  readonly place: FoundPlace;
  readonly exposure: Exposure;
  readonly containerKind: NonNullable<OnboardingAnswers['containerKind']>;
  readonly count: number;
  readonly depthBandId: string;
  readonly sunHours: SunHoursAnswer;
  readonly timeInvestment: NonNullable<OnboardingAnswers['timeInvestment']>;
}

/**
 * The answers every branch of the flow asks for, whatever was said earlier.
 *
 * Seven, and it was ten until 5 September 2026. What is beside the bed, what
 * way it faces and what the bed is for all left the flow that day, and each of
 * them is written below with the value a space now carries instead.
 */
const ALWAYS_ASKED = [
  'place',
  'exposure',
  'containerKind',
  'count',
  'depthBandId',
  'sunHours',
  'timeInvestment',
] as const;

/**
 * Whether the flow has been told everything it needs.
 *
 * Two of the answers are conditional, and each condition is the same one the
 * question table used to decide whether to ask: a bed has a length and a width,
 * and a greenhouse structure belongs to a greenhouse. Asking the same question
 * twice in two places is how the two drift apart, so both read `isBed` and both
 * read `exposure`.
 *
 * What is overhead was a third of them until 5 September 2026, and it is the
 * one condition that has gone rather than moved: nothing reads `shade_level`,
 * so the column takes the honest default below.
 *
 * @param answers - Everything said so far.
 * @returns True where a space can be built.
 */
export function isComplete(answers: OnboardingAnswers): answers is CompletedAnswers {
  if (ALWAYS_ASKED.some((key) => answers[key] === null)) return false;
  if (answers.exposure === 'greenhouse' && answers.greenhouseStructure === null) return false;
  return (
    answers.containerKind === null ||
    !isBed(answers.containerKind) ||
    (answers.lengthBandId !== null && answers.widthBandId !== null)
  );
}

/**
 * Where the space physically sits, which onboarding never asks.
 *
 * The count is the contract at step 3 and step 2 asks where they will grow, so
 * the exposure is the whole of what the gardener said about place. Each value
 * here is the one `data/enums/space_placement.yaml` pairs with that exposure:
 * `greenhouse_interior` is "only valid where `exposure` is `greenhouse`" in the
 * enumeration's own words, and `windowsill` rather than `room` because `room`
 * is defined as "away from a window, which implies a grow light" and a space
 * built here carries no grow light.
 *
 * `backyard` is the coarse one, and it is the only field on this space that is
 * coarser than what the gardener could have told us. Nothing reads `placement`:
 * not the engine, not the app, not a migration beyond the column itself. It is
 * a NOT NULL column with no reader, which is why it is filled rather than
 * asked, and the honest fix is above this code. `purpose` next to it is
 * optional for exactly this reason and `placement` should be too.
 *
 * `garden.test-helper.ts` already holds this same map, which is what a fixture
 * has always done with the field.
 */
const PLACEMENT_BY_EXPOSURE: Readonly<Record<Exposure, SpacePlacement>> = {
  outdoor: 'backyard',
  indoor: 'windowsill',
  greenhouse: 'greenhouse_interior',
};

/**
 * The greenhouse profile a space starts with, given the one thing that was asked.
 *
 * Four of the five fields are not asked, and each takes the value that claims
 * nothing rather than a likely one. `heating: none` means the frost rule
 * applies no offset at all, so the plan is the outdoor plan and a gardener with
 * a heater is told to protect something that was already safe; the other way
 * round is the failure the schema's own message names, "guessing is the failure
 * that kills plants". `thermometer: none` means the engine knows it cannot know
 * the interior temperature, which is what `data/enums/greenhouse_thermometer.yaml`
 * calls the field's whole job. `ventilation: manual_vents_only` means a hot day
 * is a job for the gardener rather than something that happens on its own, and
 * `shading: none` means the glass is taken as unshaded, which is the earlier of
 * the two dates a shading question would move.
 *
 * Every one of the four is the cautious direction. They belong to a later step,
 * which is the card's own third exception to never asking a fifth question, and
 * a gardener who wants the plan to know about their heater is a gardener with a
 * greenhouse screen to fill in. This is the value the fixtures already use.
 *
 * @param structure - What kind of greenhouse the gardener said it is.
 * @returns The profile.
 */
function greenhouseProfileOf(structure: GreenhouseStructure): GreenhouseProfile {
  return {
    structure,
    heating: 'none',
    ventilation: 'manual_vents_only',
    shading: 'none',
    thermometer: 'none',
  };
}

/** What the space is made of, and the day its plantings were planned. */
export interface SpaceInput {
  /** The space's identity, which the caller mints. */
  readonly id: string;
  readonly answers: CompletedAnswers;
  /** The gardener's own units, which decide which band table an answer indexes. */
  readonly units: UnitPreferences;
  /** The calendar date the gardener finished onboarding, as `YYYY-MM-DD`. */
  readonly plannedOn: string;
  /** Every curated crop by slug, read for how each ticked one is started. */
  readonly catalogue: Readonly<Record<string, CropRecord>>;
}

/**
 * The three bands the gardener pressed, and the figure each one means.
 *
 * The pair travels rather than the figure alone, because the figure is derived
 * from the band and a container that kept only the derivation could never be
 * corrected when the rule behind it moved; see `container-size.ts`.
 */
interface ContainerSize {
  readonly depthBand: ContainerDepthBand;
  readonly depthCm: number;
  /** Null where the container is not a bed, so neither side was asked. */
  readonly lengthBand: ContainerLengthBand | null;
  readonly lengthCm: number | null;
  readonly widthBand: ContainerLengthBand | null;
  readonly widthCm: number | null;
}

/**
 * The bands the gardener picked, and the figures behind them.
 *
 * @param answers - The completed answers.
 * @param units - The gardener's own units, which pick the table.
 * @returns The three answers, two of which are null for a container.
 */
function sizeOf(answers: CompletedAnswers, units: UnitPreferences): ContainerSize {
  const lengths = lengthBands(units.length);
  const depth = bandById(depthBands(units.length), answers.depthBandId);
  const depthAnswer = { depthBand: depth.id, depthCm: figureOf(depth) };
  if (
    !isBed(answers.containerKind) ||
    answers.lengthBandId === null ||
    answers.widthBandId === null
  ) {
    return { ...depthAnswer, lengthBand: null, lengthCm: null, widthBand: null, widthCm: null };
  }
  const long = bandById(lengths, answers.lengthBandId);
  const wide = bandById(lengths, answers.widthBandId);
  return {
    ...depthAnswer,
    lengthBand: long.id,
    lengthCm: figureOf(long),
    widthBand: wide.id,
    widthCm: figureOf(wide),
  };
}

/**
 * What is in the space, in the words the gardener answered the container
 * question in.
 *
 * Three jobs, and they are the same phrase for a reason. It is the container's
 * own label, because a container described as "two raised beds" is described by
 * what it is. It is the name a first space takes, because with one space "a
 * name is a label", which is `garden-plot.html`'s own reading of why the second
 * space is asked for one and the first is not. And it is what the name field
 * on the second flow's last step is pre-filled with, which is exactly what
 * `component-inputs.html` draws: a field already holding "Back beds".
 *
 * @param kind - What the container is.
 * @param count - How many of them.
 * @returns The phrase, such as "Two raised beds".
 */
export function spaceLabelFor(kind: ContainerKind, count: number): string {
  return containerPhrase(count, containerCountNoun(kind, count));
}

/**
 * What this many of a container is called, with no number in front of it.
 *
 * The noun half of the phrase above, exported because the counting panel names
 * the thing it is counting under the number, and the label that container is
 * then written with is `spaceLabelFor` beside it. Two vocabularies for one
 * container is how the question and the bed the Garden tab draws afterwards come
 * to disagree about the same thing.
 *
 * The category word where nobody has said what the container is. The count is
 * asked after the kind on both flows that ask it, so that is the answer to a
 * question that cannot be reached rather than a fallback anybody meets; it is
 * the same word `containersNamed` writes for a space whose containers are not
 * all one kind, because it is the same absence.
 *
 * @param kind - What the container is, or null where nobody has said.
 * @param count - How many of them, which is what chooses the plural.
 * @returns The noun, singular at one and plural above it.
 */
export function containerCountNoun(kind: ContainerKind | null, count: number): string {
  if (kind === null) return count === 1 ? A_CONTAINER : SOME_CONTAINERS;
  return count === 1 ? CONTAINER_SINGULAR[kind] : CONTAINER_PLURAL[kind];
}

/**
 * What the space is called.
 *
 * The gardener's own answer where they were asked for one, and the phrase they
 * confirmed where nobody asked. Only the second flow asks: `garden-plot.html`
 * makes the name "its own step this time, rather than folded into the
 * confirmation", because "with one space a name is a label; with two it is how
 * the gardener tells their spaces apart in the carousel and how tasks say where
 * to go".
 *
 * A name of nothing but spaces is treated as no answer at all, so a gardener who
 * clears the field and presses on gets the phrase back rather than a space with
 * a blank name on its card.
 *
 * @param answers - The completed answers.
 * @param label - What is in the space, which is the fallback.
 * @returns The name.
 */
function spaceName(answers: CompletedAnswers, label: string): string {
  const given = answers.name?.trim() ?? '';
  return given === '' ? label : given;
}

/**
 * The two propagation methods that begin at a seed the gardener sows.
 *
 * `planting_source` has two values and `propagation_method` has twelve, so the
 * mapping is by which of the twelve start in a seed packet. The other ten begin
 * at something already alive: a set, a bulb, a tuber, a bought seedling, a
 * division, a cutting, a crown, a bare root, a runner or a grafted plant.
 */
const SOWN_FROM_SEED: readonly string[] = ['direct_sow', 'sow_indoor_transplant'];

/**
 * How a planting of this crop begins.
 *
 * Read off the record's own `propagation_methods` rather than assumed. Picking
 * the wrong one would put a gardener through a sowing they cannot do, for a
 * crop that only ever arrives as a plant.
 *
 * @param crop - The curated record, or undefined where the catalogue has none.
 * @returns The planting's source.
 */
export function sourceOf(crop: CropRecord | undefined): 'seed' | 'seedling' {
  const methods: readonly string[] = crop?.sowing.propagation_methods ?? [];
  return methods.some((method) => SOWN_FROM_SEED.includes(method)) ? 'seed' : 'seedling';
}

/**
 * Whether a planting of this crop is raised under cover, or nothing where the
 * record leaves both routes open.
 *
 * Three answers, and the third one is the honest one. A bought plant was raised
 * by somebody else, so it is under cover until it is planted out. A seed of a
 * crop the record gives one route to takes that route. A seed of a crop that can
 * be started either way is **not decided here**: basil, broccoli, cabbage and
 * cauliflower are each sown in a tray by one gardener and straight into the bed
 * by the next, and nothing about the crop or the space can tell which. Guessing
 * would put the answer in the column that `isUnderCover` trusts over the crop
 * record, which is worse than saying nothing.
 *
 * **The gardener settles it now, where they were asked.** The captain settled
 * that on 25 August 2026, and `route.ts` is the question: a crop the product
 * could plan more than one route for is asked about before the garden is
 * written, so a settled route answers this outright and the record is read only
 * where nothing asked. Sixteen curated records name both routes, not four, and
 * before the question existed every one of them waited months to be settled by
 * whichever sowing job the gardener happened to answer first.
 *
 * Where nothing asked, the fallback is untouched: the product already asks in
 * the garden, because a planting of one of those sixteen is offered both sowing
 * jobs and the one they press Done on is the answer; `apps/app/src/season/sown.ts`
 * records it there.
 *
 * @param crop - The curated record, or undefined where the catalogue has none.
 * @param source - Where this planting begins.
 * @param route - What the gardener settled on, or null where nothing asked.
 * @returns The answer, or undefined where nothing yet knows one.
 */
export function raisedUnderCoverFor(
  crop: CropRecord | undefined,
  source: 'seed' | 'seedling',
  route: StartingRoute | null = null,
): boolean | undefined {
  if (route !== null) return beginningFor(route).raisedUnderCover;
  if (source === 'seedling') return true;
  const methods: readonly string[] = crop?.sowing.propagation_methods ?? [];
  const direct = methods.includes('direct_sow');
  const under = methods.includes('sow_indoor_transplant');
  // Both routes, or a record that names neither and settles nothing either way.
  return direct === under ? undefined : under;
}

/**
 * The same answer as a field to spread, or nothing at all where there is none.
 *
 * The field is absent rather than present and undefined, because absent is what
 * `plantingSchema` means by "nobody has said" and what the database column holds
 * for one. Both flows that create a planting spread this, so the two cannot
 * disagree about what silence looks like.
 *
 * @param crop - The curated record, or undefined where the catalogue has none.
 * @param source - Where this planting begins.
 * @param route - What the gardener settled on, or null where nothing asked.
 * @returns The field, or an empty object.
 */
export function raisedUnderCoverField(
  crop: CropRecord | undefined,
  source: 'seed' | 'seedling',
  route: StartingRoute | null = null,
): { readonly raised_under_cover?: boolean } {
  const answer = raisedUnderCoverFor(crop, source, route);
  return answer === undefined ? {} : { raised_under_cover: answer };
}

/**
 * The three refusals that shut the sowing route, which is what can flip a pick
 * from a seed to a plant somebody else raised.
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
 * **The calendar alone was never enough to answer it, and reading it alone is
 * what made "Grow it anyway" produce nothing.** A tray is only something a
 * gardener can come home with where the record publishes the day the plants go
 * out and the run they do first; fourteen of the thirty-five curated records
 * publish neither, because they only ever sow the crop where it will grow. A
 * pick of one of those turned into a bought plant is a planting nothing can ever
 * speak for: both sowing rules take a seed only, and the acquisition that would
 * make a bought plant `active` cannot be dated. `canBeBoughtAsPlants` is the
 * engine's own answer to that, kept beside the rule that dates the job so the
 * two cannot drift, and a crop it answers no about stays a seed.
 *
 * **Both flows read this.** Setting up wrote `sourceOf` alone until 25 August
 * 2026, so one press of "Grow it anyway" meant two different things depending on
 * whether the gardener was describing their first bed or adding to one they
 * already had.
 *
 * **A settled route outranks all of it.** The captain settled on 25 August 2026
 * that how a crop is started is recommended and then answered, so where the
 * gardener was asked, their answer is what this reports and nothing is inferred:
 * `route.ts` only ever offers a route the product could plan, so an answer of
 * `bought_plants` has already passed `canBeBoughtAsPlants`. The reading below is
 * what remains for a crop nobody was asked about, which is one the product could
 * plan a single route for and one it could plan none for.
 *
 * @param crop - The curated record, or undefined where the catalogue has none.
 * @param struggle - How the crop does not fit, or null where it does.
 * @param route - What the gardener settled on, or null where nothing asked.
 * @returns Where this planting begins.
 */
export function sourceForPick(
  crop: CropRecord | undefined,
  struggle: Struggle | null,
  route: StartingRoute | null = null,
): Planting['source'] {
  if (route !== null) return beginningFor(route).source;
  if (crop === undefined || sourceOf(crop) === 'seedling') return 'seedling';
  const shut = struggle !== null && SOWING_ROUTE_SHUT.includes(struggle.kind);
  return shut && canBeBoughtAsPlants(crop) ? 'seedling' : 'seed';
}

/**
 * Where on the stage spine a planting starts, which its beginning decides.
 *
 * A seed starts at `sown` and a plant somebody else raised starts at
 * `seedling`, because that is what `plantings.source` means: sowing and
 * germination have already happened to it and nothing in this product is going
 * to ask the gardener to do them again. The engine reads the stage rather than
 * the source in three weather rules, so a bought plant standing at `sown` is a
 * tray of seedlings the frost rule believes is a bare row of seed.
 *
 * Both flows read this rather than writing a stage of their own, because a
 * planting made by adding a plant and a planting made by setting up are the same
 * record and would otherwise start in two different places.
 *
 * @param source - Where this planting begins.
 * @returns The stage it enters the garden at.
 */
export function startingStageFor(source: 'seed' | 'seedling'): 'sown' | 'seedling' {
  return source === 'seed' ? 'sown' : 'seedling';
}

/**
 * The hours a bed gets, as the space carries them, or no key at all.
 *
 * `not_sure` states no figure, so the key is left off rather than written with
 * one: `sun_hours_estimate` is the hours somebody counted, and a gardener who
 * has told the product they have not watched the bed has counted none. Writing a
 * figure there put a tick against Sunlight on thirty-two of the thirty-five
 * curated crops for exactly the gardener who said they did not know.
 *
 * A spread rather than the key set to undefined, which is what every other
 * absent column on this literal already does: an absent key and a key holding
 * undefined are the same fact and only one of them survives being stored.
 *
 * @param answer - The band the gardener pressed at question three.
 * @returns The one key, or nothing.
 */
function sunAnswered(answer: SunHoursAnswer): { readonly sun_hours_estimate?: number } {
  const hours = sunHoursFrom(answer);
  return hours === undefined ? {} : { sun_hours_estimate: hours };
}

/**
 * The garden space, validated.
 *
 * **Two columns the schema names are left absent, because the captain's
 * playtest of 5 September 2026 stopped setting up asking for either.** Both are
 * optional, so each is left off the literal below rather than written with a
 * value nobody chose.
 *
 * `purpose` is what the bed is for. An absent one costs nothing at all, because
 * both `shortlistFor` callers pass `trying_it` whatever is stored: `facts.ts`
 * passes the literal and `garden/add-planting.ts` passes
 * `SHORTLIST_IS_NOT_NARROWED`. Nothing in the product asks the question either,
 * because the purpose row went with the block the captain took off the space
 * view on 12 September 2026.
 *
 * `aspect_degrees` is which way it faces. Absent already means "not sure which
 * way" on every reader there is: no engine rule reads it, and the four surfaces
 * that draw it all draw that sentence. The cost is stated rather than hidden,
 * because the aspect row on the bed's settings is read-only by the captain's
 * ruling of 24 August 2026, so a bed built here says it does not know which way
 * it faces for the life of the space.
 *
 * @param input - The answers, the units, the day and the catalogue.
 * @returns The space, exactly as the schema accepts it.
 * @throws {ZodError} When the answers cannot make a legal space, which is a
 *         defect in this module rather than something a gardener can cause.
 */
export function spaceFrom(input: SpaceInput): GardenSpace {
  const { id, answers, units } = input;
  const { depthBand, depthCm, lengthBand, lengthCm, widthBand, widthCm } = sizeOf(answers, units);
  const containerId = `${id}-container`;
  const label = spaceLabelFor(answers.containerKind, answers.count);
  const name = spaceName(answers, label);
  const container = {
    id: containerId,
    kind: answers.containerKind,
    // What is in the space, lowered, and never the space's own name. A
    // first space takes the same phrase for both, because one container is
    // the whole of it; a gardener who called their second space "the sunny
    // corner" has named a place rather than described a container, and a
    // container labelled "the sunny corner" would be the app repeating a
    // name back where a description belongs. A second container gets its own
    // label when the Garden tab can add one.
    label: label.toLowerCase(),
    depth_cm: depthCm,
    // The band the gardener pressed, beside the figure it means. The figure is
    // what every rule reads and the band is what a correction re-derives it
    // from, and a container that kept only the figure could not be corrected at
    // all; see `container-size.ts`.
    depth_band: depthBand,
    // Only a bed, and only because its volume is a box the product can
    // multiply out. See `bedVolumeLitres`.
    //
    // The two answers behind that volume are kept beside it from 24 August
    // 2026. They were asked and discarded before that, so a container could
    // state a volume and could never state its own size back, which is what
    // `garden-containers.html` draws a row for each of.
    ...(lengthBand === null || widthBand === null || lengthCm === null || widthCm === null
      ? {}
      : {
          length_cm: lengthCm,
          length_band: lengthBand,
          width_cm: widthCm,
          width_band: widthBand,
          volume_l: bedVolumeLitres(lengthCm, widthCm, depthCm),
        }),
    quantity: answers.count,
    // Whether it already holds its fill is not asked at all, and the key is
    // left off rather than written false: absent is the third answer, it is
    // what every container written before the question existed carries, and
    // `fillVolume` in the engine reads it that way and raises the filling job
    // exactly as it already did. The gardener who really has a full bed
    // clears one job they did not need, and says so on the container's own
    // settings, which is where the answer has always been changed from.
  };
  return gardenSpaceSchema.parse({
    id,
    name,
    exposure: answers.exposure,
    placement: PLACEMENT_BY_EXPOSURE[answers.exposure],
    location: answers.place.location,
    // Question three, which the gardener answered from bands. It was one
    // assumed figure on every space in the product until 25 August 2026, beside
    // a facing screen promising to correct it as things grew and nothing
    // anywhere that could. The band that says nobody has watched the bed writes
    // no figure at all, so the key is left off rather than filled in.
    ...sunAnswered(answers.sunHours),
    // What stands around the bed was two questions until 5 September 2026 and
    // is none now. The column is NOT NULL, so it takes the value that claims
    // nothing rather than being left out: `none` says the sun-hours estimate
    // above is the whole of what is known about the light, which is exactly
    // what a gardener who was never asked has told us. No engine rule reads
    // `shade_level` at all, and `set_space_sun` is where it is answered.
    shade_level: 'none',
    // Not asked, and `none` is what the gardener has told us. A light is a
    // thing somebody buys and knows they bought, so its absence is the only
    // honest starting state.
    grow_light: 'none',
    greenhouse:
      answers.greenhouseStructure === null
        ? undefined
        : greenhouseProfileOf(answers.greenhouseStructure),
    containers: [container],
    // What the gardener chose, and nothing else. What was already standing in
    // the bed was asked here until 5 September 2026 and is not asked now, so a
    // plant the gardener is looking at is written `planned` like every other
    // pick until they say it is in the ground; `garden/already-growing.ts` is
    // still the way in from the Garden tab. The container is divided between
    // the picks, so three crops in one bed are three thirds of it.
    plantings: answers.picks.map((slug) =>
      chosenPlanting({
        id,
        containerId,
        container,
        slug,
        input,
        sharing: answers.picks.length,
      }),
    ),
  });
}

/** Everything one ticked crop needs to become the planting this flow writes. */
interface ChosenPlantingInput {
  readonly id: string;
  readonly containerId: string;
  readonly container: Parameters<typeof plantCountFor>[0]['container'];
  readonly slug: string;
  readonly input: SpaceInput;
  /** How many crops are sharing this one container, which the count divides by. */
  readonly sharing: number;
}

/**
 * One ticked crop, as the planting the garden is written with.
 *
 * A function of its own rather than a callback inside `spaceFrom`, because the
 * struggle has to be read here: what the gardener ticked and how that crop
 * struggles in the bed they just described are two answers to one press, and
 * only the second says whether they are holding a seed or a tray.
 *
 * @param chosen - The identifiers, the container, the crop and the answers.
 * @returns The planting, as the schema accepts it.
 */
function chosenPlanting(chosen: ChosenPlantingInput): unknown {
  const { id, containerId, container, slug, input, sharing } = chosen;
  const crop = input.catalogue[slug];
  const struggle =
    crop === undefined
      ? null
      : struggleFrom(input.answers, input.units, crop, parseIsoDate(input.plannedOn));
  // What the gardener settled on where they were asked, and null where nothing
  // did. `routeFor` reads the answers this flow already gathered, so setting up
  // and adding a plant later write the same two columns from the same press.
  const route = routeFor(input.answers.routes, slug);
  const source = sourceForPick(crop, struggle, route);
  return {
    id: `${id}-${slug}`,
    container_id: containerId,
    crop_slug: slug,
    // Derived from the bed the gardener just described and the crop's own
    // published standing spacing, never the constant 1 this used to write.
    // Every pick goes into the one container this flow builds, so they share
    // it: `plantCountFor` divides the bed between them rather than promising
    // each of them the whole of it. A crop the catalogue has no record for
    // still gets a count, because the fallback reads the container.
    quantity: plantCountFor({ container, crop, sharing }),
    source,
    // Chosen, not yet in the ground, which is exactly what the seeded
    // fixture's next batch of radish carries. The stage follows the beginning
    // rather than being fixed at `sown`: a crop no record ever sows arrives as
    // a plant and starts where a plant starts.
    status: 'planned',
    current_stage_key: startingStageFor(source),
    stage_entered_on: input.plannedOn,
    ...raisedUnderCoverField(crop, source, route),
  };
}
