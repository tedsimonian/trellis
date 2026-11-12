import {
  ENUM_DEFINITIONS,
  TASK_VOLUME_CAPS,
  WINDOW_BOUNDS_BY_FAMILY,
  WITHHOLDING_COST_BY_FAMILY,
  countsTowardTheWeeklyBudget,
  isWatering,
  weeklyReleaseCap,
  type JudgedCandidate,
  type SlotValue,
  type Task,
  type TaskCandidate,
  MILLISECONDS_PER_HOUR,
} from '@trellis/domain';
import type { CropRecord, GreenhouseTarget } from '@trellis/crop-schema/pure';

import { speaksForTheCandidatesDay } from './answered-day.js';
import { silencingField } from './confidence.js';
import type { GenerationContext } from './context.js';
import {
  frostNightHasGone,
  frostNightIsAfter,
  supersessionReplacements,
} from './weather-supersession.js';
import { isFrostCheck } from './frost-protection.js';
import { isStageAssumption, isStageObservation } from './observe.js';
import { oneTimeJobIsDone } from './one-time-jobs.js';
import { hasBeenHeldLongEnough, weeklyBudgetRefusal } from './held.js';
import { fundsJob, isOutsideTheWeeklyCap } from './supply.js';
import { isTheSameJob, repeatsTheJob } from './subject.js';
import { TEMPLATES_BY_ID, type TaskTemplate } from './templates.js';

const MIN_BAND_CLAMPED_WINDOW_HOURS = 0;

const ENUM_TYPED_SLOTS: Readonly<Record<string, string>> = {
  support_kind: 'support_required',
};

const RANGE_CHECKED_SLOTS: Readonly<
  Record<string, (crop: CropRecord) => { min: number; max: number } | undefined>
> = {
  sow_depth: (crop) => crop.sowing.sow_depth_mm,
  spacing: (crop) => crop.sowing.spacing_in_row_cm,
};

export interface ValidationResult {
  readonly validated: readonly TaskCandidate[];
  readonly judged: readonly JudgedCandidate[];
}

function numericSlot(slots: Readonly<Record<string, SlotValue>>, name: string): number | undefined {
  const value = slots[name];
  return typeof value === 'number' ? value : undefined;
}

function reject(
  context: GenerationContext,
  candidate: TaskCandidate,
  accepted: readonly TaskCandidate[],
  unwithholdable: ReadonlySet<TaskCandidate>,
): string | null {
  const template = TEMPLATES_BY_ID.get(candidate.template_id);
  if (template === undefined) {
    return `template ${candidate.template_id} is not in the catalogue`;
  }

  const entity = rejectForEntity(context, candidate);
  if (entity !== null) return entity;

  const crop = cropFor(context, candidate);
  if (crop === null) return 'the planting points at a crop record that is not loaded';

  return firstReason([
    () => rejectForSlots(candidate, template, crop),
    () => rejectForWindow(candidate),
    () => rejectForConfidence(candidate, crop),
    () => rejectForSafety(candidate, template),
    () => rejectForGreenhouseProvenance(candidate, crop),
    () => rejectForHeatProvenance(candidate, crop),
    () => rejectForSettled(context, candidate),
    () => rejectForDuplicate(context, candidate, accepted),
    () =>
      unwithholdable.has(candidate)
        ? null
        : rejectForVolume(context, candidate, accepted, unwithholdable),
  ]);
}

function firstReason(checks: readonly (() => string | null)[]): string | null {
  for (const check of checks) {
    const reason = check();
    if (reason !== null) return reason;
  }
  return null;
}

function cropFor(context: GenerationContext, candidate: TaskCandidate): CropRecord | null {
  const planting = context.space.plantings.find((row) => row.id === candidate.planting_id);
  if (planting === undefined) return null;
  return context.crops.get(planting.crop_slug) ?? null;
}

function rejectForEntity(context: GenerationContext, candidate: TaskCandidate): string | null {
  if (candidate.garden_space_id !== context.space.id) {
    return 'the candidate names a garden space that is not the one being generated for';
  }
  if (candidate.planting_id === null) return null;
  const planting = context.space.plantings.find((row) => row.id === candidate.planting_id);
  if (planting === undefined) return `no planting ${candidate.planting_id} in this space`;
  const container = context.space.containers.find((row) => row.id === planting.container_id);
  if (container === undefined)
    return `the planting's container ${planting.container_id} is not in this space`;
  return null;
}

function rejectForMissingSlots(candidate: TaskCandidate, template: TaskTemplate): string | null {
  for (const slot of template.required_slots) {
    if (!(slot in candidate.slot_values))
      return `template ${template.id} needs a ${slot} slot and none was supplied`;
  }
  return null;
}

