import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  redrawn,
  timeInvestmentForBand,
  weeklyTimeBudgetSchema,
  withContainer,
  // Aliased, because the fold below states the same answer on the season and the
  // two would otherwise be one name for a container and one for the season that
  // holds it.
  withContainerResting as restedContainer,
  // Aliased for the same reason: this one is the answer on one bed and the fold
  // below is the same answer on the season that holds it.
  withRestedWhileAway as restedWhileAway,
  withResting,
  withSupplyMark,
  type ClimateCell,
  type Container,
  type Forecast,
  type ForecastDay,
  type GardenSpace,
  type GreenhouseThermometer,
  type GreenhouseVentilation,
  type HeldNote,
  type Planting,
  type ReadinessMark,
  type ShadeLevel,
  type SupplyKind,
  type TaskCandidate,
  type TimeInvestment,
} from '@trellis/domain';

import type { ContainerSize } from '../garden/edits';
import { dayOfYear } from './calendar';
import {
  SEEDED_SEASON,
  type WireCandidate,
  type WireReplan,
  type WireReplanAdded,
  type WireSeededDay,
  type WireSeededSeason,
} from '../generated/seeded-season';

/**
 * The season the app draws from, and the one place a wire shape becomes a
 * domain shape.
 *
 * Today the wire is a generated module: `tools/season-seed` runs the real engine
 * over the curated data one day at a time and writes down what it released. The
 * app has no scheduler and no database read yet, so this stands in for both.
 *
 * When the scheduler lands, the rows arrive from Supabase in exactly this shape,
 * with the two window dates as ISO strings, and only `loadSeason` changes.
 * Everything above it already reads a domain type.
 */

/** One day of the season, with its candidates in the shape the engine speaks. */
export interface SeededDay {
  /** The calendar date, in the garden's own timezone. */
  readonly date: string;
  /** What the engine released into this day, in generation order. */
  readonly released: readonly TaskCandidate[];
  /**
   * Why the day did not ask for the rest, in the closed vocabulary and never in
   * the engine's own words.
   *
   * The one field on this shape that needs no reviving, because every date in it
   * is already a calendar day rather than an instant. `day/held.ts` is what reads
   * it, and `@trellis/domain`'s `held.ts` says why the set is closed.
   */
  readonly held: readonly HeldNote[];
  /**
   * What this day released and a later rebuild took back.
   *
   * A weather card the fresh generator no longer proposes, or one a sharper
   * candidate replaced. Nothing on any screen draws it: `releasedBy` in
   * `day/day.ts` reads `released` alone, so the card is off the plan the moment
   * it lands here.
   *
   * **It is kept rather than deleted, and the difference is the gardener's
   * week.** The days behind today are handed back to the engine as the work the
   * garden is already carrying, and `releasedInTheWeekBefore` counts every one
   * of them, so a card that really did go out goes on spending the slot it
   * spent. That is what the account counts through `countReleasedThisWeek` and
   * what the season simulator counts, and until 29 August 2026 the device was
   * the odd one out. See `SeededDay.withdrawn` in `packages/task-engine`.
   */
  readonly withdrawn: readonly TaskCandidate[];
}

/**
 * Where a season came from, which decides whether the app owes the database
 * anything.
 *
 * `device` means the season was replayed on the phone, out of the engine, from
 * the gardener's own coordinate at the end of onboarding. Nothing in it is a row
 * anywhere: there is no scheduler yet, so no `tasks` row exists for any of these
 * jobs and an answer has nowhere to be sent. It is written on the device, read
 * from the device, and complete on its own.
 *
 * `database` means the rows are real, and it is what makes the outbox drain.
 * The scheduler slice is what first sets it, at the seam `seasonFromWire` is,
 * and nothing above that line changes when it does.
 *
 * A flag rather than a guess. An outbox that drained whenever it had a network
 * would post every answer of a device-built season at a database that has never
 * heard of any of those task identifiers, and would take a refusal for each one.
 */
export type SeasonOrigin = 'device' | 'database';

/**
 * The gardener's spaces, which is always at least one.
 *
 * A tuple with a rest rather than a plain array, because the account facts every
 * screen reads off a space are the same on all of them: where the garden is, its
 * timezone and its country. A season with nothing in it is not a season, so the
 * first space is a value here rather than something twelve readers each guard
 * against.
 */
export type Spaces = readonly [GardenSpace, ...GardenSpace[]];

/** Everything the app was given about the gardener's garden. */
export interface Season {
  readonly origin: SeasonOrigin;
  /**
   * The gardener's spaces, in the order they were added.
   *
   * A list even where there is one. Adding a space re-plans every space under
   * the one shared weekly budget, so a season is a statement about a garden
   * rather than about a bed, and `garden/garden.ts` is what turns it into the
   * surface the Garden tab draws.
   */
  readonly spaces: Spaces;
  /**
   * The curated record behind every crop this garden has planted.
   *
   * A map rather than the artefact's object, because every reader wants one
   * record by slug and none of them wants to know that a missing key and an
   * inherited property look the same on a plain object.
   */
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  /** What the terrain guard said about this place, or null where it said nothing. */
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  /**
   * How much time the gardener said they would give, or null where nobody asked.
   *
   * Null for the seeded garden, which is a fixture with nobody behind it, and
   * for nothing else: setting up's own time question has no skip. It is read
   * when a plan is rebuilt, because a rebuild has to spend the same week the
   * first plan was built against rather than a fresh one.
   *
   * The three parts the gardener gave rather than the minutes a week the
   * planner reasons in, because what they said is what a surface has to be able
   * to say back to them and the crossing is one call away.
   */
  readonly timeInvestment: TimeInvestment | null;
  /**
   * What the last rebuild of this plan moved, or null where it never happened.
   *
   * Read by the day and by nothing else. Adding a space re-plans from today
   * across every space under the one shared weekly budget, so work already
   * promised can move, and the captain's decision of 12 August 2026 requires the
   * gardener be told rather than have the plan quietly rewritten. See
   * `season/replan.ts`, which is what writes it, and `notice.ts`, which decides
   * when it still has anything to say.
   */
  readonly replan: WireReplan | null;
  readonly days: readonly SeededDay[];
}

