import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  formatIsoDate,
  type GardenSpace,
  type Planting,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';
import { SOWING_FAMILIES, batchSownBySuccession, plantingAfterSowing } from '@trellis/task-engine';

import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../record/answers';
import { forecastCarriesARebuild } from './replan';

/**
 * The one event in the product that can honestly say a seed went into the
 * ground, and what it does to the garden behind it.
 *
 * Two answers reach it and they do different things, which is the whole shape of
 * this file.
 *
 * **A sowing job starts the planting the gardener had already chosen.**
 * `data/enums/planting_status.yaml` states the lifecycle in two halves. A
 * planting is `planned` while the gardener has chosen a crop and a space and
 * nothing is in the ground, which is the state a sowing job is generated for;
 * it is `active` once it is growing, which is the state that generates every
 * other job. Both halves were built and nothing joined them, so fourteen of the
 * engine's nineteen rules could never fire and the Garden tab drew an empty bed
 * for every real gardener. The captain settled the join on 19 August 2026: the
 * gardener answering their sowing job Done is what moves a planting across, and
 * it happens on the device.
 *
 * **A succession card sows a batch nobody had chosen.** It offers the next
 * sowing of a chain that is already running, so there is no `planned` planting
 * behind it to move; the batch is new. This file left it out until 20 August
 * 2026, on the reading that a card speaking for a chain says nothing about a
 * planting nobody has started. That is true about the card and it does not
 * follow that nothing should be written: the gardener has put seed in the
 * ground. The captain settled it the same day, and `@trellis/task-engine`'s
 * `batch.ts` is the rule.
 *
 * **Both moves belong to the engine and neither is written here.** The device
 * folds an answer into the garden and the simulator folds the same answer into
 * the same garden, so a fold of its own on either side would be a second answer
 * to what sowing means. This module reads the answer log against the season and
 * hands what it finds to `plantingAfterSowing` and `batchSownBySuccession`.
 *
 * **It is derived rather than accumulated.** Nothing here remembers that it has
 * run. A planting is offered only while the season still holds it as `planned`,
 * and a batch only while the space does not already carry it, so answering the
 * same job twice, replaying the whole log, or handing a stale list to the fold
 * all reach the same garden. That is what makes the bridge idempotent without a
 * flag to keep in step.
 *
 * Pure, and no React in it, which is the split every rule in this app keeps.
 * `season/use-sown.ts` is the wiring and `use-season.tsx` holds the result.
 */

/** One planting the answer log says has just gone into the ground. */
export interface Sowing {
  /** The space it stands in, which is what the fold walks. */
  readonly spaceId: string;
  readonly plantingId: string;
  /**
   * The family the gardener answered, which is what says where the seed went.
   *
   * The two sowing families are the two routes, so the job they pressed Done on
   * says which one they took. It is the only honest answer for a crop
   * `sowing.propagation_methods` gives both routes to, which is why basil,
   * broccoli, cabbage and cauliflower were read as standing outdoors whatever a
   * gardener had done with them. `plantingAfterSowing` is what writes it and
   * `wasRaisedUnderCover` in the engine is what reads it back.
   */
  readonly family: TaskFamily;
  /**
   * The day the seed actually went in, as `YYYY-MM-DD`.
   *
   * The gardener's own answer and never the day they gave it. A job answered
   * after its window has closed is asked which day the work happened on, and
   * that is the day the planting started; see `day/completion.ts`.
   */
  readonly on: string;
}

/** One new batch of a crop that is already growing, sown by a succession answer. */
export interface Batch {
  /** The space it goes into, which is what the fold walks. */
  readonly spaceId: string;
  /** The batch itself, already built from the one it follows on behind. */
  readonly planting: Planting;
}

/** Everything the gardener's answers say has just been sown. */
export interface Sown {
  /** Plantings that were waiting to be sown and now are. */
  readonly started: readonly Sowing[];
  /** Batches of a crop already growing, which a succession answer put in. */
  readonly batches: readonly Batch[];
}

/** A planting the season still holds as chosen but not started, and where it stands. */
interface PlannedPlanting {
  readonly spaceId: string;
  readonly planting: Planting;
}

/**
 * Every planting the season still holds as chosen but not in the ground.
 *
 * Keyed by identifier and carrying the space it stands in, because a job names
 * its planting and the fold walks spaces. Built once per read rather than
 * searched per answer: a season carries a whole summer of jobs and a gardener
 * answers one at a time, so the log is the short list of the two.
 *
 * @param season - The season as it is drawn.
 * @returns The planned plantings, by identifier.
 */
