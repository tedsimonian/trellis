import {
  addDays,
  formatIsoDate,
  parseIsoDate,
  type GardenSpace,
  type Planting,
  type StageEntryConditionKind,
  type StageKey,
  type TaskFamily,
} from '@trellis/domain';
import type { CropRecord, CropStage, StageEntryCondition } from '@trellis/crop-schema/pure';

/**
 * The stage machine: how a planting walks the spine its own record publishes.
 *
 * Every curated record carries `stages`, in order, and every stage after the
 * first carries an `entry_condition` saying what puts a planting into it. The
 * spine is what the whole engine reasons over: `stageWanting` in `generate.ts`
 * reads the stage a planting stands on and the actions that stage asks for, so
 * sixteen of the nineteen rules are gated on a planting having moved.
 *
 * Nothing walked it. `data/enums/stage_key.yaml` says the engine "advances a
 * planting along it" and until this file nothing did: `user_observation` and
 * `elapsed_days` appeared only inside `data/crops/*.yaml` and in no source file
 * anywhere. Pull request 176 built the reader for the first stage's own
 * `task_completed` condition, on the device, and migration
 * `0023_a_seed_in_the_ground.sql` named the rest as its own piece of work. This
 * is that reader.
 *
 * **It advances on what is known and never on what is likely.** A stage entered
 * by `elapsed_days` is arithmetic on the day the previous stage was entered, so
 * it needs no gardener and this file settles it. A stage entered by
 * `user_observation` is a fact only somebody standing in the garden holds, and
 * a stage entered by `task_completed` is a job somebody answered. Neither is
 * guessed at: `typical_duration_days` sits beside them on every stage and would
 * make a plausible substitute, and using it would be the product claiming a
 * plant had germinated because the average one would have. `waitingOn` names
 * what is missing instead, which is what a caller shows and what a reader of
 * this repository can measure.
 *
 * **Nothing in the product asks an observation question yet, and every crop's
 * second stage is gated on one.** So this walks the spine as far as time and a
 * job can carry a planting, which for a garden that has just been sown is no
 * distance at all. The surface that would ask is a design request rather than an
 * omission here; see
 * `docs/design-requests/2026-08-20-asking-what-the-plant-looks-like.md`.
 *
 * **It is derived rather than accumulated**, which is `season/sown.ts`'s rule
 * for the same reason: the answer is recomputed from the planting's own two
 * fields every time, so replaying the same day, or a day already walked, moves
 * nothing and needs no flag kept in step.
 *
 * Pure, with the day taken as an argument. Nothing here reads a clock.
 */

/**
 * How far into the spine a planting has actually got.
 *
 * Both fields together, because a stage key on its own cannot be advanced from:
 * the next `elapsed_days` gate is counted from the day this stage was entered
 * and not from the day the walk was asked about.
 */
export interface StageStanding {
  readonly stageKey: StageKey;
  /** The day it entered that stage, as `YYYY-MM-DD`. */
  readonly enteredOn: string;
  /** What the planting is waiting for, which is why it went no further. */
  readonly waitingOn: StageWait;
}

/**
 * What stands between a planting and its next stage.
 *
 * A closed union rather than a boolean, because the reasons a planting stops
 * are different facts about the product and a caller that drew them alike could
 * not tell a plant growing normally from one the engine has quietly stopped
 * following. A plant a fortnight from its next stage, one waiting on a gardener
 * who has never been asked, and one standing on a stage its record no longer
 * publishes are three different things to say.
 */
