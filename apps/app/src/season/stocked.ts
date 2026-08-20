import type { GardenSpace, SupplyKind, TaskCandidate } from '@trellis/domain';
import { readinessMarkFor, withSupplyMark } from '@trellis/domain';
import { plantingsCoveredBy, supplyAcquiredBy } from '@trellis/task-engine';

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
}

/** What one answered job settles, or null where it settles nothing. */
function stockingBehind(season: Season, candidate: TaskCandidate | undefined): Stocking | null {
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
    .filter((planting) => readinessMarkFor(planting, supply) !== 'have_it')
    .map((planting) => planting.id);
  return covered.length === 0 ? null : { spaceId: space.id, supply, plantingIds: covered };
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
    const stocking = stockingBehind(season, byId.get(completion.taskId));
    if (stocking !== null) stocked.push(stocking);
  }
  return stocked;
}

/** One space, with the mark on whichever of its plants this stocking named. */
function stockedSpace(space: GardenSpace, named: ReadonlyMap<string, SupplyKind[]>): GardenSpace {
  const plantings = space.plantings.map((planting) =>
    (named.get(planting.id) ?? []).reduce(
      (one, supply) => withSupplyMark(one, supply, 'have_it'),
      planting,
    ),
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/** Which supplies each named plant is now stocked for, across every stocking. */
function suppliesByPlanting(stockings: readonly Stocking[]): ReadonlyMap<string, SupplyKind[]> {
  const named = new Map<string, SupplyKind[]>();
  for (const stocking of stockings) {
    for (const plantingId of stocking.plantingIds) {
      const supplies = named.get(plantingId) ?? [];
      supplies.push(stocking.supply);
      named.set(plantingId, supplies);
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
 * @param wire - The season as it is stored.
 * @param stockings - What the answer log said, from `stockingsFrom`.
 * @returns The season, with those plants stocked.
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
