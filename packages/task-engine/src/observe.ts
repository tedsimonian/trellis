import {
  differenceInDays,
  formatIsoDate,
  parseIsoDate,
  type Planting,
  type StageKey,
} from '@trellis/domain';
import type { CropRecord, CropStage } from '@trellis/crop-schema/pure';

import type { GenerationContext, ResolvedPlanting } from './context.js';
import { standingOn } from './stage.js';

/**
 * Asking a gardener what their plant looks like, which is the one thing a stage
 * machine cannot supply.
 *
 * `stage.ts` walks the spine as far as time alone can carry a planting and
 * names what stopped it. On all 35 curated records the second stage is stopped
 * by a `user_observation`, so until something asks, every planting in every
 * garden reaches its first stage and stays there: the walkthrough of 19 August
 * measured a whole Minneapolis season as `water.outdoor` and nothing else. This
 * is the rule that asks.
 *
 * **It is a task with a window, because the design system says so.**
 * `voice-confirmation.html` rules a question like this out of the confirmation
 * card in its own first panel: a question that needs the gardener to walk
 * outside and look "is a task with a window like any other task, and it is
 * scheduled rather than asked". All 125 curated prompts are of that kind, so
 * this is an ordinary released candidate, in the `observe.confirm` family whose
 * own rationale in `data/enums/task_family.yaml` names germination first: "Ask a
 * question whose answer the engine cannot obtain any other way. Germination,
 * rainfall, whether a task was done."
 *
 * **The question is the record's own and this file writes none of it.**
 * `waitingOn` carries the curated prompt with it, so the words on the card come
 * from the same field the walker reads. What this decides is when to ask, how
 * long the question stands, and which plant is asked about.
 *
 * **When to ask is the crop's own stage band, and asking is not claiming.**
 * A planting standing on a stage whose record says it typically lasts 6 to 13
 * days is asked from day 6, because before the bottom of that band there is
 * nothing to see. Pull request 176 and `stage.ts` both refuse to use
 * `typical_duration_days` to *advance* a planting, and this does not: advancing
 * on it would be the product claiming a plant had germinated because the average
 * one would have, and asking on it is the opposite of that claim. Every one of
 * the 125 observation gates has a band on the stage before it, so nothing is
 * guessed and a stage that ever loses one is held rather than asked about.
 *
 * **The window is the rest of that band, which is also the re-ask cadence.**
 * A band of 6 to 13 days is seven days of honest uncertainty, so the question
 * stands for seven days and is raised again when it closes; the validator's own
 * duplicate check is what spaces them, exactly as it spaces a watering job. The
 * family's bounds clamp it to between one and seven days.
 *
 * **One plant a morning, and the longest wait first.** A bed of four crops
 * germinating in one week is four questions on one morning, and the day is a
 * short stack of four cards worked one at a time. Four questions would spend the
 * whole day on questions rather than on work, so the rule asks about one plant
 * per space per day and the others are asked on the mornings after. Nothing is
 * lost: a plant already carrying an open question is skipped, so the next
 * morning reaches the next plant rather than repeating the first.
 *
 * Pure, like every other rule here. The instant, the garden and the records all
 * arrive in the context.
 */

/**
 * Which template asks about each stage a curated record ever gates on a look.
 *
 * Six of them, which is every `stage_key` any of the 125 observation gates
 * names. One template per stage rather than one template with a stage slot,
 * because the headline is the part a gardener reads first and "Look for the
 * first radish shoots" and "Is the radish ready" are not one sentence with a
 * word swapped. The copy-length gate measures each of them separately for the
 * same reason.
 *
 * A partial record over `StageKey`, deliberately: `sown` is entered by
 * completing a sowing job and the last four values are declared for the
 * perennial pass and the end-of-life family, and none of the five is ever
 * something a gardener is asked to confirm by eye. A record that ever gates one
 * of them on an observation is held rather than asked about, which
 * `templateForStage` is what makes true.
 */
export const OBSERVATION_TEMPLATE_BY_STAGE: Readonly<Partial<Record<StageKey, string>>> = {
  germinated: 'observe.confirm.germinated',
  seedling: 'observe.confirm.seedling',
  vegetative: 'observe.confirm.vegetative',
  flowering: 'observe.confirm.flowering',
  fruiting: 'observe.confirm.fruiting',
  harvest: 'observe.confirm.harvest',
};

/** The template that asks about one stage, or nothing where none does. */
function templateForStage(stageKey: StageKey): string | undefined {
  return OBSERVATION_TEMPLATE_BY_STAGE[stageKey];
}

/**
 * The stage a template asks about, or null where it asks about something else.
 *
 * The inverse of the table above, and the reason it is exported: the phone reads
 * an answered question back into a stage advance, and reading it off the same
 * table the rule wrote it from is what stops the two disagreeing. Taking the
 * identifier apart would work today and would stop working the day a template is
 * renamed, which is the argument `season/sown.ts` already makes about resolving
 * a completion through the season's own candidates.
 *
 * @param templateId - The template a released job carries.
 * @returns The stage a Yes puts the planting into, or null.
 */