export type StageWait =
  | {
      /**
       * Nobody has started this planting, so it is not on the spine yet.
       *
       * `startingStageFor` parks a `planned` planting on a stage key before
       * anything has happened to it, and `season/sown.ts` is what puts a seed in
       * the ground. Until it does, the key is where the planting will begin
       * rather than where it stands.
       */
      readonly kind: 'not_started';
    }
  | {
      /** The gardener has to look at the plant and say what they see. */
      readonly kind: 'observation';
      readonly stageKey: StageKey;
      /** The record's own question, written for somebody who has never gardened. */
      readonly prompt: string;
    }
  | {
      /** Time alone, and the day it runs out. */
      readonly kind: 'elapsed';
      readonly stageKey: StageKey;
      /** The day the planting enters that stage, as `YYYY-MM-DD`. */
      readonly on: string;
    }
  | {
      /** A job of this family, answered Done. */
      readonly kind: 'task';
      readonly stageKey: StageKey;
      readonly family: TaskFamily;
    }
  | {
      /**
       * A condition kind this engine has no reader for.
       *
       * `date_relative_to_frost`, `soil_temp_reached` and `photoperiod_reached`
       * are declared in the schema and used by no curated record, so a reader
       * for one could not be checked against a single real spine. Naming the
       * gap is honest; writing arithmetic against no data is not.
       */
      readonly kind: 'no_reader';
      readonly stageKey: StageKey;
      readonly condition: StageEntryConditionKind;
    }
  | {
      /** The last stage of the spine, which nothing follows. */
      readonly kind: 'end_of_spine';
    }
  | {
      /**
       * The planting stands on a key this record no longer publishes.
       *
       * Reachable when a crop record is revised and a stage is renamed or
       * dropped under a planting already standing on it. The planting is left
       * exactly where it is, because moving it would mean choosing a stage on
       * its behalf.
       */
      readonly kind: 'off_spine';
    };

/**
 * The stage a completed task of this family enters, or nothing.
 *
 * The one reader of a `task_completed` entry condition, shared so that the
 * bridge in `season/sown.ts` and the walk below cannot come to disagree about
 * what a completed job means. A record names one propagation route in its first
 * stage while `sowing.propagation_methods` may allow both, which is why the
 * caller asks about the family it actually holds rather than about the stage it
 * expects.
 *
 * @param stages - The crop's spine, in order.
 * @param family - The family the gardener answered.
 * @returns The stage, or undefined where the record names no such gate.
 */
export function stageEnteredByCompleting(
  stages: readonly CropStage[],
  family: TaskFamily,
): CropStage | undefined {
  return stages.find((stage) => {
    const condition = stage.entry_condition;
    return condition.kind === 'task_completed' && condition.family === family;
  });
}

/**
 * The two families that put a seed in the ground.
 *
 * The two routes a sowing job can be, and the list every reader of "a seed just
 * went in" shares. `sow.succession` is deliberately not one of them: it offers
 * the next batch of a chain that is already running, so it starts a planting of
 * its own rather than moving one the gardener had already chosen. See
 * `batch.ts`, which is where that answer lands.
 */
export const SOWING_FAMILIES: readonly TaskFamily[] = ['sow.direct', 'sow.indoor'];

/** Whether a stage is entered by completing a sowing of either kind. */
function entersOnASowing(stage: CropStage): boolean {
  const condition = stage.entry_condition;
  return condition.kind === 'task_completed' && SOWING_FAMILIES.includes(condition.family);
}

/**
 * The stage a completed sowing of this family enters.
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
 * @param family - The family the gardener answered, or a sowing family to stand
 *        for one where the answer was not a sowing job of either route.
 * @returns The stage, or undefined where the record names no sowing at all.
 */
export function stageASowingEnters(
  stages: readonly CropStage[],
  family: TaskFamily,
): CropStage | undefined {
  return stageEnteredByCompleting(stages, family) ?? stages.find(entersOnASowing);
}

/**
 * One planting, put in the ground where the job the gardener answered sowed it.
 *
 * The one event in the product that can honestly say a seed went in, and what it
 * does to the planting behind it. `data/enums/planting_status.yaml` states the
 * lifecycle in two halves: a planting is `planned` while the gardener has chosen
 * a crop and a space and nothing is in the ground, which is the state a sowing
 * job is generated for, and `active` once it is growing, which is the state that
 * generates every other job.
 *
 * **The stage is read off the curated record, never assumed.** A `planned`
 * planting is parked on that key by the caller that created it before anything
 * has happened to it, so what this changes is the status and the three dates
 * rather than the spelling of the key.
 *
 * **It is derived rather than accumulated.** The status is the whole of the
 * idempotence, exactly as the plant's own position is for
 * `plantingAfterCompletedTask`: a planting that has already crossed is no longer
 * `planned`, so replaying a whole answer log moves nothing twice.
 *
 * **Where the seed went is written from the family**, because the job the
 * gardener pressed Done on is the only honest answer for a crop
 * `sowing.propagation_methods` gives both routes to. `wasRaisedUnderCover` is
 * the reader.
 *
 * Both the device and the simulator fold an answer through this, because two
 * folds would be two answers to what putting a seed in the ground means.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @param family - The family of the job the gardener answered Done.
 * @param on - The day the seed actually went in, as `YYYY-MM-DD`.
 * @returns The planting, growing, or exactly as it was.
 */
