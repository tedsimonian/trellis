import type { CropStage } from '@trellis/crop-schema/pure';
import type { GardenSpace, Planting, StageKey, TaskCandidate, TaskFamily } from '@trellis/domain';

import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../record/answers';

/**
 * The one event in the product that can honestly say a seed went into the
 * ground, and what it does to the planting behind it.
 *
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
 * **The stage a sowing enters is read off the curated record, never assumed.**
 * Every crop's first stage carries `entry_condition: { kind: task_completed,
 * family: sow.direct | sow.indoor }`, so the record already says which stage a
 * completed sowing task enters. A `planned` planting is parked on that key by
 * `startingStageFor` before anything has happened to it, so what the answer
 * changes is the status and the two dates rather than the spelling of the key.
 * That is the whole of the narrow bridge: the planting reaches the first stage
 * of its own spine and no further, because every stage after it is entered by an
 * observation nobody has made or a number of days nobody has counted.
 *
 * **It is derived rather than accumulated.** Nothing here remembers that it has
 * run. A planting is offered only while the season still holds it as `planned`,
 * so answering the same job twice, replaying the whole log, or handing a stale
 * list to the fold all reach the same garden. That is what makes the bridge
 * idempotent without a flag to keep in step.
 *
 * Pure, and no React in it, which is the split every rule in this app keeps.
 * `season/use-sown.ts` is the wiring and `use-season.tsx` holds the result.
 */

/**
 * The two families that put a seed in the ground.
 *
 * `sow.succession` is deliberately not one of them. It offers the next batch of
 * a chain that is already running and speaks for a planting the gardener sowed
 * earlier, so answering it says nothing about a planting nobody has started.
 */
const SOWING_FAMILIES: readonly TaskFamily[] = ['sow.direct', 'sow.indoor'];

/** One planting the answer log says has just gone into the ground. */
export interface Sowing {
  /** The space it stands in, which is what the fold walks. */
  readonly spaceId: string;
  readonly plantingId: string;
  /** The stage the crop's own record says a completed sowing task enters. */
  readonly stageKey: StageKey;
  /**
   * The day the seed actually went in, as `YYYY-MM-DD`.
   *
   * The gardener's own answer and never the day they gave it. A job answered
   * after its window has closed is asked which day the work happened on, and
   * that is the day the planting started; see `day/completion.ts`.
   */
  readonly on: string;
  /**
   * Whether the seed went into a tray rather than into the bed.
   *
   * The two sowing families are the two routes, so the job the gardener pressed
   * Done on says which one they took. It is the only honest answer for a crop
   * `sowing.propagation_methods` gives both routes to, which is why basil,
   * broccoli, cabbage and cauliflower were read as standing outdoors whatever a
   * gardener had done with them. `isUnderCover` in the engine reads it off the
   * planting; `raisedUnderCoverFor` in onboarding fills in the crops the record
   * already settles, and this fills in the rest.
   */
  readonly raisedUnderCover: boolean;
}

/** A planting the season still holds as chosen but not started, and where it stands. */
interface PlannedPlanting {
  readonly spaceId: string;
  readonly planting: Planting;
}

/** What a completed job says about a planting, once it is known to be a sowing. */
interface SowingJob {
  readonly family: TaskFamily;
  readonly plantingId: string;
}

/** Whether a stage is entered by completing one particular task family. */
function entersOnCompleting(stage: CropStage, family: TaskFamily): boolean {
  const condition = stage.entry_condition;
  return condition.kind === 'task_completed' && condition.family === family;
}

/** Whether a stage is entered by completing a sowing of either kind. */
function entersOnASowing(stage: CropStage): boolean {
  const condition = stage.entry_condition;
  return condition.kind === 'task_completed' && SOWING_FAMILIES.includes(condition.family);
}

/**
 * The stage the record says a completed sowing enters.
 *
 * The family the gardener answered first, and the crop's own sowing stage as the
 * fallback. A record names one propagation route in its first stage while
 * `sowing.propagation_methods` may allow both: broccoli enters `sown` on
 * `sow.indoor` and can still be direct sown, so a gardener who answered
 * `sow.direct` for it would match nothing on the family alone. Both readings
 * land on the same stage, because the sowing stage is the first one on every
 * spine, and asking for the family first is what keeps that true if a record
 * ever publishes two.
 *
 * @param stages - The crop's spine, in order.
 * @param family - The family the gardener answered.
 * @returns The stage, or undefined where the record names no sowing at all.
 */