function rejectForEnumSlots(candidate: TaskCandidate): string | null {
  for (const [slot, enumName] of Object.entries(ENUM_TYPED_SLOTS)) {
    const value = candidate.slot_values[slot];
    if (value === undefined) continue;
    const definition = ENUM_DEFINITIONS[enumName];
    if (definition === undefined)
      return `slot ${slot} is typed as the ${enumName} enumeration, which does not exist`;
    if (!definition.values.some((entry) => String(entry.value) === String(value))) {
      return `slot ${slot} carries "${String(value)}", which is not a value of the ${enumName} enumeration`;
    }
  }
  return null;
}

function rejectForRangeSlots(candidate: TaskCandidate, crop: CropRecord): string | null {
  for (const [slot, lookup] of Object.entries(RANGE_CHECKED_SLOTS)) {
    const value = numericSlot(candidate.slot_values, slot);
    const range = lookup(crop);
    if (value === undefined || range === undefined) continue;
    if (value < range.min || value > range.max) {
      return `slot ${slot} is ${String(value)}, outside the ${String(range.min)} to ${String(range.max)} the crop record states`;
    }
  }
  return null;
}

function rejectForSlots(
  candidate: TaskCandidate,
  template: TaskTemplate,
  crop: CropRecord,
): string | null {
  return (
    rejectForMissingSlots(candidate, template) ??
    rejectForEnumSlots(candidate) ??
    rejectForRangeSlots(candidate, crop)
  );
}

function windowFloorFor(candidate: TaskCandidate): number {
  return candidate.window_clamped_to_band === true
    ? MIN_BAND_CLAMPED_WINDOW_HOURS
    : WINDOW_BOUNDS_BY_FAMILY[candidate.family].minHours;
}

function rejectForWindow(candidate: TaskCandidate): string | null {
  const bounds = WINDOW_BOUNDS_BY_FAMILY[candidate.family];
  const floor = windowFloorFor(candidate);
  const hours =
    (candidate.window_end.getTime() - candidate.window_start.getTime()) / MILLISECONDS_PER_HOUR;
  if (hours <= 0) return 'the window ends before it starts';
  if (hours < floor || hours > bounds.maxHours) {
    return `a ${candidate.family} window must be ${String(floor)} to ${String(bounds.maxHours)} hours and this one is ${hours.toFixed(0)}`;
  }
  return null;
}

function rejectForConfidence(candidate: TaskCandidate, crop: CropRecord): string | null {
  const silenced = silencingField(crop, candidate.justification.crop_fields);
  if (silenced === null) return null;
  return `crop field ${crop.slug}.${silenced} is marked low confidence, so no task may be built from it`;
}

function rejectForSafety(candidate: TaskCandidate, template: TaskTemplate): string | null {
  if (!template.safety_critical) return null;
  if (template.model_writable_slots.length > 0) {
    return `template ${template.id} is safety critical and must have no model-writable slot`;
  }
  if (Object.keys(candidate.slot_values).some((slot) => slot === 'connective_weather_clause')) {
    return `template ${template.id} is safety critical and a connective clause slot was supplied`;
  }
  return null;
}

function nightMatches(candidate: TaskCandidate, target: GreenhouseTarget): boolean {
  const night = numericSlot(candidate.slot_values, 'night_temp_min');
  return night === undefined || night === target.air_temp_night_c.min;
}

function rejectForGreenhouseProvenance(candidate: TaskCandidate, crop: CropRecord): string | null {
  if (candidate.family !== 'greenhouse.condition') return null;
  const cited = candidate.justification.crop_fields.find((path) =>
    path.startsWith('greenhouse.targets.'),
  );
  if (cited === undefined) {
    return 'a greenhouse condition task must cite the curated target row its numbers came from';
  }
  const stageKey = cited.slice('greenhouse.targets.'.length);
  const target = crop.greenhouse.targets.find((row) => row.stage_key === stageKey);
  if (target === undefined) return `the cited greenhouse target ${cited} is not in the crop record`;
  const day = numericSlot(candidate.slot_values, 'day_temp_max');
  if (day !== target.air_temp_day_c.max || !nightMatches(candidate, target)) {
    return 'the greenhouse temperatures in the task do not match the curated target row';
  }
  return null;
}

