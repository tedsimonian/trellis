import type { GardenSpace, Planting, SupplyKind, TaskCandidate } from '@trellis/domain';
import { readinessMarkFor, withSupplyMark } from '@trellis/domain';
import {
  acquiringStarts,
  plantingAfterAcquiring,
  plantingsCoveredBy,
  supplyAcquiredBy,
} from '@trellis/task-engine';

import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../record/answers';

/**
 * The gardener saying they have the thing, and what that does to the garden.
 *
 * The acquisition card says it in as many words: mark it off once it is here,
 * and this job closes. Nothing wrote that mark. The engine has read
 * `supply_marks` off the planting since the family was built and refuses to
 * raise a job for a supply marked `have_it`, so the rule was ready and the
 * answer never reached it: a seed job the gardener had satisfied was
 * indistinguishable from one nobody had touched.
 *
 * What made that visible rather than merely wrong is that a candidate is keyed
 * on the day it was generated. Answering one settles that day's card and the
 * next morning releases another with a new identity, so the job came back every
 * day for as long as its window stood. Since the acquisition window now runs to
 * the far end of the sowing it feeds, that is months rather than a fortnight.
 *
 * **The mark settles the job and never the card.** The answer log is history and
 * is never rewritten; the mark is what the garden now says about itself, and the
 * plan is rebuilt from it. That is also the answer to a gardener who says they
 * have it and then finds they have not: putting the mark back to `need_it` makes
 * the job real again, because nothing anywhere is holding a closed card against
 * it.
 *
 * **One job covers every plant it spoke for.** A crop's seed is bought once
 * however many sowings of it are planned, which is the grouping the rule already
 * makes, so the answer has to reach every plant in that group or the plant beside
 * the named one keeps the job alive on its own. `plantingsCoveredBy` in the
 * engine is that grouping, read from the other end.
 *
 * **One of the five supplies is the plant itself, and getting it starts the
 * plant.** A seed crosses from `planned` into the garden when its sowing job is
 * answered, which is `season/sown.ts`; a plant somebody else raised is offered
 * no sowing job at all, so until 22 August 2026 nothing crossed it and a bought
 * courgette sat `planned` for 223 days with no card, no held reason and no
 * rejection anywhere. Both halves are one answer, so they are one fold and one
 * rebuild rather than two, exactly as a sowing answer both starts a planting and
 * sows the batch behind it. The move itself is the engine's
 * `plantingAfterAcquiring`, because the season simulator folds the same answer
 * and two folds would be two answers to what bringing a plant home means.
 *
 * Pure, and no React in it, which is the split every rule in this app keeps.
 * `season/use-stocked.ts` is the wiring and `use-season.tsx` holds the result.
 */

/** One thing the answer log says the gardener now has, and every plant it covers. */
export interface Stocking {
  /** The space the plants stand in, which is what the fold walks. */
  readonly spaceId: string;
  /** The kind of thing, which is what the mark is keyed on. */
  readonly supply: SupplyKind;
  /** Every plant the job spoke for, by the identifier the device knows it by. */
  readonly plantingIds: readonly string[];
  /**
   * The day the gardener says they got it, as `YYYY-MM-DD`.
   *
   * Their own answer and never the day they gave it, which is the day
   * `season/sown.ts` already puts on a planting a sowing job started. It is the
   * day a bought plant began, so every `elapsed_days` gate down the rest of its
   * spine counts from it; see `plantingAfterAcquiring`.
   */
  readonly on: string;
}

/**
 * Whether this answer still has anything to say about this plant.
 *
 * The mark on its own used to be the whole of it, and it stopped being enough
 * the moment the answer did two things: a garden carrying the mark with the
 * plant still chosen is one an older build wrote, and refusing it here would
 * leave that gardener holding plants the product would never mention again.
 * That is the same silence read from the other end.
 *
 * `plantingsCoveredBy` has already refused every plant in the ground, so this
 * converges after one pass either way: the mark stands, the plant is `active`,
 * and the next read of the same log covers nothing at all.
 *
 * @param planting - The plant.
 * @param supply - The kind of thing the job was about.
 * @returns Whether the answer still moves it.
 */
function stillToSay(planting: Planting, supply: SupplyKind): boolean {
  return readinessMarkFor(planting, supply) !== 'have_it' || acquiringStarts(planting, supply);
}