function stageSowingEnters(
  stages: readonly CropStage[],
  family: TaskFamily,
): CropStage | undefined {
  return stages.find((stage) => entersOnCompleting(stage, family)) ?? stages.find(entersOnASowing);
}

/** The sowing job a completed candidate is, or null where it is not one. */
function sowingJobOf(candidate: TaskCandidate | undefined): SowingJob | null {
  if (candidate === undefined) return null;
  const { family, planting_id: plantingId } = candidate;
  if (plantingId === null) return null;
  return SOWING_FAMILIES.includes(family) ? { family, plantingId } : null;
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

/** What one completion says about a planting, or null where it says nothing. */
function sowingBehind(
  season: Season,
  planned: ReadonlyMap<string, PlannedPlanting>,
  candidate: TaskCandidate | undefined,
  on: string,
): Sowing | null {
  const job = sowingJobOf(candidate);
  if (job === null) return null;
  const chosen = planned.get(job.plantingId);
  if (chosen === undefined) return null;
  const stage = stageSowingEnters(
    season.crops.get(chosen.planting.crop_slug)?.stages ?? [],
    job.family,
  );
  if (stage === undefined) return null;
  return {
    spaceId: chosen.spaceId,
    plantingId: job.plantingId,
    stageKey: stage.stage_key,
    on,
    raisedUnderCover: job.family === 'sow.indoor',
  };
}

/**
 * The plantings the gardener's answers say have just been sown.
 *
 * Only the ones the season still holds as `planned`, so a planting that has
 * already crossed is never offered a second time and the whole log can be read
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
 * @returns One sowing per planting, in the order the answers were given.
 */
export function sowingsFrom(season: Season, log: AnswerLog): readonly Sowing[] {
  const byId = candidatesById(season);
  const planned = plannedPlantings(season);
  const sown = new Map<string, Sowing>();
  for (const completion of completions(log)) {
    const sowing = sowingBehind(
      season,
      planned,
      byId.get(completion.taskId),
      completion.effectiveOn,
    );
    if (sowing !== null) sown.set(sowing.plantingId, sowing);
  }
  return [...sown.values()];
}

/**
 * One planting, moved across if this sowing is about it and it has not moved.
 *
 * The status guard is the whole of the idempotence. A caller holding a list
 * worked out from an earlier render cannot advance a planting twice, because the
 * planting it names is no longer `planned` by the time the fold reads it.
 *
 * @param planting - The planting as it stands.
 * @param sowing - What the log said about it, or nothing.
 * @returns The planting, growing.
 */
function sownPlanting(planting: Planting, sowing: Sowing | undefined): Planting {
  if (sowing === undefined || planting.status !== 'planned') return planting;
  return {
    ...planting,
    status: 'active',
    current_stage_key: sowing.stageKey,
    stage_entered_on: sowing.on,
    // Where the seed went, which nothing knew until this answer. Written even
    // where creation already decided it, because the two cannot disagree: the
    // engine offers a sowing family only where the crop record lists its route,
    // so a crop that settled the answer is only ever offered the one job.
    raised_under_cover: sowing.raisedUnderCover,
    // The day this planting first existed as something the gardener was looking
    // after, which for a seed is the day it went in. `actualSowingDate` in the
    // engine reads exactly this pair, so succession counts its interval from the
    // day the gardener sowed rather than from the day the plan expected.
    started_on: sowing.on,
  };
}

/** One space, with whichever of its plantings have just been sown. */
function sownSpace(space: GardenSpace, sowings: ReadonlyMap<string, Sowing>): GardenSpace {
  const plantings = space.plantings.map((planting) =>
    sownPlanting(planting, sowings.get(planting.id)),
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/**
 * The stored season with every named planting in the ground.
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
 * @param sowings - What the answer log said, from `sowingsFrom`.
 * @returns The season, with those plantings growing.
 */
export function withSowings(wire: WireSeededSeason, sowings: readonly Sowing[]): WireSeededSeason {
  const byPlanting = new Map(sowings.map((sowing) => [sowing.plantingId, sowing]));
  const spaces = wire.spaces.map((space) => sownSpace(space, byPlanting));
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
 * is the one rebuild that has to ask.
 *
 * @param wire - The season as it is stored.
 * @param today - Today, as the phone's own calendar states it.
 * @returns True when the stored forecast can carry a rebuild.
 */
export function forecastStillReaches(wire: WireSeededSeason, today: string): boolean {
  return wire.forecast.days.some((day) => day.date >= today);
}
