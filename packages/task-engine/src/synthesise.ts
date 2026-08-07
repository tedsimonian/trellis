import type { SlotValue, Task, TaskCandidate } from '@trellis/domain';

import { TEMPLATES_BY_ID, type TaskTemplate } from './templates.js';

/** The pattern a template slot is written with. */
const SLOT_PATTERN = /\{([a-z_]+)\}/g;

/**
 * Fills a template's slots from validated values.
 *
 * Every value is a number or a string that a crop record or a forecast supplied
 * and that the validator already checked. A slot with no value is an error and
 * never an empty string, because a sentence with a hole in it is worse than no
 * sentence.
 *
 * @param text - The template text.
 * @param slots - The validated slot values.
 * @returns The filled text.
 * @throws {Error} When a slot in the text has no value.
 */
export function fill(text: string, slots: Readonly<Record<string, SlotValue>>): string {
  return text.replace(SLOT_PATTERN, (_match, name: string) => {
    const value = slots[name];
    if (value === undefined) {
      throw new Error(
        `Template slot "${name}" has no value. The validator should have caught this.`,
      );
    }
    return String(value);
  });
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
 * @param candidate - A validated candidate.
 * @param createdAt - The instant the task is created, injected rather than read.
 * @returns The task, with its language filled in.
 */
export function synthesise(candidate: TaskCandidate, createdAt: Date): Task {
  const template = TEMPLATES_BY_ID.get(candidate.template_id);
  if (template === undefined) {
    throw new Error(`Template ${candidate.template_id} is not in the catalogue.`);
  }
  const slots = withFallbackClauses(template, candidate.slot_values);
  return {
    id: candidate.id,
    garden_space_id: candidate.garden_space_id,
    planting_id: candidate.planting_id,
    candidate_id: candidate.id,
    template_id: candidate.template_id,
    slot_values: slots,
    crop_version: candidate.justification.crop_version,
    headline: fill(template.headline, slots),
    instructions: fill(template.body, slots),
    urgency: candidate.urgency,
    weather_dependent: candidate.weather_dependent,
    window_start: candidate.window_start,
    window_end: candidate.window_end,
    status: 'released',
    created_at: createdAt,
  };
}

/** Adds the deterministic clause for every model-writable slot the template declares. */
function withFallbackClauses(
  template: TaskTemplate,
  slots: Readonly<Record<string, SlotValue>>,
): Readonly<Record<string, SlotValue>> {
  const filled: Record<string, SlotValue> = { ...slots };
  for (const slot of template.model_writable_slots) {
    if (slot in filled) continue;
    const clause = template.fallback_clauses[slot];
    if (clause === undefined) {
      throw new Error(
        `Template ${template.id} declares a model-writable slot "${slot}" with no fallback clause.`,
      );
    }
    filled[slot] = fill(clause, slots);
  }
  return filled;
}
