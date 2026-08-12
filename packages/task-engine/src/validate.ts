import {
  ENUM_DEFINITIONS,
  TASK_VOLUME_CAPS,
  WEEKLY_RELEASE_CAP_BY_TIME_BUDGET,
  WEEKLY_RELEASE_WINDOW_DAYS,
  WINDOW_BOUNDS_BY_FAMILY,
  type JudgedCandidate,
  type SlotValue,
  type TaskCandidate,
} from '@trellis/domain';
import { fieldConfidence, type CropRecord } from '@trellis/crop-schema/pure';

import type { GenerationContext } from './context.js';
import { TEMPLATES_BY_ID, type TaskTemplate } from './templates.js';

/** Milliseconds in one hour, for checking a window against its family's bounds in hours. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * Slots whose value must be a member of a named enumeration.
 *
 * New in this revision of the plan, and the check that keeps the closed
 * vocabularies honest at the point they reach a user. A slot carrying a value
 * that was valid last week and has since been renamed produces a task that
 * reads correctly and means nothing.
 */
const ENUM_TYPED_SLOTS: Readonly<Record<string, string>> = {
  support_kind: 'support_required',
};

/**
 * Numeric slots that must sit inside a range the crop record itself states.
 *
 * The check reads the record rather than a table here, so a corrected record
 * immediately tightens the check. Plan section 5.3, unit and range. The slot name
 * carries no unit, because the template it belongs to declares which unit its
 * source used; the range is read from the record in that same unit, so the two
 * are comparable numbers and neither is converted here.
 */
const RANGE_CHECKED_SLOTS: Readonly<
  Record<string, (crop: CropRecord) => { min: number; max: number } | undefined>
> = {
  sow_depth: (crop) => crop.sowing.sow_depth_mm,
  spacing: (crop) => crop.sowing.spacing_in_row_cm,
};

/** Why a candidate was refused, in the words the simulator and the diary print. */
export interface Rejection {
  readonly candidate: TaskCandidate;
  readonly reason: string;
}

/** What the validator returns. Nothing is dropped silently. */
export interface ValidationResult {
  readonly validated: readonly TaskCandidate[];
  readonly judged: readonly JudgedCandidate[];
}

function numericSlot(slots: Readonly<Record<string, SlotValue>>, name: string): number | undefined {
  const value = slots[name];
  return typeof value === 'number' ? value : undefined;
}

/** A field group as this check reads it, which is its confidence and its overrides. */
type CitedGroup = Parameters<typeof fieldConfidence>[0];

/**
 * The field groups a justification may cite directly, by the name it cites them
 * under.
 *
 * A table rather than a switch, because every entry does the same thing with a
 * different group and a case ladder grew a branch per field group until the
 * complexity gate caught it. `greenhouse` and `stages` stay out of it: neither
 * carries its own provenance, so each needs its own resolution below.
 *
 * A lookup returning null is a group the record does not carry, which is `heat`
 * and `training`. That is a different answer from a name the table has never
 * heard of, and the two must not collapse: the first means the candidate cited
 * a group that is not there and `rejectForHeatProvenance` refuses it, and the
 * second means the path is not a field group at all. A pinch task cannot reach
 * that state, because the generator gates on the group and `training-path` in
 * the crop linter refuses a record that pinches without one.
 */
const CITED_GROUPS: Readonly<Record<string, (crop: CropRecord) => CitedGroup | null>> = {
  suitability: (crop) => crop.suitability,
  sowing: (crop) => crop.sowing,
  medium: (crop) => crop.medium,
  water: (crop) => crop.water,
  harvest: (crop) => crop.harvest,
  training: (crop) => crop.training,
  heat: (crop) => crop.heat,
};

/**
 * Resolves the field group a dotted justification path points at.
 *
 * @returns The group's effective confidence for that field, or null when the
 *          path names something the record does not have.
 */
function confidenceOfField(crop: CropRecord, path: string): 'high' | 'medium' | 'low' | null {
  const [group = '', ...rest] = path.split('.');
  const field = rest.join('.');

  const cited = CITED_GROUPS[group]?.(crop);
  if (cited !== undefined) return cited === null ? null : fieldConfidence(cited, field);
  if (group === 'greenhouse') return greenhouseTargetConfidence(crop, rest);
  if (group === 'stages') return stageFieldConfidence(crop, field);
  return null;
}