export function plantingAfterSowing(
  crop: CropRecord,
  planting: Planting,
  family: TaskFamily,
  on: string,
): Planting {
  if (planting.status !== 'planned') return planting;
  if (!SOWING_FAMILIES.includes(family)) return planting;
  const stage = stageASowingEnters(crop.stages, family);
  if (stage === undefined) return planting;
  return {
    ...planting,
    status: 'active',
    current_stage_key: stage.stage_key,
    stage_entered_on: on,
    // The day this planting first existed as something the gardener was looking
    // after, which for a seed is the day it went in. The succession chain reads
    // exactly this pair, so it counts its interval from the day the gardener
    // sowed rather than from the day the plan expected.
    started_on: on,
    raised_under_cover: family === 'sow.indoor',
  };
}

/**
 * One planting, moved on where the job the gardener answered is the one its next
 * stage is waiting for.
 *
 * The third of the three entry-condition kinds a curated record uses, and the
 * last one to get a reader. `season/sown.ts` on the device already reads a
 * completed sowing, but only as the bridge that puts a `planned` planting into
 * the ground; nothing read a completed job for a planting that was already
 * growing. Nine of the thirty-five records gate `vegetative` on a completed
 * `transplant`, so aubergine, basil, broccoli, cabbage, cauliflower, celosia,
 * cherry tomato, kale and sweet pepper answered that job every morning of its
 * window and stood at `seedling` until the season ended.
 *
 * **The family is matched against the record's own gate and never against a list
 * kept here.** A stage that carries `entry_condition: { kind: task_completed,
 * family: X }` is the record saying that completing a job of family X is what
 * enters it, and a second list in this file would be a second answer to that
 * question. So there is no table of families that may move a plant: a family no
 * record names can never match, and a family a record does name is the record
 * speaking.
 *
 * **The guard is the plant's own position, and it is the whole of the
 * idempotence**, exactly as it is for `plantingAfterObservation`. The wait is
 * re-derived from the planting's own two fields rather than trusted from the
 * caller, so replaying a whole log of answers moves nothing twice and an answer
 * about a gate the plant is already past leaves it where it is.
 *
 * **A planting that is not `active` is left alone**, which is what keeps this
 * and the sowing bridge from both firing on one answer. `season/sown.ts` owns
 * the `planned` half, and it does more than move a stage: it writes the status,
 * the day the plant started and where the seed went. This owns the half after
 * that.
 *
 * **The day is the day the work happened**, which is the day the stage was
 * entered and what every `elapsed_days` gate after it counts from. A job
 * answered after its window closed carries the day the gardener says they did
 * it; see `day/completion.ts`.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @param family - The family of the job the gardener answered Done.
 * @param on - The day the work happened, as `YYYY-MM-DD`.
 * @returns The planting, at its new stage, or exactly as it was.
 */
export function plantingAfterCompletedTask(
  crop: CropRecord,
  planting: Planting,
  family: TaskFamily,
  on: string,
): Planting {
  if (planting.status !== 'active') return planting;
  const wait = standingOn(crop, planting, on).waitingOn;
  if (wait.kind !== 'task' || wait.family !== family) return planting;
  return { ...planting, current_stage_key: wait.stageKey, stage_entered_on: on };
}

/** The day a planting entering `enteredOn` reaches a stage `days` later. */
function dayAfter(enteredOn: string, days: number): string {
  return formatIsoDate(addDays(parseIsoDate(enteredOn), days));
}