function plannedPlantings(season: Season): ReadonlyMap<string, PlannedPlanting> {
  const planned = new Map<string, PlannedPlanting>();
  for (const space of season.spaces) {
    for (const planting of space.plantings) {
      if (planting.status === 'planned') planned.set(planting.id, { spaceId: space.id, planting });
    }
  }
  return planned;
}

/** What one completed sowing job says about a planting, or null where it says nothing. */
function sowingBehind(
  planned: ReadonlyMap<string, PlannedPlanting>,
  candidate: TaskCandidate,
  on: string,
): Sowing | null {
  const plantingId = candidate.planting_id;
  if (plantingId === null || !SOWING_FAMILIES.includes(candidate.family)) return null;
  const chosen = planned.get(plantingId);
  if (chosen === undefined) return null;
  return { spaceId: chosen.spaceId, plantingId, family: candidate.family, on };
}

/** The space, the record and the batch one succession card speaks for. */
interface Chain {
  readonly space: GardenSpace;
  readonly crop: CropRecord;
  /** The batch that went in most recently, which the new one follows on behind. */
  readonly afterPlantingId: string;
}

/**
 * What one succession card was raised against, or null where the garden moved.
 *
 * Three absences and each is a garden the card no longer describes rather than a
 * fault: the space is gone, the planting that spoke for the chain is gone, or
 * the season carries no record for its crop.
 *
 * @param season - The season as it is drawn.
 * @param candidate - The job the gardener answered.
 * @returns The space, the record and the planting the card spoke for.
 */
function chainBehind(season: Season, candidate: TaskCandidate): Chain | null {
  const space = season.spaces.find((held) => held.id === candidate.garden_space_id);
  if (space === undefined) return null;
  const after = space.plantings.find((held) => held.id === candidate.planting_id);
  if (after === undefined) return null;
  const crop = season.crops.get(after.crop_slug);
  if (crop === undefined) return null;
  return { space, crop, afterPlantingId: after.id };
}

/**
 * The batch one completed succession card sowed, or null where it sowed none.
 *
 * The card names the planting that speaks for the chain, and the batch is built
 * from that one: the same container, the same crop and the same row. The space
 * it is read against is the season's own, so a batch this answer has already
 * sown is refused here as well as at the fold.
 *
 * @param season - The season as it is drawn.
 * @param candidate - The job the gardener answered.
 * @param on - The day they say the seed went in.
 * @returns The batch, or null.
 */
function batchBehind(season: Season, candidate: TaskCandidate, on: string): Batch | null {
  if (candidate.family !== 'sow.succession') return null;
  const chain = chainBehind(season, candidate);
  if (chain === null) return null;
  const planting = batchSownBySuccession(chain.space, chain.crop, {
    dueOn: formatIsoDate(candidate.window_start),
    afterPlantingId: chain.afterPlantingId,
    on,
  });
  return planting === null ? null : { spaceId: chain.space.id, planting };
}

/**
 * Everything the gardener's answers say has just been sown.
 *
 * Only the plantings the season still holds as `planned` and only the batches it
 * does not already carry, so nothing crosses twice and the whole log can be read
 * again from the beginning without moving anything.
 *
 * A completion is resolved through the season's own released candidates rather
 * than by taking the job identifier apart. The identifier is built from the
 * space, the planting, the family and the day, so it could be read, but the
 * candidate it names carries the planting and the family as real fields and a
 * string that is parsed is a string that stops parsing the day it changes shape.
 *
 * Only the standing answer for each job counts, which is what `completions`
 * already returns: a job answered Done and then declined is a job the gardener
 * took back, and it puts nothing in the ground.
 *
 * @param season - The season as it is drawn.
 * @param log - Everything the gardener has answered.
 * @returns One sowing per planting and one batch per answered succession card,
 *          in the order the answers were given.
 */
export function sowingsFrom(season: Season, log: AnswerLog): Sown {
  const byId = candidatesById(season);
  const planned = plannedPlantings(season);
  const started = new Map<string, Sowing>();
  const batches = new Map<string, Batch>();
  for (const completion of completions(log)) {
    const candidate = byId.get(completion.taskId);
    if (candidate === undefined) continue;
    const sowing = sowingBehind(planned, candidate, completion.effectiveOn);
    if (sowing !== null) started.set(sowing.plantingId, sowing);
    const batch = batchBehind(season, candidate, completion.effectiveOn);
    if (batch !== null) batches.set(batch.planting.id, batch);
  }
  return { started: [...started.values()], batches: [...batches.values()] };
}