/** Turns the two window dates back into instants. */
function reviveCandidate(wire: WireCandidate): TaskCandidate {
  return {
    ...wire,
    window_start: new Date(wire.window_start),
    window_end: new Date(wire.window_end),
  };
}

function reviveDay(wire: WireSeededDay): SeededDay {
  return {
    date: wire.date,
    released: wire.released.map(reviveCandidate),
    held: wire.held,
    withdrawn: wire.withdrawn.map(reviveCandidate),
  };
}

/**
 * The spaces a wire season names, refusing one that names none.
 *
 * This is the check `use-season.ts` leans on. A stored value it cannot speak is
 * discarded rather than repaired, and onboarding is always a safe place to land,
 * so a season with an empty list of spaces has to fail here rather than reach a
 * screen that would draw a garden with no garden in it.
 *
 * @param wire - The season as it was written down.
 * @returns Its spaces, in order.
 * @throws {Error} When it names no space at all.
 */
function spacesOf(wire: WireSeededSeason): Spaces {
  const [first, ...rest] = wire.spaces;
  if (first === undefined) throw new Error('A season names no garden space.');
  return [first, ...rest];
}

/**
 * The wire season as domain types.
 *
 * @param wire - The season as it was written down.
 * @returns The same season, with every window as an instant.
 * @throws {Error} When the wire names no garden space.
 */
function reviveSeason(wire: WireSeededSeason): Season {
  return {
    // Every season the app can read today was built on the phone. The wire shape
    // carries no origin of its own, because the shape is the same either way and
    // where it came from is a fact about the reader rather than about the rows.
    origin: 'device',
    spaces: spacesOf(wire),
    crops: new Map(Object.entries(wire.crops)),
    climate: wire.climate,
    climateWarning: wire.climateWarning,
    forecast: wire.forecast,
    timeInvestment: wire.timeInvestment,
    replan: wire.replan,
    days: wire.days.map(reviveDay),
  };
}

/**
 * Every candidate the season holds, keyed by the identifier an answer carries.
 *
 * Two readers, and they want it for the same reason: an answer and a question
 * both name a job by identifier and neither carries the job itself. The diary
 * resolves a completion months after the day it happened on, and a confirmation
 * resolves the job it asks about, which by definition sits on an earlier day
 * than the question does.
 *
 * @param season - The whole season.
 * @returns Every released candidate, by identifier.
 */
export function candidatesById(season: Season): ReadonlyMap<string, TaskCandidate> {
  const byId = new Map<string, TaskCandidate>();
  for (const day of season.days) {
    for (const candidate of day.released) byId.set(candidate.id, candidate);
  }
  return byId;
}

/**
 * The season the app opens on before anybody has grown anything.
 *
 * The seeded garden, which is what the visual harness photographs and what a
 * developer sees with no store on the device. A gardener never reaches it:
 * onboarding writes their own season and `use-season.ts` is what reads it.
 *
 * @returns The seeded season, revived.
 */
export function loadSeason(): Season {
  return reviveSeason(SEEDED_SEASON);
}

/**
 * The space a job belongs to, or null where the season no longer holds it.
 *
 * A job names its space by identifier, because that is what a `tasks` row
 * carries and what the wire carries with it. Three surfaces resolve it: the
 * detail view, which reads the crop record behind the planting; the diary, which
 * says where the work happened; and the garden, which draws it.
 *
 * Null rather than the first space, because every reader here is naming one
 * particular place and landing on a different one would be a sentence about the
 * wrong bed. `garden/garden.ts` is the one reader that does fall back, and it
 * says why.
 *
 * @param season - The season.
 * @param spaceId - The `garden_space_id` the job carries.
 * @returns The space, or null.
 */
export function spaceIn(season: Season, spaceId: string): GardenSpace | null {
  return season.spaces.find((space) => space.id === spaceId) ?? null;
}

/**
 * A stored season as domain types.
 *
 * The seam the whole file exists for. Onboarding writes a season down in the
 * wire shape, exactly as `tools/season-seed` writes the seeded one and exactly
 * as Supabase will hand one over, and this is where it becomes something the
 * app can draw.
 *
 * @param wire - The season as it was stored.
 * @returns The same season, with every window as an instant.
 * @throws {Error} When the wire names no garden space.
 */
export function seasonFromWire(wire: WireSeededSeason): Season {
  return reviveSeason(wire);
}

/**
 * The stored season with one space written again.
 *
 * Every writer below differs only in what it does to the one space, so the rule
 * they share lives here: a space the identifier does not name leaves the season
 * exactly as it was, and handing back the same object is what stops the write
 * effect firing on a change that did not happen.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - Which space the gardener was looking at.
 * @param remake - What that space becomes.
 * @returns The season, with that space rewritten.
 */
function withSpaceRemade(
  wire: WireSeededSeason,
  spaceId: string,
  remake: (space: GardenSpace) => GardenSpace,
): WireSeededSeason {
  if (!wire.spaces.some((space) => space.id === spaceId)) return wire;
  return {
    ...wire,
    spaces: wire.spaces.map((space) => (space.id === spaceId ? remake(space) : space)),
  };
}

/**
 * The stored season with one answer changed on one space.
 *
 * A field folded over the space, which is every answer on this road but the sun:
 * a fold can add a field and can never take one away, and the sun is the one
 * answer that has to be able to. See `withSpaceSun`.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - Which space the gardener was looking at.
 * @param answer - The one field that moved.
 * @returns The season, with that answer on that space.
 */
function withSpaceAnswer(
  wire: WireSeededSeason,
  spaceId: string,
  answer: Partial<GardenSpace>,
): WireSeededSeason {
  return withSpaceRemade(wire, spaceId, (space) => ({ ...space, ...answer }));
}