/**
 * True where the planting leaves no doubt that it was raised under cover.
 *
 * The fallback, for a planting that does not answer `raised_under_cover` for
 * itself. Two readings, in the order they settle the question. A plant somebody
 * else raised came from under cover whatever the record says about sowing it,
 * which is what `seedling` means in `data/enums/planting_source.yaml` and what
 * `hardensOffHere` already says about carrying one into a greenhouse; it is also
 * the answer `raisedUnderCoverFor` in the app writes for every bought plant, so
 * reading it here keeps a fixture that predates the field agreeing with a
 * planting the product creates today. Otherwise `propagation_methods` is the
 * record's own account of how this crop can be started: a crop that lists no
 * direct sowing at all has only the one route, so every stage before planting
 * out is spent indoors, and a crop that lists direct sowing could have gone
 * either way and is read as standing in the bed.
 */
function raisedOnlyUnderCover(crop: CropRecord, planting: Planting): boolean {
  return planting.source === 'seedling' || !crop.sowing.propagation_methods.includes('direct_sow');
}

/**
 * Whether this plant was raised under cover at all.
 *
 * The planting's own answer where it has one, and the record's account of the
 * crop where it has not. Three readers, and they ask for three different
 * reasons. `isUnderCover` in `generate.ts` asks it second, once the plant is
 * known to be standing where a raised plant waits. `ruleHardenOff` asks it
 * alone, because a run of daily cards is for a plant that has been raised
 * somewhere sheltered and now has to meet full sun, wind and the night, and a
 * plant sown straight into the bed in April has been meeting all three since
 * April. And the walk below asks it to choose which of a stage's two entry
 * conditions is the one this plant is actually waiting on.
 *
 * It lives here rather than beside the first of those three because the walk
 * needs it and the generator already reaches this file through `observe.ts`.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @returns True where the plant was raised somewhere sheltered.
 */
export function wasRaisedUnderCover(crop: CropRecord, planting: Planting): boolean {
  return planting.raised_under_cover ?? raisedOnlyUnderCover(crop, planting);
}

/**
 * The condition this planting enters this stage by.
 *
 * A stage carries one condition and may carry a second for a plant sown where
 * it will grow. Which of the two applies is a fact about the planting rather
 * than about the crop, so it is settled here and every reader below takes the
 * answer rather than reaching for the field.
 *
 * Absent is the ordinary case: 31 of the 35 records publish one route or gate
 * their stages on something both routes reach, and for them this is the field
 * itself.
 *
 * @param stage - The stage being entered.
 * @param underCover - Whether this plant was raised somewhere sheltered.
 * @returns The condition that enters it.
 */
function entryConditionOf(stage: CropStage, underCover: boolean): StageEntryCondition {
  if (underCover) return stage.entry_condition;
  return stage.entry_condition_direct_sown ?? stage.entry_condition;
}

/**
 * The day time alone puts a planting into this stage, or null where time is not
 * what it is waiting for.
 *
 * @param stage - The stage being entered.
 * @param enteredOn - The day the stage before it was entered.
 * @returns The day, or null.
 */
function timedEntryOf(stage: CropStage, enteredOn: string, underCover: boolean): string | null {
  const condition = entryConditionOf(stage, underCover);
  return condition.kind === 'elapsed_days' ? dayAfter(enteredOn, condition.days) : null;
}

/** The wait for a gate that is neither an observation nor a stretch of time. */
function waitForJob(stage: CropStage, condition: StageEntryCondition): StageWait {
  return condition.kind === 'task_completed'
    ? { kind: 'task', stageKey: stage.stage_key, family: condition.family }
    : { kind: 'no_reader', stageKey: stage.stage_key, condition: condition.kind };
}

/**
 * What this stage is waiting for, named rather than guessed at.
 *
 * @param stage - The stage being entered.
 * @param enteredOn - The day the stage before it was entered.
 * @returns The wait.
 */