/** The confidence of the greenhouse target row a dotted path's last segment names. */
function greenhouseTargetConfidence(
  crop: CropRecord,
  rest: readonly string[],
): 'high' | 'medium' | 'low' | null {
  const stageKey = rest[rest.length - 1];
  const target = crop.greenhouse.targets.find((row) => row.stage_key === stageKey);
  return target?.confidence ?? null;
}

/**
 * The confidence governing one stage field.
 *
 * A stage field inherits the confidence of the group that governs it.
 * `water_mm_per_week` on a stage is a water figure and is gated by the water
 * group, and a stage frost tolerance is gated by suitability.
 */
function stageFieldConfidence(crop: CropRecord, field: string): 'high' | 'medium' | 'low' | null {
  if (field.endsWith('water_mm_per_week')) return fieldConfidence(crop.water, 'water_mm_per_week');
  if (field.endsWith('frost_tolerance_at_stage'))
    return fieldConfidence(crop.suitability, 'frost_tolerance');
  return crop.suitability.confidence;
}

/** Every check, in the order they run. The first failure is the reason reported. */
function reject(
  context: GenerationContext,
  candidate: TaskCandidate,
  accepted: readonly TaskCandidate[],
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
    () => rejectForDuplicate(context, candidate, accepted),
    () => rejectForVolume(context, accepted),
  ]);
}

/**
 * Runs checks in order and stops at the first one that gives a reason.
 *
 * Each check is a thunk rather than a value so that a later check never runs
 * once an earlier one has already decided, which is what the chain of early
 * returns this replaces did.
 */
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

/** Entity existence: a planting in this space, and a container that still exists. */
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

/** Every slot the template names was supplied, because a blank in the copy is a defect. */
function rejectForMissingSlots(candidate: TaskCandidate, template: TaskTemplate): string | null {
  for (const slot of template.required_slots) {
    if (!(slot in candidate.slot_values))
      return `template ${template.id} needs a ${slot} slot and none was supplied`;
  }
  return null;
}

/** An enumerated slot still carries a value the catalogue declares. */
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

/** A numeric slot sits inside the range the crop record itself states. */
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

/** Slots present, ranges respected, and enumerated values still in the catalogue. */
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

/** Window sanity: a length its family permits, and a start before its end. */
function rejectForWindow(candidate: TaskCandidate): string | null {
  const bounds = WINDOW_BOUNDS_BY_FAMILY[candidate.family];
  const hours =
    (candidate.window_end.getTime() - candidate.window_start.getTime()) / MILLISECONDS_PER_HOUR;
  if (hours <= 0) return 'the window ends before it starts';
  if (hours < bounds.minHours || hours > bounds.maxHours) {
    return `a ${candidate.family} window must be ${String(bounds.minHours)} to ${String(bounds.maxHours)} hours and this one is ${hours.toFixed(0)}`;
  }
  return null;
}

/**
 * The confidence gate, which is what gives plan section 7.6 its teeth.
 *
 * A candidate whose justification cites a crop field the record marks `low` is
 * rejected outright. Silence is safe and invention is not, so an incomplete
 * record ships without generating anything from the incomplete part.
 */
function rejectForConfidence(candidate: TaskCandidate, crop: CropRecord): string | null {
  for (const path of candidate.justification.crop_fields) {
    if (confidenceOfField(crop, path) === 'low') {
      return `crop field ${crop.slug}.${path} is marked low confidence, so no task may be built from it`;
    }
  }
  return null;
}

/** The safety carve-out: a safety-critical template has no model-writable slot at all. */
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

/** Greenhouse provenance: every target number must come from a curated row. */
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
  const night = numericSlot(candidate.slot_values, 'night_temp_min');
  if (day !== target.air_temp_day_c.max || night !== target.air_temp_night_c.min) {
    return 'the greenhouse temperatures in the task do not match the curated target row';
  }
  return null;
}

/**
 * Heat provenance: the task's two temperatures come from the record and agree.
 *
 * The same job the greenhouse check does, for the same reason. The onset has to
 * be the record's own curated figure rather than a rounded or converted one,
 * and the peak has to sit at or above it, because a task that said "days
 * reaching 25 degrees, which is above the 30 this crop stands" is a sentence
 * that fired on arithmetic nobody would trust again.
 */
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