/**
 * The stored season with one space called something else.
 *
 * The wire and not the drawn season, because the wire is what is written back
 * to the device and rebuilding one from the other would be a second shape of
 * the same thing; and the same object back where the identifier names nothing,
 * so the write effect does not fire on a change that did not happen. Every
 * other answer about a bed on this road is in that same shape.
 *
 * Nothing else moves, and that is the whole of it. A name is the gardener's own
 * word for a place and is read by no rule in the engine: every task, every
 * planting and every diary entry names the space by its identifier, so a bed
 * that was called one thing and is now called another keeps the lot. The three
 * surfaces that state a space's name -- the card on the garden overview, the
 * space that card opens and the bar over a pushed screen -- all read it off the
 * season, so all three follow
 * with nothing else to keep in step.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - Which space the gardener was looking at.
 * @param name - What they call it, trimmed by `nameGiven` before it arrives.
 * @returns The season, with that name on that space.
 */
export function withSpaceName(
  wire: WireSeededSeason,
  spaceId: string,
  name: string,
): WireSeededSeason {
  return withSpaceAnswer(wire, spaceId, { name });
}

/**
 * The stored season with one container called something else.
 *
 * The container is found inside the space that holds it rather than across the
 * whole garden, because that is how a caller names it: the row that opens the
 * screen is drawn on one space. A space or a container the identifiers do not
 * name leaves the season exactly as it was.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space the container stands in.
 * @param containerId - Which container the gardener named.
 * @param label - What they call it, trimmed by `nameGiven` before it arrives.
 * @returns The season, with that name on that container.
 */
export function withContainerLabel(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  label: string,
): WireSeededSeason {
  return withContainerAnswer(wire, spaceId, containerId, { label });
}

/**
 * The stored season with one answer changed on one container.
 *
 * The container is found inside the space that holds it rather than across the
 * whole garden, because that is how a caller names it: every row that opens one
 * of these screens is drawn on one space. A space or a container the identifiers
 * do not name leaves the season exactly as it was, which is what stops the write
 * effect firing on a change that did not happen.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space the container stands in.
 * @param containerId - Which container the gardener answered about.
 * @param answer - The fields that moved.
 * @returns The season, with that answer on that container.
 */
function withContainerAnswer(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  answer: Partial<Container>,
): WireSeededSeason {
  const held = wire.spaces.find((one) => one.id === spaceId);
  if (held?.containers.some((one) => one.id === containerId) !== true) return wire;
  return {
    ...wire,
    spaces: wire.spaces.map((one) =>
      one.id === spaceId
        ? {
            ...one,
            containers: one.containers.map((container) =>
              container.id === containerId ? { ...container, ...answer } : container,
            ),
          }
        : one,
    ),
  };
}

/**
 * The stored season with one container's three size answers changed.
 *
 * Every figure and every band together rather than one at a time, because the
 * volume is derived from three of the figures and a bed carrying a length the
 * volume does not agree with is a bed the crop shortlist would size wrongly.
 * `ContainerSize` is the shape the account's own setter takes for the same
 * reason.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space the container stands in.
 * @param containerId - Which container the gardener resized.
 * @param size - The three answers and the volume they make.
 * @returns The season, with that size on that container.
 */
export function withContainerSize(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  size: ContainerSize,
): WireSeededSeason {
  return withContainerAnswer(wire, spaceId, containerId, {
    depth_cm: size.depthCm,
    ...(size.depthBand === null ? {} : { depth_band: size.depthBand }),
    ...(size.lengthCm === null ? {} : { length_cm: size.lengthCm }),
    ...(size.lengthBand === null ? {} : { length_band: size.lengthBand }),
    ...(size.widthCm === null ? {} : { width_cm: size.widthCm }),
    ...(size.widthBand === null ? {} : { width_band: size.widthBand }),
    ...(size.volumeL === null ? {} : { volume_l: size.volumeL }),
  });
}

/**
 * The stored season with one container group holding a different number.
 *
 * A group of identical containers is one record with a count on it, everywhere
 * in this product, so a gardener who takes one of two beds away changes this
 * rather than removing anything. `garden-containers.html` argues that at length.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space the containers stand in.
 * @param containerId - Which group the gardener counted.
 * @param quantity - How many real containers the record stands for.
 * @returns The season, with that count on that group.
 */
export function withContainerQuantity(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  quantity: number,
): WireSeededSeason {
  return withContainerAnswer(wire, spaceId, containerId, { quantity });
}

/**
 * The stored season with one container said to hold its fill, or not to.
 *
 * `already_filled` is a fact about the container rather than a description of
 * what is in it, which is why it is not `growing_medium`: a gardener knows
 * perfectly well whether the bed is full and very often could not name the mix.
 * `fillVolume` in the engine reads both and raises no filling job for a
 * container answering either.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space the container stands in.
 * @param containerId - Which container the gardener answered about.
 * @param filled - What they said.
 * @returns The season, with that answer on that container.
 */
export function withContainerFilled(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  filled: boolean,
): WireSeededSeason {
  return withContainerAnswer(wire, spaceId, containerId, { already_filled: filled });
}

/**
 * The stored season with one thing in a bed rested, or tended again.
 *
 * The same answer `withSpaceResting` folds one level down, and the same two
 * directions on one writer. `withContainerResting` in the domain is what states
 * the field, so nothing here compares `resting_since` itself.
 *
 * Nothing else moves, exactly as nothing else moves when a bed rests: the plants
 * are still in it, the diary still holds everything that happened in it, and the
 * plan is what the caller rebuilds. The bed's own `resting_since` is untouched
 * and is never derived from its containers; see `garden/resting.ts`.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space the container stands in.
 * @param containerId - Which container the gardener answered about.
 * @param since - The day it was rested, or null where it is being tended again.
 * @returns The season, with that answer on that container.
 */