function waitFor(stage: CropStage, enteredOn: string, underCover: boolean): StageWait {
  const condition = entryConditionOf(stage, underCover);
  if (condition.kind === 'user_observation') {
    return { kind: 'observation', stageKey: stage.stage_key, prompt: condition.prompt };
  }
  if (condition.kind === 'elapsed_days') {
    return { kind: 'elapsed', stageKey: stage.stage_key, on: dayAfter(enteredOn, condition.days) };
  }
  return waitForJob(stage, condition);
}

/** Where a planting sits, before anything has been said about what it waits on. */
interface Position {
  readonly stageKey: StageKey;
  readonly enteredOn: string;
}

/**
 * Where a planting stands on this day, and what it is waiting for.
 *
 * Walked from where the planting already is rather than from the start of the
 * spine, because the two fields it carries are the record of everything that has
 * already happened to it, and re-deriving that from scratch would need the whole
 * answer log for a fact the planting already states.
 *
 * A planting nobody has started is returned exactly as it stands. A `planned`
 * planting is parked on the first stage of its spine before anything has
 * happened to it, so counting days from `stage_entered_on` would grow a seed
 * that is still in its packet.
 *
 * The walk is over the rest of the spine rather than over a condition, so a
 * record that ever published one stage key twice costs a wasted pass rather
 * than a hang.
 *
 * @param crop - The curated record behind this planting.
 * @param planting - The planting as it stands.
 * @param on - The day being asked about, as `YYYY-MM-DD`.
 * @returns Where it stands and what it waits on.
 */
export function standingOn(crop: CropRecord, planting: Planting, on: string): StageStanding {
  let sitting: Position = {
    stageKey: planting.current_stage_key,
    enteredOn: planting.stage_entered_on,
  };
  if (planting.status !== 'active') return { ...sitting, waitingOn: { kind: 'not_started' } };

  const from = crop.stages.findIndex((stage) => stage.stage_key === sitting.stageKey);
  if (from === -1) return { ...sitting, waitingOn: { kind: 'off_spine' } };

  const underCover = wasRaisedUnderCover(crop, planting);
  for (const next of crop.stages.slice(from + 1)) {
    const entered = timedEntryOf(next, sitting.enteredOn, underCover);
    if (entered === null || entered > on) {
      return { ...sitting, waitingOn: waitFor(next, sitting.enteredOn, underCover) };
    }
    sitting = { stageKey: next.stage_key, enteredOn: entered };
  }
  return { ...sitting, waitingOn: { kind: 'end_of_spine' } };
}

/**
 * The planting as it stands on this day, moved along by whatever time settled.
 *
 * The same object back where nothing moved, which is what lets a caller store
 * the result unconditionally and still write nothing on the ordinary day when
 * no plant in the garden crossed a stage.
 *
 * @param crop - The curated record behind this planting.
 * @param planting - The planting as it stands.
 * @param on - The day being asked about, as `YYYY-MM-DD`.
 * @returns The planting, at the stage it has reached.
 */
export function advancedPlanting(crop: CropRecord, planting: Planting, on: string): Planting {
  const standing = standingOn(crop, planting, on);
  if (standing.stageKey === planting.current_stage_key) return planting;
  return {
    ...planting,
    current_stage_key: standing.stageKey,
    stage_entered_on: standing.enteredOn,
  };
}

/**
 * One space with each of its plants at the stage the day has brought it to.
 *
 * Both callers need the same fold and neither may write its own: the engine
 * grows a space as it walks the days of a plan, and the device grows the stored
 * one as real days pass, so two folds would be two answers to where a garden
 * stands. A crop the caller holds no record for is left exactly as it is, which
 * is the only honest answer when the spine it would be walked along is missing.
 *
 * The same object back where nothing moved, which is the ordinary day: a plant
 * crosses a stage a handful of times in a season.
 *
 * @param space - The space as the caller holds it.
 * @param crops - The curated record behind every crop it plants, keyed by slug.
 * @param on - The day being asked about, as `YYYY-MM-DD`.
 * @returns The space, with each planting at the stage it has reached.
 */
export function advancedSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  on: string,
): GardenSpace {
  const plantings = space.plantings.map((planting) => {
    const crop = crops.get(planting.crop_slug);
    return crop === undefined ? planting : advancedPlanting(crop, planting, on);
  });
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}
