import {
  ENUM_DEFINITIONS,
  MIN_BAND_CLAMPED_WINDOW_HOURS,
  TASK_VOLUME_CAPS,
  WEEKLY_RELEASE_WINDOW_DAYS,
  WINDOW_BOUNDS_BY_FAMILY,
  WITHHOLDING_COST_BY_FAMILY,
  weeklyReleaseCap,
  type JudgedCandidate,
  type SlotValue,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { speaksForTheCandidatesDay } from './answered-day.js';
import { silencingField } from './confidence.js';
import type { GenerationContext } from './context.js';
import {
  frostNightHasGone,
  frostNightIsAfter,
  supersessionReplacements,
} from './weather-supersession.js';
import { oneTimeJobIsDone } from './once.js';
import { fundsJob } from './supply.js';
import { isTheSameJob } from './subject.js';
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

/** Every check, in the order they run. The first failure is the reason reported. */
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
    () => (unwithholdable.has(candidate) ? null : rejectForVolume(context, accepted)),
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

/**
 * The shortest window this candidate may carry, in hours.
 *
 * Its family's own floor, unless the candidate says a calendar band cut it
 * short. Four families read their timing from a band the season closes, and at
 * the end of one of those bands the floor and the band disagree; the band wins,
 * and `MIN_BAND_CLAMPED_WINDOW_HOURS` is what the floor becomes when it does.
 * That is the whole of the waiver: the ceiling below still applies, and so does
 * the check that the window has any time in it at all.
 */
function windowFloorFor(candidate: TaskCandidate): number {
  return candidate.window_clamped_to_band === true
    ? MIN_BAND_CLAMPED_WINDOW_HOURS
    : WINDOW_BOUNDS_BY_FAMILY[candidate.family].minHours;
}

/** Window sanity: a length its family permits, and a start before its end. */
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

/**
 * The confidence gate, which is what gives plan section 7.6 its teeth.
 *
 * A candidate whose justification cites a crop field the record marks `low` is
 * rejected outright. Silence is safe and invention is not, so an incomplete
 * record ships without generating anything from the incomplete part.
 *
 * The judgement itself is `silencingField` in `confidence.ts` rather than a walk
 * written here, because onboarding has to make the same one before it offers a
 * crop. A second copy of it is how the shortlist came to offer crops this gate
 * would then refuse to build a single job from.
 */
function rejectForConfidence(candidate: TaskCandidate, crop: CropRecord): string | null {
  const silenced = silencingField(crop, candidate.justification.crop_fields);
  if (silenced === null) return null;
  return `crop field ${crop.slug}.${silenced} is marked low confidence, so no task may be built from it`;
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
 * A one-time job the gardener has already done is never offered again.
 *
 * The other half of duplicate suppression below, and the opposite question:
 * that one asks whether the job is already on the list, and this asks whether it
 * is already off it. Between them a job of a `once_per_planting` family is asked
 * for once, stands until its window closes, and comes back only while nobody has
 * said it happened.
 *
 * It runs before the volume cap on purpose. A candidate refused here has been
 * settled rather than withheld, so it must not spend a place in the gardener's
 * week on the way past.
 *
 * @param context - The assembled context, for the plantings in this space.
 * @param candidate - The candidate being judged.
 * @returns The reason to refuse it, or null.
 */
function rejectForSettled(context: GenerationContext, candidate: TaskCandidate): string | null {
  const planting = context.space.plantings.find((row) => row.id === candidate.planting_id);
  if (planting === undefined) return null;
  if (!oneTimeJobIsDone(planting, candidate.family)) return null;
  return `the gardener has already done the ${candidate.family} job for this planting, and it only happens once`;
}

/**
 * Duplicate suppression: one open task per job per overlapping window.
 *
 * **Whether two cards are one job is `isTheSameJob` and is asked nowhere else.**
 * It was spelled out here as a template comparison beside a subject key until 30
 * August 2026, which is the same rule written twice: the weather supersession
 * pairs a stale card with its replacement through that call, and a card refused
 * here by one spelling while the supersession retired it by the other is exactly
 * the disagreement `subject.ts` warns about at the top of the file.
 *
 * **The work group and not the template**, which is what moving onto that one
 * call bought. A template moves under one piece of work as the day changes
 * around it: an acquisition takes `acquire.seed.sowing_open` the morning its
 * sowing arrives, an outdoor watering flips to `keep_it_even` the day the plant
 * reaches a stage its record names a consistency fault at, a hardening-off run
 * walks four templates over a fortnight and *is it finished* takes the combined
 * body once its second trigger fires. Comparing templates let a flip inside an
 * open window raise a second card for work the gardener was already holding. The
 * group and not the family, because `acquire.seed` and `acquire.growing_medium`
 * share the family for one planting on one day and genuinely are two different
 * jobs; `WorkGroup` in the catalogue is where that boundary is stated.
 *
 * The subject and not the planting, because a job is not always about one plant.
 * `jobSubjectKey` reads `JOB_SUBJECT_BY_FAMILY` and answers the plant for every
 * family but five: the crop in the container for the heat interrupt and the
 * three waterings, and the container alone for the frost interrupt. One sheet of
 * shade cloth is one job however many sowings of that crop are standing under
 * it, and the plant the card happens to name can change as one batch finishes
 * and the next comes up. Keying on the plant let that change raise a second card
 * for cover that was already up.
 *
 * The frost key is coarser still, because a sheet of fleece does not ask what is
 * under it and the card states no figure read off a crop. The plant it names is
 * the least frost-tolerant one in the container that needs covering, which can
 * change from night to night as stages move, so keying on the plant would have
 * raised a second card for a bed already under one sheet.
 *
 * A frost card whose night is already behind the garden is not counted here at
 * all, which is `frostNightHasGone` and is the first of two carve-outs this
 * check makes, both of them for that one family. A frost window ends at the UTC
 * end of the frosty day while the morning pass runs at five where the garden
 * is, so from UTC+5 east the spent card still overlaps the fresh one and refused
 * it: a garden that had a frost on Tuesday was told nothing about Thursday's.
 * The overlap between the two is that bookkeeping rather than two warnings about
 * one night, and the card is left in `openTasks` rather than removed from it so
 * `maxOpenPerSpace` still counts what the gardener is really holding.
 *
 * A frost card about a later night than the candidate is the second, which is
 * `frostNightIsAfter`. One frost card now spans every night of a warning, so an
 * open card for Friday overlaps a fresh candidate for tonight and refused it,
 * and a card the gardener has already answered is not retired by
 * `supersededWeatherTasks` either, so nothing else got past it: the day carried no
 * warning at all about a frost that night. A nearer frost is new information
 * rather than a repeat, and the same reasoning about `openTasks` applies. It
 * reads two calendar dates and it is one-directional; `frostNightIsAfter` holds
 * both halves of why.
 *
 * A card whose own day this pass has no answer about is the third, which is
 * `speaksForTheCandidatesDay`, and it is the only one of the three that is not
 * about frost. Such a card is kept rather than retired, which is the rule
 * `answered-day.ts` states; keeping it puts it in the open set this check reads,
 * and because a weather window closes on the event rather than on a fixed run of
 * days it then overlapped and refused the candidate about a quite different day.
 * The gardener held a warning about the night nobody answered for and was told
 * nothing about the night that was forecast to freeze. Two cards about two
 * different days is what the invariant permits, because what it forbids is two
 * cards about one day, so neither is merged into the other and neither is
 * preferred. It is asked of every weather family rather than of frost, because
 * `heat.protect` has the identical shape.
 *
 * The three watering families joined them on 21 August 2026, and this check is
 * what settles the morning. A watering card states a depth over a container, so
 * two sowings of radish in one raised bed both due on one morning are one act
 * and the engine raised a card for each: identical in headline and body, on
 * three mornings of a thirty-minute season and seven of an hour-plus one. The
 * second is refused here rather than never generated, because the depth is read
 * off the speaker's own stage and there is no group-level figure to build; what
 * the group decides is whether the bed is already wet, and `daysSinceWatering`
 * in the generator is that half.
 */
function rejectForDuplicate(
  context: GenerationContext,
  candidate: TaskCandidate,
  accepted: readonly TaskCandidate[],
): string | null {
  const openMatch = openCardsThisWouldRepeat(context, candidate).find((task) =>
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

/** Whether two windows share any time at all, which is what makes a repeat a repeat. */
function windowsOverlap(
  open: { readonly window_start: Date; readonly window_end: Date },
  candidate: TaskCandidate,
): boolean {
  return (
    candidate.window_start.getTime() < open.window_end.getTime() &&
    open.window_start.getTime() < candidate.window_end.getTime()
  );
}

/**
 * The open cards this candidate is about the same job and window as.
 *
 * One pairing read from two ends, which is the whole reason it is a function.
 * `rejectForDuplicate` wants the cards that may refuse the candidate, and
 * `correctsACardThePassCannotJudge` wants the ones whose own day this pass has
 * no answer about. Asked twice with two spellings of the pairing, the cap could
 * withhold a candidate the duplicate rule had just decided was a correction
 * rather than a repeat, which is the disagreement `subject.ts` warns about at
 * the top of the file.
 *
 * `frostNightHasGone` is inside it, because a spent card pairs with nothing: its
 * night is behind the garden, it was never superseded by anything, and a
 * successor of it was never exempt. `frostNightIsAfter` is deliberately outside,
 * because that one is a statement about which of two live cards may refuse the
 * other rather than about whether they pair at all.
 *
 * @param context - The assembled context, for the space, the day and the open set.
 * @param candidate - The candidate being judged.
 * @returns The open cards that pair with it over an overlapping window.
 */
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

/**
 * The open cards this candidate is a repeat of, before the silence carve-out.
 *
 * The pairing with the one carve-out that is about refusal rather than about
 * pairing: a card about a later night does not refuse a candidate about a nearer
 * one, because a nearer frost is new information rather than a repeat.
 *
 * @param context - The assembled context, for the space, the day and the open set.
 * @param candidate - The candidate being judged.
 * @returns The open cards that may refuse it as a repeat.
 */
function openCardsThisWouldRepeat(
  context: GenerationContext,
  candidate: TaskCandidate,
): readonly Task[] {
  return openCardsThisPairsWith(context, candidate).filter(
    (task) => !frostNightIsAfter(task, candidate),
  );
}

/**
 * Whether this candidate is the correction to a card the pass cannot judge.
 *
 * The other end of the carve-out `speaksForTheCandidatesDay` makes. A candidate
 * that pairs with an open card over an overlapping window is a repeat of it
 * unless that card's own day went unanswered; where it did, the candidate is the
 * warning about the day this pass really does have an answer about, standing
 * beside a card about a day it has none about.
 *
 * **It reads the pairing rather than the repeat, and the difference is the
 * nearer night.** An open card about a later night than the candidate's is
 * dropped from the repeat list by `frostNightIsAfter`, which is right where the
 * question is whether that card may refuse this candidate. It is wrong here: a
 * card whose own day this pass has no answer about cannot be superseded on
 * either side of the candidate's night, so it never reaches `replacements`, and
 * the candidate is the correction whichever way round the two nights fall.
 * Reading the repeat list here withheld the nearer night's warning from a
 * gardener whose week was already spent, which is the one warning this product
 * breaks quiet hours for.
 *
 * @param context - The assembled context.
 * @param candidate - The candidate being judged.
 * @returns True where a card it pairs with has a day this pass cannot judge.
 */
function correctsACardThePassCannotJudge(
  context: GenerationContext,
  candidate: TaskCandidate,
): boolean {
  return openCardsThisPairsWith(context, candidate).some(
    (task) => !speaksForTheCandidatesDay(task, candidate, context.forecast),
  );
}

/**
 * The gardener's own answer to "how much time do you have", as a number of
 * tasks, or null where nobody has been asked.
 *
 * The one gate here that is a person's stated choice rather than a designed
 * ceiling. Setting up's weekly question promises exactly this: "This sets how
 * many jobs I hand you in a week."
 *
 * It reads the figure the gardener's answer comes to rather than a band they
 * picked, because the answer is free: an amount, a unit and a period, which
 * `weeklyReleaseCap` reads off one curve. Each of the five bands still lands on
 * exactly the count it always did, because every anchor of that curve is one of
 * the retired table's own figures.
 */
function weeklyBudgetReason(
  context: GenerationContext,
  accepted: readonly TaskCandidate[],
): string | null {
  if (context.minutesAWeek === null) return null;
  const cap = weeklyReleaseCap(context.minutesAWeek);
  if (context.releasedThisWeek + accepted.length < cap) return null;
  return (
    `this gardener asked for ${String(cap)} jobs a week and has already had ` +
    `${String(context.releasedThisWeek)} in the last ${String(WEEKLY_RELEASE_WINDOW_DAYS)} days`
  );
}

/**
 * The candidates in this pass the volume cap may not withhold.
 *
 * Two readings and the second is the whole of the reason this is a set rather
 * than a predicate. The first is the family's own answer in
 * `WITHHOLDING_COST_BY_FAMILY`: a sowing and a hardening-off day each answer
 * `the_plant`, so neither may be dropped for volume. Nothing else here decides
 * which families those are, and the two weather interrupts are deliberately not
 * among them; that table says why.
 *
 * The second is funding. An acquisition costs a day of lead time on its own
 * account, so it answers `a_day`; but a sowing nobody has the seed for is a
 * sowing that cannot happen, and releasing the one without the other would hand
 * the gardener a job they have no way to do. So **a funder inherits what it pays
 * for**. That is the mechanism PR 210 already built for ordering, read once more
 * here rather than a second mechanism written beside it: `fundsJob` is the same
 * one spelling of which plants one acquisition speaks for, so the job that funds
 * a sowing and the job a gardener closes to settle it cannot come apart.
 *
 * Nothing funds an acquisition, which is what keeps this a line rather than a
 * knot: the second walk can only ever add acquisitions, and an acquisition it
 * adds can never make a third candidate exempt.
 *
 * The third reading is a correction rather than a job. A frost card the pass is
 * replacing has already been retired on the strength of this one going out, so
 * withholding it would leave the gardener holding nothing at all about a night
 * they were warned about a moment ago. It is not new work competing for their
 * week: it is the card they are already holding, with the night or the band put
 * right. Counting it once it is out is unchanged, because the gardener really
 * does have that job.
 *
 * The fourth reading is the same correction arriving the other way, which is
 * `correctsACardThePassCannotJudge`. A card whose own day this pass has no
 * answer about is kept rather than retired, so it never reaches `replacements`,
 * and the warning about the day that really was forecast only got past the
 * duplicate rule because the silence carve-out waived it. That waiver is a
 * statement that the candidate is not a repeat of the card the gardener holds,
 * and withholding it for volume leaves them holding one card about a day nobody
 * answered for and nothing at all about the day that was. Whichever of the two
 * cards the retirement fell on, the correction is the same thing and is exempt
 * for the same reason, so it is read for every weather family rather than for
 * the one family the trace was found on.
 *
 * @param context - The same context the generator ran against.
 * @param candidates - Candidates in generation order.
 * @param replacements - Candidates standing in for a card already retired.
 * @returns The candidates the caps must let through.
 */
function unwithholdableIn(
  context: GenerationContext,
  candidates: readonly TaskCandidate[],
  replacements: ReadonlySet<TaskCandidate>,
): ReadonlySet<TaskCandidate> {
  const unwithholdable = new Set([
    ...candidates.filter((one) => WITHHOLDING_COST_BY_FAMILY[one.family] === 'the_plant'),
    ...candidates.filter((one) => correctsACardThePassCannotJudge(context, one)),
    ...replacements,
  ]);
  const funded = [...unwithholdable];
  for (const candidate of candidates) {
    if (unwithholdable.has(candidate)) continue;
    if (funded.some((job) => fundsJob(context.space, candidate, job))) {
      unwithholdable.add(candidate);
    }
  }
  return unwithholdable;
}

/**
 * The volume cap, which makes reasonable task volume a guarantee rather than a
 * judgement.
 *
 * All four gates, and the caller decides whether this candidate is subject to
 * them at all. They are one thing rather than four: each of them withholds a job
 * because of how many other jobs there are, and a plant lost to the weekly
 * budget is as lost as a plant lost to the per-day cap. Measured on the
 * nine-crop bed, the budget is the gate that binds: it refused four hundred and
 * eighty-one hardening-off days and the per-day cap refused none of them.
 */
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

/** Appends a candidate the first time it is reached, and never a second time. */
function emitInto(
  ordered: TaskCandidate[],
  emitted: Set<TaskCandidate>,
  candidate: TaskCandidate,
): void {
  if (emitted.has(candidate)) return;
  emitted.add(candidate);
  ordered.push(candidate);
}

/**
 * The candidates in the order the caps should spend on them.
 *
 * Highest urgency first, so the cap drops the least important candidate rather
 * than whichever rule happened to run last. Within that, **a job that pays for
 * another job is placed ahead of it**, however the two were generated.
 *
 * The second half is the whole of the fix of 20 August 2026. Both a sowing and
 * the trip to buy its seed sit at urgency 3, and the per-planting rules run
 * before the space rules, so a garden set up mid-season put three sowings in
 * front of the daily cap and every one of the three shopping trips behind it.
 * The gardener was told to plant things nobody had told them to buy, and
 * because an acquisition only speaks for a plant still waiting to go in, the
 * morning they acted on the sowing was the morning the seed job stopped
 * existing. Raising the cap would have bought a day and spent the promise the
 * cap is; this spends nothing, because the day holds the same number of jobs
 * and they are the ones that can actually be done.
 *
 * A funder takes the place of the earliest job it funds, which can lift it past
 * candidates more urgent than itself. That is deliberate: if the job matters
 * enough to be on the day, so does the thing without which it cannot happen.
 *
 * Being immediately ahead is what makes the promise hold rather than merely
 * making it likely. The caps cut this list at a prefix, so a funded job is
 * reached only once everything before it was reached, and its funder is one of
 * those. A funder refused for its own reasons - already open, silenced by a low
 * confidence field, marked as in hand - costs the job it funds nothing, because
 * a refusal takes no room.
 *
 * @param context - The same context the generator ran against.
 * @param candidates - Candidates in generation order.
 * @returns The same candidates, in the order they should be judged.
 */
function orderForRelease(
  context: GenerationContext,
  candidates: readonly TaskCandidate[],
): readonly TaskCandidate[] {
  const byUrgency = [...candidates].sort((left, right) => right.urgency - left.urgency);
  const ordered: TaskCandidate[] = [];
  const emitted = new Set<TaskCandidate>();
  for (const candidate of byUrgency) {
    const funders = byUrgency.filter((other) => fundsJob(context.space, other, candidate));
    for (const funder of funders) emitInto(ordered, emitted, funder);
    emitInto(ordered, emitted, candidate);
  }
  return ordered;
}

/** A pass that is retiring no card of the gardener's, which is nearly all of them. */
const REPLACING_NOTHING: readonly Task[] = [];

/**
 * Everything checkable, checked by code.
 *
 * Code is free, instant, reproducible and testable, and a model asked to check
 * whether a task references a plant that exists is a worse EXISTS query. When
 * the cap binds, candidates are dropped by ascending urgency and every drop is
 * recorded: silent truncation would read as "we covered everything" when it did
 * not.
 *
 * **What the cap may drop is a second question from what order it drops in**,
 * and `unwithholdableIn` is the answer to it. A job whose family says
 * withholding it costs the plant is judged on every other check here and then
 * released whatever the counts say. It is still counted once it is out, so it
 * spends the day's room on the jobs that come after it; the exemption is a
 * refusal to lose a plant, not a licence to ignore the promise.
 *
 * **A pass replacing a card the gardener already holds says so**, by naming the
 * tasks it is retiring. Those tasks are the caller's to take out of
 * `context.openTasks` before it gets here, and what they buy here is the other
 * half of the same invariant: the gardener must never hold two cards about one
 * night, and never fewer than one. A caller that names none is a caller that is
 * replacing nothing.
 *
 * @param context - The same context the generator ran against.
 * @param candidates - Candidates in generation order.
 * @param superseded - The open tasks this pass is replacing, if any.
 * @returns The candidates that survived, and a judgement for every one.
 */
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