export function withContainerResting(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  since: string | null,
): WireSeededSeason {
  const held = wire.spaces.find((one) => one.id === spaceId);
  const container = held?.containers.find((one) => one.id === containerId);
  if (container === undefined) return wire;
  const rested = restedContainer(container, since);
  if (rested === container) return wire;
  return {
    ...wire,
    spaces: wire.spaces.map((one) =>
      one.id === spaceId
        ? {
            ...one,
            containers: one.containers.map((each) => (each.id === containerId ? rested : each)),
          }
        : one,
    ),
  };
}

/**
 * The stored season with one more thing to plant in, in one space.
 *
 * Appended rather than sorted in, because the order of a space's containers is
 * the order they were described in and the drawing packs them in that order: a
 * container inserted in the middle would move every bed already in the picture.
 *
 * **The plants arrive with it rather than after it.** A container the gardener
 * says already has something growing in it is one fact rather than two, so one
 * fold writes both and one rebuild draws the plan on the garden that fact made.
 * Two writes would rebuild twice, and the first of those rebuilds would be a
 * plan for a bed the product had just been told is empty. The list is empty on
 * every container described as empty, which is the ordinary case.
 *
 * The curated records go in beside them, because the rebuild reads the season's
 * own catalogue and a crop that entered the garden here may be one no other bed
 * holds. A record already in the season is left as it stands.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space it goes in.
 * @param container - The container, already carrying the identity it was minted with.
 * @param growing - The plants the gardener says are already in it, which may be none.
 * @param crops - The curated record behind each of them, keyed by slug.
 * @returns The season, with that container and its plants in that space.
 */
export function withContainerAdded(
  wire: WireSeededSeason,
  spaceId: string,
  container: Container,
  growing: readonly Planting[] = [],
  crops: ReadonlyMap<string, CropRecord> = new Map(),
): WireSeededSeason {
  const held = wire.spaces.find((one) => one.id === spaceId);
  if (held === undefined) return wire;
  const added = withSpaceAnswer(wire, spaceId, {
    containers: [...held.containers, container],
    plantings: [...held.plantings, ...growing],
  });
  return { ...added, crops: { ...Object.fromEntries(crops), ...added.crops } };
}

/**
 * The stored season with one space rested, or tended again.
 *
 * Both directions on one writer, because they are one answer to one question and
 * the row on the settings screen is one press either way. `withResting` in the
 * domain is what states the field, so nothing here compares `resting_since`
 * itself.
 *
 * Nothing else moves: the plants are still in the bed, the diary still holds
 * everything that happened in it, and the plan is what the caller rebuilds. See
 * `restedSeason`.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - Which space the gardener was looking at.
 * @param since - The day it was rested, or null where it is being tended again.
 * @returns The season, with that answer on that space.
 */
export function withSpaceResting(
  wire: WireSeededSeason,
  spaceId: string,
  since: string | null,
): WireSeededSeason {
  const held = wire.spaces.find((one) => one.id === spaceId);
  if (held === undefined) return wire;
  const rested = withResting(held, since);
  return rested === held
    ? wire
    : { ...wire, spaces: wire.spaces.map((one) => (one.id === spaceId ? rested : one)) };
}

/**
 * The stored season with every bed the product rested itself, on the morning
 * back.
 *
 * One fold over the whole garden rather than one per bed, because the answer is
 * one answer about the garden: `bedsRestedWhileAway` decides which beds it
 * reaches and it reaches all of the tended ones or none. Folding them one at a
 * time would rebuild the plan once per bed.
 *
 * `withRestedWhileAway` in the domain is what states the two fields, so nothing
 * here compares either of them, and a bed the gardener already rested is handed
 * back untouched by that same function. A garden where no bed moved is handed
 * back as it stands, so nothing rebuilds.
 *
 * @param wire - The season as it is stored.
 * @param spaceIds - The beds to rest.
 * @param on - The morning back, as `YYYY-MM-DD`.
 * @returns The season, with those beds resting.
 */
export function withRestedWhileAway(
  wire: WireSeededSeason,
  spaceIds: readonly string[],
  on: string,
): WireSeededSeason {
  const resting = new Set(spaceIds);
  const spaces = wire.spaces.map((one) => (resting.has(one.id) ? restedWhileAway(one, on) : one));
  // Compared rather than flagged as the map runs, because the identity is the
  // whole point of the answer: a season handed back unchanged is what stops the
  // store rebuilding the plan on a morning where no bed moved.
  const moved = spaces.some((one, index) => one !== wire.spaces[index]);
  return moved ? { ...wire, spaces } : wire;
}

/**
 * The stored season with the day the offer to rest a bed was drawn.
 *
 * The offer counts its four weeks of silence from the last day anything was
 * said, and being asked is something the product said, so a gardener who has
 * been asked once is not asked again until another whole four weeks have gone
 * by. See `lastSpokenDay` in `garden/offer-to-rest.ts`.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The bed the offer was about.
 * @param on - The day it was drawn, as `YYYY-MM-DD`.
 * @returns The season, with that day on that space.
 */
export function withRestOffered(
  wire: WireSeededSeason,
  spaceId: string,
  on: string,
): WireSeededSeason {
  return withSpaceAnswer(wire, spaceId, { rest_offered_on: on });
}

/**
 * The stored season with the day the gardener said they are still tending a bed.
 *
 * A separate field from the day the offer was drawn, because they are two facts
 * and only one of them is the gardener's: the product asking says nothing about
 * the bed, and the answer says the bed is being tended. One field would let the
 * asking count as the answer.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The bed they answered about.
 * @param on - The day they said it, as `YYYY-MM-DD`.
 * @returns The season, with that day on that space.
 */
export function withStillTending(
  wire: WireSeededSeason,
  spaceId: string,
  on: string,
): WireSeededSeason {
  return withSpaceAnswer(wire, spaceId, { still_tending_said_on: on });
}