export function stageObservedBy(templateId: string): StageKey | null {
  for (const [stageKey, id] of Object.entries(OBSERVATION_TEMPLATE_BY_STAGE)) {
    if (id === templateId) return stageKey as StageKey;
  }
  return null;
}

/** Whether a template is one of the six that ask what a plant looks like. */
export function isStageObservation(templateId: string): boolean {
  return stageObservedBy(templateId) !== null;
}

/** One plant the day should ask about, and everything the card needs. */
export interface ObservationRequest {
  readonly planting: ResolvedPlanting['planting'];
  readonly crop: CropRecord;
  /** The stage a Yes puts the planting into. */
  readonly stageKey: StageKey;
  /** The stage it is standing on today, which the precondition names. */
  readonly standingOnStage: StageKey;
  /** The record's own question, carried from the entry condition and never rewritten. */
  readonly prompt: string;
  /** The template that asks about that stage. */
  readonly templateId: string;
  /** How long the question stands, in days, before the family's bounds clamp it. */
  readonly windowDays: number;
  /** How long the plant has been standing on its current stage, in days. */
  readonly waitingDays: number;
}

/** Why one plant is not being asked about today, or null when it should be. */
export interface ObservationHold {
  readonly planting: ResolvedPlanting['planting'];
  readonly reason: string;
}

/** What one pass over the space decided about every plant on it. */
export interface ObservationPass {
  /** The plants worth asking about, longest wait first. */
  readonly due: readonly ObservationRequest[];
  /** Every plant that is waiting on a look and is not being asked today, and why. */
  readonly held: readonly ObservationHold[];
}

/** The stage the crop record puts after the one a planting stands on, or nothing. */
function stageOnTheSpine(crop: CropRecord, stageKey: StageKey): CropStage | undefined {
  return crop.stages.find((stage) => stage.stage_key === stageKey);
}

/**
 * The earliest day worth asking on, counted from the day the stage was entered.
 *
 * The bottom of the record's own band for the stage the planting is standing
 * on, because that is the first day a typical plant of this crop could have
 * moved off it. Asking sooner would be asking somebody to look at bare soil.
 *
 * @param stage - The stage the planting stands on.
 * @returns The number of days, or null where the record publishes no band.
 */
function daysBeforeAsking(stage: CropStage | undefined): number | null {
  return stage?.typical_duration_days?.min ?? null;
}

/**
 * How long the question stands, in days.
 *
 * The width of the same band, which is the crop's own uncertainty about when
 * this stage arrives and therefore exactly how long the answer could honestly
 * stay "not yet". `windowFor` clamps it to the family's one-to-seven days, so a
 * band of forty days asks again weekly and a band of one day asks again
 * tomorrow.
 *
 * @param stage - The stage the planting stands on.
 * @returns The number of days.
 */
function questionStandsFor(stage: CropStage | undefined): number {
  const band = stage?.typical_duration_days;
  return band === undefined ? 0 : band.max - band.min;
}

/** Said when the plant has not been on its stage long enough to be worth looking at. */
function tooSoonReason(crop: CropRecord, stageKey: StageKey, daysToGo: number): string {
  return (
    `the ${crop.common_name.toLowerCase()} typically takes ${String(daysToGo)} more days to ` +
    `reach ${stageKey}, so there is nothing to see yet`
  );
}

/** Said when a question about this plant is already standing. */
const ALREADY_ASKED = 'a question about this plant is already open';

/** Said when the day has already asked about another plant in this space. */
const ONE_A_MORNING = 'one question about a plant is enough for one morning';

/** Said when no template asks about the stage the record is waiting on. */
function noTemplateReason(stageKey: StageKey): string {
  return `nothing asks a gardener to confirm ${stageKey} by eye`;
}

/** Said when the record publishes no band for the stage the plant is standing on. */
const NO_BAND =
  'the record says nothing about how long this stage lasts, so nothing knows when to ask';

/** What one plant is waiting on, once it is known to be waiting on a look. */
interface Waiting {
  /** The stage a Yes would put it into. */
  readonly stageKey: StageKey;
  readonly prompt: string;
  /**
   * The stage it is actually standing on today, which is the walker's answer
   * and not the planting's own field.
   *
   * The two differ whenever time has carried a planting past one or more
   * `elapsed_days` gates since it was last stored, which is the ordinary case:
   * a radish stored on `seedling` is standing on `vegetative` a fortnight later,
   * and the band that says when to ask is `vegetative`'s. Reading the stored
   * field instead counted the wrong band from the right day.
   */
  readonly standingOnStage: StageKey;
  /** The day it entered that stage, which is what the band is counted from. */
  readonly enteredOn: string;
}

/** What this plant is waiting for a person to see, or null where it waits on something else. */
function waitingOnALook(item: ResolvedPlanting, on: string): Waiting | null {
  const standing = standingOn(item.crop, item.planting, on);
  const wait = standing.waitingOn;
  if (wait.kind !== 'observation') return null;
  return {
    stageKey: wait.stageKey,
    prompt: wait.prompt,
    standingOnStage: standing.stageKey,
    enteredOn: standing.enteredOn,
  };
}