/**
 * Duplicate suppression: one open task per template per planting per overlapping window.
 *
 * The template and not the family, on both halves of the check. For every
 * family with one template the two are the same test, and for `acquire` they
 * are not: seed and fill are two different jobs about the same planting on the
 * same day, and keying on the family would silently drop the second one.
 */
function rejectForDuplicate(
  context: GenerationContext,
  candidate: TaskCandidate,
  accepted: readonly TaskCandidate[],
): string | null {
  const overlaps = (start: Date, end: Date): boolean =>
    candidate.window_start.getTime() < end.getTime() &&
    start.getTime() < candidate.window_end.getTime();

  const openMatch = context.openTasks.find(
    (task) =>
      task.planting_id === candidate.planting_id &&
      task.template_id === candidate.template_id &&
      overlaps(task.window_start, task.window_end),
  );
  if (openMatch !== undefined) {
    return `a ${candidate.family} task for this planting is already open in an overlapping window`;
  }
  const acceptedMatch = accepted.find(
    (other) =>
      other.planting_id === candidate.planting_id &&
      other.template_id === candidate.template_id &&
      overlaps(other.window_start, other.window_end),
  );
  return acceptedMatch === undefined
    ? null
    : `this pass already produced a ${candidate.family} task for this planting`;
}

/**
 * The gardener's own answer to "how much time do you have", as a number of
 * tasks, or null where nobody has been asked.
 *
 * The one gate here that is a person's stated choice rather than a designed
 * ceiling. Onboarding step 6 promises exactly this: "This sets how many jobs I
 * hand you in a week."
 */
function weeklyBudgetReason(
  context: GenerationContext,
  accepted: readonly TaskCandidate[],
): string | null {
  if (context.timeBudget === null) return null;
  const cap = WEEKLY_RELEASE_CAP_BY_TIME_BUDGET[context.timeBudget];
  if (context.releasedThisWeek + accepted.length < cap) return null;
  return (
    `this gardener asked for ${String(cap)} jobs a week and has already had ` +
    `${String(context.releasedThisWeek)} in the last ${String(WEEKLY_RELEASE_WINDOW_DAYS)} days`
  );
}

/** The volume cap, which makes reasonable task volume a guarantee rather than a judgement. */
function rejectForVolume(
  context: GenerationContext,
  accepted: readonly TaskCandidate[],
): string | null {
  const weekly = weeklyBudgetReason(context, accepted);
  if (weekly !== null) return weekly;
  if (accepted.length >= TASK_VOLUME_CAPS.maxCandidatesPerPass) {
    return `the pass cap of ${String(TASK_VOLUME_CAPS.maxCandidatesPerPass)} candidates is already met`;
  }
  if (context.releasedToday + accepted.length >= TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay) {
    return `this space has already had ${String(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay)} tasks released today`;
  }
  if (context.openTasks.length + accepted.length >= TASK_VOLUME_CAPS.maxOpenPerSpace) {
    return `this space already has ${String(TASK_VOLUME_CAPS.maxOpenPerSpace)} open tasks`;
  }
  return null;
}

/**
 * Everything checkable, checked by code.
 *
 * Code is free, instant, reproducible and testable, and a model asked to check
 * whether a task references a plant that exists is a worse EXISTS query. When
 * the cap binds, candidates are dropped by ascending urgency and every drop is
 * recorded: silent truncation would read as "we covered everything" when it did
 * not.
 *
 * @param context - The same context the generator ran against.
 * @param candidates - Candidates in generation order.
 * @returns The candidates that survived, and a judgement for every one.
 */
export function validateCandidates(
  context: GenerationContext,
  candidates: readonly TaskCandidate[],
): ValidationResult {
  // Highest urgency first, so the cap drops the least important candidate
  // rather than whichever rule happened to run last.
  const ordered = [...candidates].sort((left, right) => right.urgency - left.urgency);
  const validated: TaskCandidate[] = [];
  const judged: JudgedCandidate[] = [];

  for (const candidate of ordered) {
    const reason = reject(context, candidate, validated);
    if (reason === null) {
      validated.push(candidate);
      judged.push({ candidate, status: 'validated', reason: null });
    } else {
      judged.push({ candidate, status: 'rejected', reason });
    }
  }
  return { validated, judged };
}