/**
 * The stored season with one space's sun answer corrected.
 *
 * Two fields rather than one, because onboarding asks the question once and
 * writes both: the figure the engine plans against, and the word the gardener
 * used, which is what the screen opens on. Writing one without the other would
 * leave a bed holding a figure and a word that disagree.
 *
 * **A bed nobody has watched loses the figure rather than keeping the old one**,
 * which is why this rebuilds the space instead of folding one field over it:
 * `not_sure` states no hours, so the key has to go, and a merge can only add.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - Which space the gardener was looking at.
 * @param hours - How many hours of sun it gets, or undefined where they said
 *        they have not watched it.
 * @param shade - What they called that.
 * @returns The season, with both answers on that space.
 */
export function withSpaceSun(
  wire: WireSeededSeason,
  spaceId: string,
  hours: number | undefined,
  shade: ShadeLevel,
): WireSeededSeason {
  return withSpaceRemade(wire, spaceId, (space) => withSun(space, hours, shade));
}

/**
 * One space with the sun answered, and no figure where none was given.
 *
 * The key is taken off rather than written as undefined, because the two are not
 * the same object: `Object.keys` and `Object.hasOwn` both find a key that holds
 * undefined, and `gardenSpaceSchema` accepts either and carries the difference
 * straight through rather than normalising it away. So nothing downstream takes
 * the key off on this function's behalf, and a space that has to read as holding
 * no figure has to be built without one.
 *
 * @param space - The space as it stands.
 * @param hours - The hours, or undefined where nobody has watched the bed.
 * @param shade - The word the answer came with.
 * @returns The space.
 */
function withSun(space: GardenSpace, hours: number | undefined, shade: ShadeLevel): GardenSpace {
  const said: GardenSpace = { ...space, shade_level: shade };
  if (hours !== undefined) return { ...said, sun_hours_estimate: hours };
  delete said.sun_hours_estimate;
  return said;
}

/**
 * The stored season with one greenhouse's fittings answered.
 *
 * The greenhouse profile is a record of its own on the space, so the two are
 * folded into whatever is already there rather than replacing it. A space with
 * no profile is not a greenhouse and leaves the season exactly as it was, which
 * is the same refusal every writer here makes on an identifier that names
 * nothing.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - Which house the gardener was looking at.
 * @param fitted - The one fitting that moved.
 * @returns The season, with that fitting on that house.
 */
export function withGreenhouseFitting(
  wire: WireSeededSeason,
  spaceId: string,
  fitted:
    | { readonly thermometer: GreenhouseThermometer }
    | { readonly ventilation: GreenhouseVentilation },
): WireSeededSeason {
  const glass = wire.spaces.find((one) => one.id === spaceId)?.greenhouse;
  if (glass === undefined) return wire;
  return withSpaceAnswer(wire, spaceId, { greenhouse: { ...glass, ...fitted } });
}

/**
 * The stored season with one group's count changed.
 *
 * The same shape `withSpaceName` above is in, and for the same reasons: the
 * wire and not the drawn season, and the same object back where the identifiers
 * name nothing, so the write effect does not fire on a change that did not
 * happen.
 *
 * **The new count is a function of the old one rather than a number.** Two
 * commits of the `Add more` form inside one tick add twice, and a caller that
 * worked the total out from the season its own render was drawn with would land
 * the second press on the first one's starting number. That is the rule
 * `useUnitPreferences`, `useGarden` and `RecordProvider` are each built on, and
 * this is the same rule reaching one field deeper: the fold has to happen where
 * the current value is, which is here.
 *
 * **The planting's own quantity and nothing else.** A count is what the gardener
 * knows and the product does not: onboarding writes one plant per crop ticked,
 * "because the gardener ticked a crop and not a number of plants", and this is
 * where it becomes a real count. The plan on the device is left exactly as it
 * stands, which is a stated limit rather than an oversight: rebuilding it needs
 * a forecast reaching forward from today, that is a network fetch, and a bed in
 * a garden with no signal is precisely where this is answered. The next flow
 * that fetches one rebuilds the plan around the counts by then standing.
 *
 * **One family states a count, so one family can be seen to lag.** `acquire`
 * sums each planting's quantity into the figure it asks the gardener to buy,
 * and a task already released holds the figure it was released with. So a
 * gardener who steps a group from four to forty sees forty in the badge beside
 * the radish and the old number on the acquisition card underneath it until the
 * plan is next rebuilt. That is the honest reading of what happened rather than a
 * defect to paper over: the shopping list was written when it was written, and
 * a task that silently restated itself would be the product pretending it had
 * asked for forty all along. Nothing else on the day quotes a plant count.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space the gardener was looking at.
 * @param plantingId - The group they pressed.
 * @param next - What the count becomes, given what it is now.
 * @returns The season, with that count on that planting.
 */
export function withPlantingCount(
  wire: WireSeededSeason,
  spaceId: string,
  plantingId: string,
  next: (count: number) => number,
): WireSeededSeason {
  const space = wire.spaces.find((held) => held.id === spaceId);
  if (space?.plantings.some((planting) => planting.id === plantingId) !== true) return wire;
  return {
    ...wire,
    spaces: wire.spaces.map((held) =>
      held.id === spaceId
        ? {
            ...held,
            plantings: held.plantings.map((planting) =>
              planting.id === plantingId
                ? { ...planting, quantity: next(planting.quantity) }
                : planting,
            ),
          }
        : held,
    ),
  };
}

/**
 * The season with what the gardener said about owning one thing for one plant.
 *
 * The mark lives on the planting, keyed on the supply, because that is where the
 * engine reads it and it is the row a table will hold. It was kept in a store of
 * its own on the device until 20 August 2026, keyed on the plant alone, which
 * made it a second answer to a question the garden was already holding in a shape
 * no rule could read.
 *
 * The plan is left exactly as it stands, which is the stated limit
 * `withPlantingCount` above states for the same reason: rebuilding it is what
 * `stock` does, and the one mark this write carries today is the container,
 * which no rule in the engine reads at all.
 *
 * A space or a plant the identifier does not name leaves the season untouched.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space the plant stands in.
 * @param plantingId - The plant the mark is about.
 * @param supply - The kind of supply being answered about.
 * @param mark - What the gardener said.
 * @returns The season, with that mark on that planting.
 */
