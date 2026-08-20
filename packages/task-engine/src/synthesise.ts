import {
  formatMeasurement,
  formatWaterPerArea,
  renderMeasurementProse,
  type SlotValue,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';

import {
  TEMPLATES_BY_ID,
  diaryPairOf,
  type MeasurementSlot,
  type TaskTemplate,
} from './templates.js';

/**
 * The pattern a template slot is written with, in its two shapes.
 *
 * `{plant_count}` writes the value itself. `{plant_count:plant|plants}` writes a
 * word that agrees with it, and never the value, so a sentence that counts
 * something states the slot once for the figure and once for the word after it:
 * `Enough for {plant_count} {plant_count:plant|plants}`.
 *
 * Two shapes rather than one token carrying both, because the same count is
 * followed by a different word in different sentences of the same template:
 * `acquire.plant` writes "plants" on its card and "plant" bare in its headline,
 * where no figure is stated at all. A map declared beside the text, as
 * `measurement_slots` is, could hold one word per slot and not one per sentence.
 */
const SLOT_PATTERN = /\{([a-z_]+)(?::([^{}|]*)\|([^{}|]*))?\}/g;

/**
 * The written figure that takes a singular word after it, which is one and
 * nothing else.
 *
 * Read off the figure the gardener will see rather than off the number behind
 * it, because agreement is a property of the sentence: nought plants, one plant,
 * one and a half plants. A slot rendered through the conversion layer never
 * matches, which is right, because a unit carries its own agreement and no
 * template puts a counted noun after one.
 */
const SINGULAR_FIGURE = '1';

/**
 * Fills a template's slots from validated values.
 *
 * Every value is a number or a string that a crop record or a forecast supplied
 * and that the validator already checked. A slot with no value is an error and
 * never an empty string, because a sentence with a hole in it is worse than no
 * sentence.
 *
 * @param text - The template text.
 * @param slots - The values to substitute, already written out.
 * @returns The filled text.
 * @throws {Error} When a slot in the text has no value.
 */
export function fill(text: string, slots: Readonly<Record<string, string>>): string {
  return text.replace(SLOT_PATTERN, (_match, name: string, one?: string, many?: string) => {
    const value = slots[name];
    if (value === undefined) {
      throw new Error(
        `Template slot "${name}" has no value. The validator should have caught this.`,
      );
    }
    if (one === undefined || many === undefined) return value;
    return value === SINGULAR_FIGURE ? one : many;
  });
}

/**
 * Every slot name a piece of template text writes, in the order it writes them.
 *
 * Exported so that nothing else has to restate the pattern above. A slot named
 * twice, once for its figure and once for the word that agrees with it, is named
 * twice here too, because a caller asking what a sentence writes is asking about
 * the sentence rather than about the set.
 *
 * @param text - Any template text.
 * @returns The slot names it writes.
 */
export function slotNamesIn(text: string): readonly string[] {
  return [...text.matchAll(SLOT_PATTERN)].map((match) => match[1] ?? '');
}

/**
 * The deterministic synthesis path.
 *
 * No model runs here. The connective weather clause comes from the template's
 * own fallback, which exists so that a model failure produces flatter copy
 * rather than no task. In this slice the fallback is the only path, which is
 * deliberate: the pipeline has to work end to end deterministically before an
 * external dependency with latency, cost and failure modes joins it.
 *
 * Two inputs are injected rather than read, for the same reason. The clock,
 * because a season that reads its own clock is not replayable. And the gardener's
 * unit settings, because this is the one step that turns a number into a
 * sentence, so it is the only step that needs to know how they read one. The
 * task's `slot_values` keep the source-native numbers, so changing a setting
 * re-runs this function over the stored candidate rather than losing the figures.
 *
 * @param candidate - A validated candidate.
 * @param createdAt - The instant the task is created, injected rather than read.
 * @param units - The gardener's two unit settings.
 * @returns The task, with its language filled in.
 */
export function synthesise(
  candidate: TaskCandidate,
  createdAt: Date,
  units: UnitPreferences,
): Task {
  const template = TEMPLATES_BY_ID.get(candidate.template_id);
  if (template === undefined) {
    throw new Error(`Template ${candidate.template_id} is not in the catalogue.`);
  }
  const written = writtenSlots(template, candidate.slot_values, units);
  const clauses = clauseSlots(template, candidate.slot_values, written);
  const forFilling = { ...written, ...clauses };
  const diary = diaryPairOf(template);
  return {
    id: candidate.id,
    garden_space_id: candidate.garden_space_id,
    planting_id: candidate.planting_id,
    subject_task_id: candidate.subject_task_id,
    candidate_id: candidate.id,
    template_id: candidate.template_id,
    slot_values: { ...candidate.slot_values, ...clauses },
    crop_version: candidate.justification.crop_version,
    headline: fill(template.headline, forFilling),
    card_body: fill(template.card_body, forFilling),
    instructions: fill(template.instructions, forFilling),
    diary_headline: diary === null ? null : fill(diary.headline, forFilling),
    diary_note: diary === null ? null : fill(diary.note, forFilling),
    success_criterion: fill(template.success_criterion, forFilling),
    urgency: candidate.urgency,
    weather_dependent: candidate.weather_dependent,
    window_start: candidate.window_start,
    window_end: candidate.window_end,
    status: 'released',
    created_at: createdAt,
  };
}

/**
 * A candidate's slot values, each written the way a sentence would state it.
 *
 * The same rendering `synthesise` does, exposed because one caller needs the
 * written values without the finished task: the model that writes a template's
 * one connective clause is offered the slots it may name, and it has to be shown
 * what each one reads as. Re-deriving that at the call site would be a second
 * copy of the conversion rules, which is the one thing amendment A6 cannot
 * survive.
 *
 * @param templateId - The template whose measurement declarations govern.
 * @param values - The candidate's validated slot values.
 * @param units - The gardener's two unit settings.
 * @returns Each slot against the text it will read as.
 * @throws {Error} When the template is not in the catalogue.
 */
export function renderedSlots(
  templateId: string,
  values: Readonly<Record<string, SlotValue>>,
  units: UnitPreferences,
): Readonly<Record<string, string>> {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return writtenSlots(template, values, units);
}

/**
 * Every slot value as it is written into a sentence.
 *
 * A slot the template declares as a measurement goes through the conversion
 * layer, which is the only place a number and a unit are joined.
 *
 * Everything else is prose, and prose carried in a slot came out of a crop
 * record: a ripeness cue, a fault name. Curated prose states a measurement as
 * `{{2.5 cm}}`, because a YAML field cannot carry a template slot, so it goes
 * through the same conversion layer by the other door. A value with no
 * placeholder in it comes back unchanged, which is every plant name, date and
 * count of days.
 */
function writtenSlots(
  template: TaskTemplate,
  values: Readonly<Record<string, SlotValue>>,
  units: UnitPreferences,
): Record<string, string> {
  const written: Record<string, string> = {};
  for (const [name, value] of Object.entries(values)) {
    const measurement = template.measurement_slots[name];
    written[name] =
      measurement === undefined
        ? renderMeasurementProse(String(value), units)
        : writeMeasurement(measurement, value, units);
  }
  return written;
}

/** One measurement slot, written in the gardener's own units. */
function writeMeasurement(slot: MeasurementSlot, value: SlotValue, units: UnitPreferences): string {
  if (typeof value !== 'number') {
    throw new Error(`A measurement slot carried "${String(value)}", which is not a number.`);
  }
  const measurement = { value, unit: slot.unit };
  return slot.rendering === 'water_over_area'
    ? formatWaterPerArea(measurement, units)
    : formatMeasurement(measurement, units);
}

/**
 * The clause for every model-writable slot the template declares.
 *
 * A clause is a line of the template catalogue written for one task rather than
 * for every task, so it is a sentence with slots in it and not a finished
 * sentence. That is what keeps amendment A6 true of it: the figures inside it
 * are the candidate's own numbers, filled here in the gardener's units, so
 * changing a unit setting re-renders the clause along with everything else. A
 * clause stored as finished text would be the one sentence on the card that
 * still read in millimetres after the gardener asked for inches.
 *
 * The candidate's own value wins where there is one, which is where a
 * model-written clause arrives; the template's deterministic fallback is used
 * otherwise, so a model failure produces flatter copy rather than no task.
 *
 * @throws {Error} When a model-writable slot has neither a supplied clause nor a fallback.
 */
function clauseSlots(
  template: TaskTemplate,
  values: Readonly<Record<string, SlotValue>>,
  written: Readonly<Record<string, string>>,
): Record<string, string> {
  const clauses: Record<string, string> = {};
  for (const slot of template.model_writable_slots) {
    const supplied = values[slot];
    const source = typeof supplied === 'string' ? supplied : template.fallback_clauses[slot];
    if (source === undefined) {
      throw new Error(
        `Template ${template.id} declares a model-writable slot "${slot}" with no fallback clause.`,
      );
    }
    clauses[slot] = fill(source, written);
  }
  return clauses;
}