/**
 * Whether a question about this plant is already standing.
 *
 * Keyed on the planting rather than on the template, which is stricter than the
 * validator's own duplicate check and is meant to be: a plant is asked one thing
 * at a time, so a germination question still open must not be joined by a
 * seedling one the moment the walker moves on.
 */
function alreadyAsked(context: GenerationContext, plantingId: string): boolean {
  return context.openTasks.some(
    (task) => task.planting_id === plantingId && isStageObservation(task.template_id),
  );
}

/** The request one waiting plant would make today, or the reason it makes none. */
function requestFor(
  context: GenerationContext,
  item: ResolvedPlanting,
  waiting: Waiting,
): ObservationRequest | ObservationHold {
  const { planting, crop } = item;
  const templateId = templateForStage(waiting.stageKey);
  if (templateId === undefined) {
    return { planting, reason: noTemplateReason(waiting.stageKey) };
  }
  const standing = stageOnTheSpine(crop, waiting.standingOnStage);
  const before = daysBeforeAsking(standing);
  if (before === null) return { planting, reason: NO_BAND };

  const waitingDays = differenceInDays(parseIsoDate(waiting.enteredOn), context.at);
  if (waitingDays < before) {
    return { planting, reason: tooSoonReason(crop, waiting.stageKey, before - waitingDays) };
  }
  if (alreadyAsked(context, planting.id)) return { planting, reason: ALREADY_ASKED };

  return {
    planting,
    crop,
    stageKey: waiting.stageKey,
    standingOnStage: waiting.standingOnStage,
    prompt: waiting.prompt,
    templateId,
    windowDays: questionStandsFor(standing),
    waitingDays,
  };
}

/** Whether one outcome of the pass is a question rather than a reason not to ask. */
function isRequest(outcome: ObservationRequest | ObservationHold): outcome is ObservationRequest {
  return 'prompt' in outcome;
}

/**
 * The longest wait first, and the identifier to break a tie.
 *
 * Longest first because a plant that has been waiting a fortnight is the one
 * holding its own season up, and the tie-break is what keeps a morning's choice
 * the same on two reads of one day.
 */
function longestWaitFirst(left: ObservationRequest, right: ObservationRequest): number {
  const byWait = right.waitingDays - left.waitingDays;
  return byWait === 0 ? left.planting.id.localeCompare(right.planting.id) : byWait;
}

/**
 * Which plants in one space are waiting on a look, and which one to ask about.
 *
 * The whole pass rather than only the winner, so the simulator and the tests can
 * read why every other plant was left alone. `ruleObserveStage` takes the first
 * of `due` and holds the rest.
 *
 * @param context - The assembled context, which carries the day and the open jobs.
 * @param items - The space's plantings, each paired with its curated record.
 * @returns The questions worth asking, longest wait first, and every reason not to.
 */
export function observationsDue(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): ObservationPass {
  const on = formatIsoDate(context.at);
  const due: ObservationRequest[] = [];
  const held: ObservationHold[] = [];
  for (const item of items) {
    const waiting = waitingOnALook(item, on);
    if (waiting === null) continue;
    const outcome = requestFor(context, item, waiting);
    if (isRequest(outcome)) due.push(outcome);
    else held.push(outcome);
  }
  due.sort(longestWaitFirst);
  return {
    due,
    held: [
      ...held,
      ...due.slice(1).map((request) => ({ planting: request.planting, reason: ONE_A_MORNING })),
    ],
  };
}

/**
 * One planting, moved on if the gardener's answer is about where it stands.
 *
 * The one definition of what an answer does to a plant, here rather than in the
 * two places that fold it, because the app and the season simulator both have to
 * mean the same thing by it and two readings of one rule drift the first time
 * either is edited.
 *
 * **The guard is the plant's own position, and it is the whole of the
 * idempotence.** The wait is re-derived from the planting's own two fields
 * rather than trusted from the caller, so replaying a whole log of answers moves
 * nothing twice, a list worked out from an earlier render moves nothing again,
 * and an answer about a stage the plant has already passed leaves it exactly
 * where it is rather than pulling it backwards.
 *
 * **The day is the day the gardener looked**, which is the day the stage was
 * entered and what every `elapsed_days` gate after it counts from.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @param stageKey - The stage the answer says it has reached.
 * @param on - The day they looked, as `YYYY-MM-DD`.
 * @returns The planting, at its new stage, or exactly as it was.
 */
export function plantingAfterObservation(
  crop: CropRecord,
  planting: Planting,
  stageKey: StageKey,
  on: string,
): Planting {
  if (planting.status !== 'active') return planting;
  const wait = standingOn(crop, planting, on).waitingOn;
  if (wait.kind !== 'observation' || wait.stageKey !== stageKey) return planting;
  return { ...planting, current_stage_key: stageKey, stage_entered_on: on };
}