export function withSupplyMarked(
  wire: WireSeededSeason,
  spaceId: string,
  plantingId: string,
  supply: SupplyKind,
  mark: ReadinessMark,
): WireSeededSeason {
  const spaces = wire.spaces.map((held) =>
    held.id === spaceId ? { ...held, plantings: held.plantings.map(marked) } : held,
  );
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };

  /** The plant this answer is about, marked, and every other one untouched. */
  function marked(planting: Planting): Planting {
    return planting.id === plantingId ? withSupplyMark(planting, supply, mark) : planting;
  }
}

/**
 * The season with a plant standing in a different container.
 *
 * The one write behind a card that calls for a move, which the captain settled
 * on 24 August 2026. It changes where the plant lives and nothing else: the
 * status, the stage, the day it was sown, what has been watered, what has been
 * hardened off and every mark the gardener has given about it all travel with
 * it, because a move is not an ending and takes nothing away.
 *
 * Unlike `withSupplyMarked` above, the plan does have to be rebuilt afterwards,
 * and the caller is what does it: the container is what the watering depth is
 * measured over, what the plant counts are drawn from and what the fill job is
 * raised against, so a move that left the plan alone would go on watering the
 * bed the plant has left. `movePlanting` on the season store is that caller.
 *
 * A space or a plant the identifier does not name leaves the season untouched,
 * and so does a move to the container the plant is already in.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - The space the plant stands in.
 * @param plantingId - The plant being moved.
 * @param containerId - The container it now stands in.
 * @returns The season, with that plant in that container.
 */
export function withPlantingMoved(
  wire: WireSeededSeason,
  spaceId: string,
  plantingId: string,
  containerId: string,
): WireSeededSeason {
  const spaces = wire.spaces.map((held) =>
    held.id === spaceId ? { ...held, plantings: held.plantings.map(moved) } : held,
  );
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };

  /** The plant this answer is about, moved, and every other one untouched. */
  function moved(planting: Planting): Planting {
    return planting.id === plantingId ? withContainer(planting, containerId) : planting;
  }
}

/**
 * A season read off the device, lifted into the shape this version speaks.
 *
 * Storage is versioned by its key, so anything found under it was written by a
 * build that spoke a shape close enough to lift. A plan that was never rebuilt
 * has nothing to say about what moved, so that field takes the value that
 * claims nothing. The week is the field that can be recovered: a build before
 * this one recorded a band, and a band names an amount, a unit and a period, so
 * it is crossed rather than thrown away and the gardener keeps the week they
 * answered with nothing on any screen to say it moved.
 *
 * It ends on `seasonFromWire`, which is what proves the lifted value is
 * readable rather than merely shaped like a season.
 *
 * @param raw - Whatever `JSON.parse` made of the stored string.
 * @returns The season, in this version's shape.
 * @throws {Error} When it is not a season this version can speak, which is what
 *         sends the gardener back to onboarding rather than into a broken tab.
 */
export function storedSeasonFrom(raw: unknown): WireSeededSeason {
  if (typeof raw !== 'object' || raw === null) throw new Error('A stored season is not an object.');
  return liftedSeason(raw as Readonly<Record<string, unknown>>);
}

/** The stored fields, with the ones that may be absent filled in. */
function liftedSeason(stored: Readonly<Record<string, unknown>>): WireSeededSeason {
  const wire = {
    ...withoutTheBand(stored),
    timeInvestment: liftedInvestment(stored),
    replan: liftedReplan(stored['replan']),
  } as WireSeededSeason;
  const lifted = {
    ...wire,
    spaces: wire.spaces.map(liftedSpace),
    days: wire.days.map(liftedDay),
  };
  seasonFromWire(lifted);
  return lifted;
}

/**
 * How much time a stored season was planned against, however it was recorded.
 *
 * A build before this one wrote a band and this one writes the three parts, so
 * a season already on a phone carries whichever its own build spoke and both
 * have to lift to the same answer. The band is read only where there is no
 * figure beside it, because a season written by this build carries the figure
 * the gardener really gave and a band is the coarser statement of it.
 *
 * @param stored - The season as it was stored.
 * @returns What the gardener gave, or null where nobody was asked.
 */
function liftedInvestment(stored: Readonly<Record<string, unknown>>): TimeInvestment | null {
  const said = stored['timeInvestment'] as TimeInvestment | null | undefined;
  return said ?? investmentForStoredBand(stored['timeBudget']);
}

/**
 * The band an older build stored, crossed to what the gardener gave.
 *
 * Parsed rather than cast, which is the one departure this seam makes from the
 * rule above it: the table is keyed on the five bands and a value that is not
 * one of them would index it to nothing, so a season nobody can account for
 * would come back carrying an answer that is neither a figure nor null.
 *
 * @param band - Whatever was stored under the retired field.
 * @returns What that band is worth a week, or null where it is not a band.
 */
function investmentForStoredBand(band: unknown): TimeInvestment | null {
  const said = weeklyTimeBudgetSchema.safeParse(band);
  return said.success ? timeInvestmentForBand(said.data) : null;
}

/**
 * The stored fields with the band taken out, once it has been read.
 *
 * `liftedInvestment` has already crossed it to the figure the season now
 * carries, so what would be left is a second and coarser statement of one
 * answer. It would be written back on every store for the life of the install,
 * and a reader meeting both would have no way to tell which of them the plan in
 * front of them was really built against.
 *
 * @param stored - The season as it was stored.
 * @returns The same fields, without the retired one.
 */
function withoutTheBand(stored: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const rest = { ...stored };
  delete rest['timeBudget'];
  return rest;
}