function rejectForHeatProvenance(candidate: TaskCandidate, crop: CropRecord): string | null {
  if (candidate.family !== 'heat.protect') return null;
  if (crop.heat === null)
    return 'a heat task was built for a crop whose record carries no heat group';

  const onset = numericSlot(candidate.slot_values, 'onset_temperature');
  const peak = numericSlot(candidate.slot_values, 'peak_temperature');
  if (onset !== crop.heat.day_max_temp_c.min) {
    return 'the onset temperature in the task is not the one the crop record states';
  }
  if (peak === undefined || peak < onset) {
    return 'the task states a peak below the onset it fired on';
  }
  return null;
}

function rejectForSettled(context: GenerationContext, candidate: TaskCandidate): string | null {
  const planting = context.space.plantings.find((row) => row.id === candidate.planting_id);
  if (planting === undefined) return null;
  if (!oneTimeJobIsDone(planting, candidate.family)) return null;
  return `the gardener has already done the ${candidate.family} job for this planting, and it only happens once`;
}

function answersAnotherQuestion(
  context: GenerationContext,
  open: Task,
  candidate: TaskCandidate,
): boolean {
  return (
    candidate.family === 'end_of_life' &&
    context.answered.has(open.id) &&
    open.template_id !== candidate.template_id
  );
}

function rejectForDuplicate(
  context: GenerationContext,
  candidate: TaskCandidate,
  accepted: readonly TaskCandidate[],
): string | null {
  const openMatch = openCardsThisWouldRepeat(context, candidate).find(
    (task) =>
      !answersAnotherQuestion(context, task, candidate) &&
      speaksForTheCandidatesDay(task, candidate, context.forecast),
  );
  if (openMatch !== undefined) {
    return `a ${candidate.family} task for this planting is already open in an overlapping window`;
  }
  const acceptedMatch = accepted.find(
    (other) => isTheSameJob(context.space, other, candidate) && windowsOverlap(other, candidate),
  );
  return acceptedMatch === undefined
    ? null
    : `this pass already produced a ${candidate.family} task for this planting`;
}

function windowsOverlap(
  open: { readonly window_start: Date; readonly window_end: Date },
  candidate: TaskCandidate,
): boolean {
  return (
    candidate.window_start.getTime() < open.window_end.getTime() &&
    open.window_start.getTime() < candidate.window_end.getTime()
  );
}

function openCardsThisPairsWith(
  context: GenerationContext,
  candidate: TaskCandidate,
): readonly Task[] {
  return context.openTasks.filter(
    (task) =>
      !frostNightHasGone(task, context.today) &&
      isTheSameJob(context.space, task, candidate) &&
      windowsOverlap(task, candidate),
  );
}

function openCardsThisWouldRepeat(
  context: GenerationContext,
  candidate: TaskCandidate,
): readonly Task[] {
  return openCardsThisPairsWith(context, candidate).filter(
    (task) => !frostNightIsAfter(task, candidate) && repeatsTheJob(context.space, task, candidate),
  );
}

function correctsACardThePassCannotJudge(
  context: GenerationContext,
  candidate: TaskCandidate,
): boolean {
  return openCardsThisPairsWith(context, candidate).some(
    (task) => !speaksForTheCandidatesDay(task, candidate, context.forecast),
  );
}

function countsAgainstTheWeek(
  candidate: TaskCandidate,
  unwithholdable: ReadonlySet<TaskCandidate>,
): boolean {
  return !unwithholdable.has(candidate) && countsTowardTheWeeklyBudget(candidate.family);
}

function weeklyBudgetReason(
  context: GenerationContext,
  candidate: TaskCandidate,
  accepted: readonly TaskCandidate[],
  unwithholdable: ReadonlySet<TaskCandidate>,
): string | null {
  if (context.minutesAWeek === null) return null;
  if (!countsAgainstTheWeek(candidate, unwithholdable)) return null;
  const cap = weeklyReleaseCap(context.minutesAWeek);
  const acceptedAgainstTheBudget = accepted.filter((one) =>
    countsAgainstTheWeek(one, unwithholdable),
  ).length;
  if (context.releasedThisWeek + acceptedAgainstTheBudget < cap) return null;
  return weeklyBudgetRefusal(cap, context.releasedThisWeek);
}

function hasWaitedTooLong(context: GenerationContext, candidate: TaskCandidate): boolean {
  return hasBeenHeldLongEnough(context.heldSince, candidate, candidate.family, context.today);
}

function costsMoreThanADay(candidate: TaskCandidate): boolean {
  const cost = WITHHOLDING_COST_BY_FAMILY[candidate.family];
  return cost === 'the_plant' || cost === 'the_plant_but_the_week_costs_more';
}