/** Everything one space has to fold in, gathered before it is walked. */
interface SpaceSowings {
  readonly started: ReadonlyMap<string, Sowing>;
  readonly batches: readonly Planting[];
}

/** What one space has to fold in, out of everything the log said. */
function sowingsForSpace(space: GardenSpace, sown: Sown): SpaceSowings {
  return {
    started: new Map(
      sown.started
        .filter((sowing) => sowing.spaceId === space.id)
        .map((sowing) => [sowing.plantingId, sowing]),
    ),
    batches: sown.batches
      .filter((batch) => batch.spaceId === space.id)
      .map((batch) => batch.planting),
  };
}

/**
 * One planting, put in the ground if this sowing is about it and it has not moved.
 *
 * The status guard is the whole of the idempotence and it lives in the engine's
 * `plantingAfterSowing`, so a caller holding a list worked out from an earlier
 * render cannot start a planting twice: the planting it names is no longer
 * `planned` by the time the fold reads it.
 *
 * @param crops - Every curated record the season carries, by slug.
 * @param planting - The planting as it stands.
 * @param sowing - What the log said about it, or nothing.
 * @returns The planting, growing.
 */
function sownPlanting(
  crops: WireSeededSeason['crops'],
  planting: Planting,
  sowing: Sowing | undefined,
): Planting {
  const crop = crops[planting.crop_slug];
  if (sowing === undefined || crop === undefined) return planting;
  return plantingAfterSowing(crop, planting, sowing.family, sowing.on);
}

/** One space, with whatever the log said about it folded in. */
function sownSpace(space: GardenSpace, crops: WireSeededSeason['crops'], sown: Sown): GardenSpace {
  const mine = sowingsForSpace(space, sown);
  const held = new Set(space.plantings.map((planting) => planting.id));
  const fresh = mine.batches.filter((batch) => !held.has(batch.id));
  const plantings = space.plantings.map((planting) =>
    sownPlanting(crops, planting, mine.started.get(planting.id)),
  );
  const moved = plantings.some((planting, at) => planting !== space.plantings[at]);
  if (!moved && fresh.length === 0) return space;
  return { ...space, plantings: [...plantings, ...fresh] };
}

/**
 * The stored season with everything the gardener has sown in the ground.
 *
 * The wire and not the drawn season, for the reason `withSpacePurpose` and
 * `withPlantingCount` are both on the wire: the wire is what is written back to
 * the device, and rebuilding one shape from the other is how the drawn season
 * and the stored one come to disagree.
 *
 * The same object back where nothing moved, which is what stops a rebuild and a
 * write firing on a change that did not happen.
 *
 * @param wire - The season as it is stored.
 * @param sown - What the answer log said, from `sowingsFrom`.
 * @returns The season, with those plantings growing and those batches in it.
 */
export function withSowings(wire: WireSeededSeason, sown: Sown): WireSeededSeason {
  const spaces = wire.spaces.map((space) => sownSpace(space, wire.crops, sown));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}

/**
 * Whether the weather the season is carrying still reaches today.
 *
 * A rebuild plans from today forward, and the engine walks the days of the
 * forecast it is handed, so a forecast that has run out behind today would
 * replay into a season with no days in it at all. Adding a space and taking a
 * fresher forecast both fetch one first; a sowing is answered wherever the
 * gardener is standing, which is a bed with no signal as often as not, so this
 * is the rebuild that has most reason to ask.
 *
 * **It is the caller's half of a rule the rebuild now keeps for itself**, and it
 * reads `forecastCarriesARebuild` rather than spelling the comparison a second
 * time: `rebuiltSeason` refuses a rebuild the weather cannot carry and hands the
 * season back with its plan standing, so this asks the same question one step
 * earlier and saves building a garden the rebuild would only hand straight back.
 * Two guards on one rule, the way `withoutTheCardsTakenBack` is the second
 * guard on the rule `replaySeason` already keeps, because the failure it stands
 * against is silent and takes the gardener's whole season with it.
 *
 * @param wire - The season as it is stored.
 * @param today - Today, as the phone's own calendar states it.
 * @returns True when the stored forecast can carry a rebuild.
 */
export function forecastStillReaches(wire: WireSeededSeason, today: string): boolean {
  return forecastCarriesARebuild(wire.forecast, today);
}