/**
 * One stored day, with the field that may be absent filled in.
 *
 * `withdrawn` arrived on 29 August 2026 and every plan written before that day
 * carries no field at all, so it is lifted here for the reason `jobs_done` is:
 * a stored season is cast rather than parsed, so nothing downstream may be left
 * guarding against an absence this seam can settle once. A plan written before
 * the day the device could take a card back has taken none.
 *
 * @param day - The day as it was stored.
 * @returns The day, carrying the field.
 */
function liftedDay(day: WireSeededDay): WireSeededDay {
  return { ...day, withdrawn: (day as { withdrawn?: readonly WireCandidate[] }).withdrawn ?? [] };
}

/**
 * One stored space, with the planting field that may be absent filled in and
 * every container's size worked out again.
 *
 * `jobs_done` arrived on 21 August 2026 and every garden written before that day
 * carries no field at all, so it is lifted here for the reason `timeInvestment`
 * and `replan` are: a stored season is cast rather than parsed, so the schema's own
 * default never runs over it and nothing downstream may be left guarding against
 * an absence this seam can settle once.
 *
 * **The sizes are re-derived here because this is where a season is lifted.** A
 * container keeps the band the gardener pressed beside the centimetres that band
 * means, so the day the derivation moves, every container already on a phone
 * moves with it and the season is lifted rather than thrown away. That is the
 * same choice the week the plan was built against takes one helper above. A
 * container somebody stated a figure for comes back exactly as it was stored,
 * because there is no rule between the gardener and that figure to change.
 *
 * @param space - The space as it was stored.
 * @returns The space, with every plant carrying the field and every container
 *          stating the figures its own answers come to.
 */
function liftedSpace(space: GardenSpace): GardenSpace {
  return {
    ...space,
    containers: space.containers.map(redrawn),
    plantings: space.plantings.map((planting) => ({
      ...planting,
      jobs_done: storedJobs(planting),
    })),
  };
}

/**
 * What a stored plant holds under `jobs_done`, which may be nothing at all.
 *
 * The type says the field is always there, because every plant this product
 * builds today carries it. A plant written to a device before 21 August 2026
 * does not, and this is the one place that is true, so the absence is stated
 * here as a cast rather than left for every reader downstream to guard against.
 *
 * @param planting - The plant as it was stored.
 * @returns Its finished one-time jobs, or none.
 */
function storedJobs(planting: Planting): Planting['jobs_done'] {
  return (planting as { jobs_done?: Planting['jobs_done'] }).jobs_done ?? [];
}

/**
 * A stored account of the last rebuild, with the two fields it may not carry.
 *
 * Adding a space was the only thing that rebuilt a plan until adding a plant
 * existed, so every account written before the noun was a slot is an account of
 * a space and one of them. That is a fact rather than a default filling a gap,
 * which is why this one is lifted and the week above it is not. The day the
 * line was said is the other, and the helper under this says what it lifts from.
 *
 * The account is rebuilt rather than spread over, because a stored season is
 * written back whole: a field carried forward out of habit would outlive every
 * reader it ever had.
 *
 * @param stored - Whatever was under `replan`.
 * @returns The account, or null where there was none.
 */
function liftedReplan(stored: unknown): WireReplan | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const held = stored as Readonly<Record<string, unknown>>;
  return {
    saidOn: liftedSaidOn(held),
    movedJobs: held['movedJobs'] as number,
    added: (held['added'] ?? ONE_SPACE) as WireReplanAdded,
  };
}

/**
 * The day this rebuild's line was said, out of an account that may predate it.
 *
 * An account written before the line had a life of its own carries the day the
 * rebuild happened instead, and under that build the line was drawn on that day
 * and on no other. So it lifts to that day exactly: the reading loses nothing
 * the gardener could have seen, and lifting to never said would have a rebuild
 * from three weeks ago announce itself the next morning.
 *
 * @param held - The stored account.
 * @returns The day the line was said, or null where it has not been.
 */
function liftedSaidOn(held: Readonly<Record<string, unknown>>): string | null {
  return (held['saidOn'] ?? held['on'] ?? null) as string | null;
}

/** What a rebuild with no noun on it was about, which is one space. */
const ONE_SPACE: WireReplanAdded = { noun: 'space', count: 1 };

/**
 * The stored season with the plan-moved line recorded as said.
 *
 * The one write behind `scenario-add-space.html`'s rule that the line "is said
 * once, on the first day it is seen, and then never": the date goes down the
 * first time the day draws the line and is never rewritten, so the line stands
 * for the rest of that day and is gone by the morning after.
 *
 * The wire and not the drawn season, for the same reason `withSpaceName`
 * above is, and the same object back where there is nothing to record, so the
 * write effect does not fire on a change that did not happen. A rebuild that
 * already carries a date is one of those: it has reported itself, and a second
 * report is exactly what the one-way value exists to prevent.
 *
 * @param wire - The season as it is stored.
 * @param today - The day the line was drawn, as the phone's own calendar states it.
 * @returns The season, with that day on the rebuild.
 */
export function withPlanMovedSaid(wire: WireSeededSeason, today: string): WireSeededSeason {
  const replan = wire.replan;
  if (replan?.saidOn !== null) return wire;
  return { ...wire, replan: { ...replan, saidOn: today } };
}

/**
 * The season's own day for a calendar date, or null when it has none.
 *
 * @param season - The season.
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The day, or null.
 */
export function dayOf(season: Season, date: string): SeededDay | null {
  return season.days.find((day) => day.date === date) ?? null;
}

/**
 * The forecast row for a calendar date, or null when the recording has none.
 *
 * @param season - The season.
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The row, or null.
 */
export function weatherOf(season: Season, date: string): ForecastDay | null {
  return season.forecast.days.find((day) => day.date === date) ?? null;
}

/**
 * The last calendar date the season knows anything about.
 *
 * @param season - The season.
 * @returns The date in `YYYY-MM-DD` form, or null for a season with no days.
 */
export function lastDate(season: Season): string | null {
  return season.days.at(-1)?.date ?? null;
}