function unwithholdableIn(
  context: GenerationContext,
  candidates: readonly TaskCandidate[],
  replacements: ReadonlySet<TaskCandidate>,
): ReadonlySet<TaskCandidate> {
  const unwithholdable = new Set([
    ...candidates.filter((one) => costsMoreThanADay(one)),
    ...candidates.filter((one) => isOutsideTheWeeklyCap(one)),
    ...candidates.filter((one) => correctsACardThePassCannotJudge(context, one)),
    ...candidates.filter((one) => hasWaitedTooLong(context, one)),
    ...replacements,
  ]);
  const funded = [...unwithholdable];
  for (const candidate of candidates) {
    if (unwithholdable.has(candidate)) continue;
    if (funded.some((job) => fundsJob(context.space, context.crops, candidate, job))) {
      unwithholdable.add(candidate);
    }
  }
  return unwithholdable;
}

function isAQuestionAboutThePlant(templateId: string): boolean {
  return (
    isStageObservation(templateId) || isStageAssumption(templateId) || isFrostCheck(templateId)
  );
}

function rejectForPassCaps(
  context: GenerationContext,
  accepted: readonly TaskCandidate[],
): string | null {
  const acceptedNotWatering = accepted.filter((one) => !isOutsideThePassCaps(one)).length;
  if (acceptedNotWatering >= TASK_VOLUME_CAPS.maxCandidatesPerPass) {
    return `the pass cap of ${String(TASK_VOLUME_CAPS.maxCandidatesPerPass)} candidates is already met`;
  }
  if (context.releasedToday + acceptedNotWatering >= TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay) {
    return `this space has already had ${String(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay)} tasks released today`;
  }
  const unansweredOpen = context.openTasks.filter(
    (task) => !context.answered.has(task.id) && !isAQuestionAboutThePlant(task.template_id),
  ).length;
  const acceptedOpen = accepted.filter((one) => !isAQuestionAboutThePlant(one.template_id)).length;
  if (unansweredOpen + acceptedOpen >= TASK_VOLUME_CAPS.maxOpenPerSpace) {
    return `this space already has ${String(TASK_VOLUME_CAPS.maxOpenPerSpace)} open tasks`;
  }
  return null;
}

function isOutsideThePassCaps(candidate: TaskCandidate): boolean {
  return isWatering(candidate.family) || isAQuestionAboutThePlant(candidate.template_id);
}

function rejectForVolume(
  context: GenerationContext,
  candidate: TaskCandidate,
  accepted: readonly TaskCandidate[],
  unwithholdable: ReadonlySet<TaskCandidate>,
): string | null {
  const weekly = weeklyBudgetReason(context, candidate, accepted, unwithholdable);
  if (weekly !== null) return weekly;
  return isOutsideThePassCaps(candidate) ? null : rejectForPassCaps(context, accepted);
}

function emitInto(
  ordered: TaskCandidate[],
  emitted: Set<TaskCandidate>,
  candidate: TaskCandidate,
): void {
  if (emitted.has(candidate)) return;
  emitted.add(candidate);
  ordered.push(candidate);
}

function orderForRelease(
  context: GenerationContext,
  candidates: readonly TaskCandidate[],
): readonly TaskCandidate[] {
  const byUrgency = [...candidates].sort(
    (left, right) =>
      Number(hasWaitedTooLong(context, right)) - Number(hasWaitedTooLong(context, left)) ||
      right.urgency - left.urgency,
  );
  const ordered: TaskCandidate[] = [];
  const emitted = new Set<TaskCandidate>();
  for (const candidate of byUrgency) {
    const funders = byUrgency.filter((other) =>
      fundsJob(context.space, context.crops, other, candidate),
    );
    for (const funder of funders) emitInto(ordered, emitted, funder);
    emitInto(ordered, emitted, candidate);
  }
  return ordered;
}

const REPLACING_NOTHING: readonly Task[] = [];

export function validateCandidates(
  context: GenerationContext,
  candidates: readonly TaskCandidate[],
  superseded: readonly Task[] = REPLACING_NOTHING,
): ValidationResult {
  const ordered = orderForRelease(context, candidates);
  const unwithholdable = unwithholdableIn(
    context,
    candidates,
    supersessionReplacements(context.space, superseded, candidates),
  );
  const validated: TaskCandidate[] = [];
  const judged: JudgedCandidate[] = [];

  for (const candidate of ordered) {
    const reason = reject(context, candidate, validated, unwithholdable);
    if (reason === null) {
      validated.push(candidate);
      judged.push({ candidate, status: 'validated', reason: null });
    } else {
      judged.push({ candidate, status: 'rejected', reason });
    }
  }
  return { validated, judged };
}