/** What one answered job settles, or null where it settles nothing. */
function stockingBehind(
  season: Season,
  candidate: TaskCandidate | undefined,
  on: string,
): Stocking | null {
  // Two guards rather than one optional chain, because `eqeqeq` refuses the
  // loose null test that would fold them and a job with no plant behind it
  // is a different absence from a job the plan no longer offers.
  if (candidate === undefined) return null;
  if (candidate.planting_id === null) return null;
  const supply = supplyAcquiredBy(candidate);
  if (supply === null) return null;
  const space = season.spaces.find((one) => one.id === candidate.garden_space_id);
  if (space === undefined) return null;
  const covered = plantingsCoveredBy(space, candidate.planting_id, supply)
    .filter((planting) => stillToSay(planting, supply))
    .map((planting) => planting.id);
  return covered.length === 0 ? null : { spaceId: space.id, supply, plantingIds: covered, on };
}

/**
 * Everything the gardener's answers say they now have.
 *
 * Only the plants the season still holds without the mark, so a job answered
 * twice, a whole log replayed from the beginning, or a stale list handed to the
 * fold all reach the same garden. That is the same idempotence `sowingsFrom`
 * gets from the planting status, from the same source: what the garden already
 * says, rather than a record of what has been acted on.
 *
 * Only the standing answer for each job counts, which is what `completions`
 * already returns: a job answered Done and then declined is a job the gardener
 * took back, and it stocks nothing.
 *
 * @param season - The season as it is drawn.
 * @param log - Everything the gardener has answered.
 * @returns One stocking per job that settled something.
 */
export function stockingsFrom(season: Season, log: AnswerLog): readonly Stocking[] {
  const byId = candidatesById(season);
  const stocked: Stocking[] = [];
  for (const completion of completions(log)) {
    const stocking = stockingBehind(season, byId.get(completion.taskId), completion.effectiveOn);
    if (stocking !== null) stocked.push(stocking);
  }
  return stocked;
}

/** One thing one plant is now stocked for, and the day the gardener got it. */
interface Got {
  readonly supply: SupplyKind;
  /** The day they say it arrived, as `YYYY-MM-DD`. */
  readonly on: string;
}

/**
 * One plant, with what the gardener now has written on it.
 *
 * Two moves from one answer, in the order they are written rather than in an
 * order that matters: the mark is a fact about the shed and the start is a fact
 * about the garden, and `plantingAfterAcquiring` reads the status rather than
 * the mark, so neither can see the other.
 *
 * @param planting - The plant as it stands.
 * @param got - Everything one job says this plant now has.
 * @returns The plant, marked and started.
 */
function stockedPlanting(planting: Planting, got: readonly Got[]): Planting {
  return got.reduce(
    (one, each) =>
      plantingAfterAcquiring(withSupplyMark(one, each.supply, 'have_it'), each.supply, each.on),
    planting,
  );
}

/** One space, with the mark on whichever of its plants this stocking named. */
function stockedSpace(space: GardenSpace, named: ReadonlyMap<string, Got[]>): GardenSpace {
  const plantings = space.plantings.map((planting) =>
    stockedPlanting(planting, named.get(planting.id) ?? []),
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/**
 * Which supplies each named plant is now stocked for, across every stocking.
 *
 * In the order the answers were given, which is what settles the day a plant
 * started when two jobs covering it were answered on different days: the earlier
 * answer runs first and the later one finds a plant that is no longer `planned`.
 * The day the plants first arrived is the true one.
 *
 * @param stockings - What the answer log said, from `stockingsFrom`.
 * @returns Every supply each plant now has, by the identifier the device knows it by.
 */
function suppliesByPlanting(stockings: readonly Stocking[]): ReadonlyMap<string, Got[]> {
  const named = new Map<string, Got[]>();
  for (const stocking of stockings) {
    for (const plantingId of stocking.plantingIds) {
      const got = named.get(plantingId) ?? [];
      got.push({ supply: stocking.supply, on: stocking.on });
      named.set(plantingId, got);
    }
  }
  return named;
}

/**
 * The stored season with the gardener's answer on every plant it was about.
 *
 * The wire and not the drawn season, for the reason every other fold in this
 * folder is on the wire: the wire is what is written back to the device, and
 * rebuilding one shape from the other is how the drawn season and the stored one
 * come to disagree.
 *
 * The same object back where nothing moved, which is what stops a rebuild and a
 * write firing on an answer that changed nothing.
 *
 * A plant the answer put in the garden crosses here too, which is why the day is
 * on the stocking rather than taken from the clock: see `plantingAfterAcquiring`.
 *
 * @param wire - The season as it is stored.
 * @param stockings - What the answer log said, from `stockingsFrom`.
 * @returns The season, with those plants stocked and any bought plant started.
 */
export function withStockings(
  wire: WireSeededSeason,
  stockings: readonly Stocking[],
): WireSeededSeason {
  if (stockings.length === 0) return wire;
  const named = suppliesByPlanting(stockings);
  const spaces = wire.spaces.map((space) => stockedSpace(space, named));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}