/**
 * The one field on a job that says where it is.
 *
 * A job names its space by identifier, which is what a `tasks` row carries and
 * what the wire carries with it. Both a written task and a candidate answer it,
 * so both readers pass what they already hold rather than resolving a candidate
 * they do not need.
 */
export type JobPlace = Pick<TaskCandidate, 'garden_space_id'>;

/**
 * Where a job is, in the gardener's own name for the place.
 *
 * **The space, not the container it stands in.** `garden-plot.html` settles it
 * where it says why the second space is asked for a name at all: "With one space
 * a name is a label; with two it is how the gardener tells their spaces apart in
 * the carousel and how tasks say where to go." The design system's own diary
 * draws the same three names that card's own switcher does, `Back beds`,
 * `Kitchen sill` and
 * `Porch step`, under the notes.
 *
 * It said the container until 13 August 2026, on the reasoning that a container
 * is the thing a person walks up to. That was true of a garden of one space and
 * stopped being true the day a garden could hold two: onboarding labels a
 * container by what it is, lowered, so two spaces of two raised beds each carry
 * a container labelled `two raised beds` and the line identified neither. The
 * gardener's own name for the space is the only part of the answer they chose.
 *
 * **One definition, because two timelines read it.** The diary files an entry
 * under the place it happened and the season sheet says where each row's job is,
 * and `timeline-diary-entry.html` states those two surfaces are one lane drawn
 * in two directions. Two resolutions of one question would let the book and the
 * plan name the same job's place differently, which is a disagreement a gardener
 * would see and could not explain.
 *
 * @param season - The season the job belongs to.
 * @param job - The job, or the candidate behind it.
 * @returns The place, or null where the season no longer holds the space.
 */
export function placeOf(season: Season, job: JobPlace): string | null {
  return spaceIn(season, job.garden_space_id)?.name ?? null;
}

/**
 * The last calendar date the forecast covers at or before a given day.
 *
 * Separate from `lastDate` because the two stopped being the same thing: the
 * plan now runs to the median first autumn frost while the forecast runs about
 * a week, so how far the weather reaches is its own question.
 *
 * **At or before the day, rather than the last row there is.** Two recordings
 * the app can genuinely hold answer differently: one that stops short of the day
 * being shown, and one carrying no row for that day at all. Both mean the same
 * thing to the gardener, which is that no forecast has reached the phone for the
 * day in front of them, and reading the last row of the whole recording said the
 * opposite for both.
 *
 * Read backwards because the rows are in date order, so the first row at or
 * before the day is the answer.
 *
 * @param season - The season.
 * @param date - The day being asked about, in `YYYY-MM-DD` form.
 * @returns The date in `YYYY-MM-DD` form, or null where no row reaches that day.
 */
export function lastForecastDateBy(season: Season, date: string): string | null {
  return season.forecast.days.findLast((day) => day.date <= date)?.date ?? null;
}

/** Where a day sits in the growing season it falls in. */
export interface SeasonPosition {
  /**
   * Days of growing this garden still has, and nought once the median first
   * autumn frost is behind the day being asked about.
   */
  readonly daysLeft: number;
}

/**
 * How much growing this garden has left on the day being shown.
 *
 * **The one answer to where the season is, and every surface that states a
 * position reads it.** It is here beside `placeOf` and for the same reason: the
 * season sheet and the diary are one lane drawn in two directions, so a second
 * derivation is two surfaces free to disagree about the same morning. They did.
 * On the committed seeded season at 2027-04-15 the sheet read `week 1 of 26` off
 * the frost bands while the diary counted whole weeks from `season.days[0].date`
 * and read `49 weeks in`, which is a different question answered in the same
 * breath on two screens of one product.
 *
 * **It answers how much is left rather than which week this is**, since the
 * captain's playtest of 5 September 2026. Both surfaces stated a position
 * against a length neither of them named, and `week 24 of 31` is a number a
 * gardener can read and still not know anything about their garden from. What
 * is left is the same pair of frost dates asked the useful way round: it says
 * how much growing there is before the frost ends it, which is what a gardener
 * plans against.
 *
 * **It answers days, and the copy module owns the ladder that turns them into
 * words.** That is `daysLeftSentence`'s own shape in `day/copy.ts`, and it is
 * here for the reason it is there: a count of weeks has nowhere to put the last
 * part-week, so nought weeks meant both that the season was over and that six
 * growing days were left, and the phrase could only say the first. Days keep
 * those two apart, and `growingLeft` in `season/copy.ts` is the one place they
 * become a week, a day, or the sentence that says the season has ended.
 *
 * **Counted off the climate cell and never off the compiled plan.** The artefact
 * the app carries is a window onto a season rather than the season itself, so
 * counting its own first and last day would say the whole season was one week
 * long about a garden in the middle of August. What a gardener means by their
 * season is the stretch between the last spring frost and the first autumn one,
 * and the climate cell states both, with `growing_season_days` already counting
 * the days between them.
 *
 * **Held to the length of the growing season**, which is what makes the answer
 * honest in February. `growing_season_days` is exactly the gap between the two
 * median frost dates in every committed cell, so on the last spring frost the
 * count to the autumn one is the whole season and the ceiling never binds
 * inside it; before that day the frost is further off than there is growing to
 * do, and the honest answer is that the whole season is still ahead rather than
 * the extra weeks nothing can be sown in. The floor is the other end: a day
 * past the first autumn frost has no growing left, which is a real state a
 * garden opened in November is in.
 *
 * @param season - The season, for the climate cell it was planned against.
 * @param date - The day being asked about, in `YYYY-MM-DD` form.
 * @returns How many days of growing are still ahead.
 */
export function seasonPosition(season: Season, date: string): SeasonPosition {
  const climate = season.climate;
  const whole = climate.growing_season_days;
  const today = dayOfYear(date);
  if (today === null) return { daysLeft: whole };
  const toFrost = climate.first_autumn_frost.p50_day_of_year - today;
  return { daysLeft: Math.min(Math.max(toFrost, 0), whole) };
}
