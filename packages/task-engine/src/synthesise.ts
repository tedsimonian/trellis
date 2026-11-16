import {
  dayAndShortMonth,
  diaryLines,
  formatAmountToBuy,
  formatMeasurement,
  formatWaterPerArea,
  renderMeasurementProse,
  type SlotValue,
  type Task,
  type TaskCandidate,
  type TaskCopy,
  type DateOrder,
  type TaskFigures,
  type UnitPreferences,
} from '@trellis/domain';

import {
  TEMPLATES_BY_ID,
  diaryPairOf,
  type DiaryPair,
  type MeasurementSlot,
  type TaskTemplate,
} from './templates.js';
import { PUT_IN_WHEN_PLANTING } from './templates/acquire.js';

const SLOT_PATTERN = /\{([a-z_]+)(?::([^{}|]*)\|([^{}|]*))?\}/g;

const SINGULAR_FIGURE = '1';

const DATE_SLOTS: ReadonlySet<string> = new Set([
  'closed_on',
  'covered_on',
  'needed_by',
  'picking_ran_out_on',
  'planting_out_date',
]);

const WIDEST_CHARACTER = 'W';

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

export function slotNamesIn(text: string): readonly string[] {
  return [...text.matchAll(SLOT_PATTERN)].map((match) => match[1] ?? '');
}

export function widestFill(text: string, budgets: Readonly<Record<string, number>>): string {
  return text.replace(SLOT_PATTERN, (_match, name: string, one?: string, many?: string) =>
    one === undefined || many === undefined
      ? WIDEST_CHARACTER.repeat(budgets[name] ?? 0)
      : WIDEST_CHARACTER.repeat(Math.max(one.length, many.length)),
  );
}

export function synthesise(
  candidate: TaskCandidate,
  createdAt: Date,
  units: UnitPreferences,
  order: DateOrder,
): Task {
  const template = TEMPLATES_BY_ID.get(candidate.template_id);
  if (template === undefined) {
    throw new Error(`Template ${candidate.template_id} is not in the catalogue.`);
  }
  const written = writeCopy(template, candidate.slot_values, units, order);
  return {
    ...written.copy,
    id: candidate.id,
    garden_space_id: candidate.garden_space_id,
    planting_id: candidate.planting_id,
    subject_task_id: candidate.subject_task_id,
    candidate_id: candidate.id,
    template_id: candidate.template_id,
    slot_values: { ...candidate.slot_values, ...written.clauses },
    crop_version: candidate.justification.crop_version,
    urgency: candidate.urgency,
    weather_dependent: candidate.weather_dependent,
    window_start: candidate.window_start,
    window_end: candidate.window_end,
    status: 'released',
    created_at: createdAt,
  };
}

export function retell(
  task: TaskFigures & TaskCopy,
  units: UnitPreferences,
  order: DateOrder,
): TaskCopy {
  const template = TEMPLATES_BY_ID.get(task.template_id);
  if (template === undefined) return frozenCopy(task);
  try {
    return writeCopy(template, task.slot_values, units, order).copy;
  } catch {
    return frozenCopy(task);
  }
}

function frozenCopy(task: TaskCopy): TaskCopy {
  return {
    headline: task.headline,
    card_body: task.card_body,
    instructions: task.instructions,
    success_criterion: task.success_criterion,
    ...diaryLines(task.diary_headline, task.diary_note),
  };
}

interface Written {
  readonly copy: TaskCopy;
  readonly clauses: Readonly<Record<string, string>>;
}

function writeCopy(
  template: TaskTemplate,
  values: Readonly<Record<string, SlotValue>>,
  units: UnitPreferences,
  order: DateOrder,
): Written {
  const written = writtenSlots(template, withSlotsAddedSinceStored(values), units, order);
  const clauses = clauseSlots(template, values, written);
  const forFilling = { ...written, ...clauses };
  const diary = diaryPairOf(template);
  return {
    copy: {
      headline: fill(template.headline, forFilling),
      card_body: fill(template.card_body, forFilling),
      instructions: fill(template.instructions, forFilling),
      success_criterion: fill(template.success_criterion, forFilling),
      ...(diary === null
        ? diaryLines(null, null)
        : diaryLines(fill(diary.headline, forFilling), fill(diary.note, forFilling))),
    },
    clauses,
  };
}

function withSlotsAddedSinceStored(
  values: Readonly<Record<string, SlotValue>>,
): Readonly<Record<string, SlotValue>> {
  const plantNames = values['plant_names'];
  const hardeningNames = values['hardening_names'];
  return {
    put_in_when: PUT_IN_WHEN_PLANTING,
    ...(plantNames === undefined ? {} : { plant_names_body: plantNames }),
    ...(hardeningNames === undefined ? {} : { hardening_names_body: hardeningNames }),
    ...values,
  };
}

export function coveredDiary(
  templateId: string,
  values: Readonly<Record<string, SlotValue>>,
  units: UnitPreferences,
  order: DateOrder,
): DiaryPair | null {
  const template = TEMPLATES_BY_ID.get(templateId);
  const pair = template?.diary_when_covered;
  if (template === undefined || pair === undefined) return null;
  const written = writtenSlots(template, values, units, order);
  return { headline: fill(pair.headline, written), note: fill(pair.note, written) };
}

export function renderedSlots(
  templateId: string,
  values: Readonly<Record<string, SlotValue>>,
  units: UnitPreferences,
  order: DateOrder,
): Readonly<Record<string, string>> {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return writtenSlots(template, values, units, order);
}

function writtenSlots(
  template: TaskTemplate,
  values: Readonly<Record<string, SlotValue>>,
  units: UnitPreferences,
  order: DateOrder,
): Record<string, string> {
  const written: Record<string, string> = {};
  for (const [name, value] of Object.entries(values)) {
    const measurement = template.measurement_slots[name];
    if (measurement !== undefined) {
      written[name] = writeMeasurement(measurement, value, units);
    } else if (DATE_SLOTS.has(name)) {
      written[name] = dayAndShortMonth(String(value), order);
    } else {
      written[name] = renderMeasurementProse(String(value), units);
    }
  }
  return written;
}

function writeMeasurement(slot: MeasurementSlot, value: SlotValue, units: UnitPreferences): string {
  if (typeof value !== 'number') {
    throw new Error(`A measurement slot carried "${String(value)}", which is not a number.`);
  }
  switch (slot.rendering) {
    case 'water_over_area':
      return formatWaterPerArea({ value, unit: slot.unit }, units);
    case 'amount_to_buy':
      return formatAmountToBuy({ value, unit: slot.unit }, units);
    case 'figure':
      return formatMeasurement({ value, unit: slot.unit }, units);
  }
}

function clauseSlots(
  template: TaskTemplate,
  values: Readonly<Record<string, SlotValue>>,
  written: Readonly<Record<string, string>>,
): Record<string, string> {
  const clauses: Record<string, string> = {};
  const slots = new Set([
    ...template.model_writable_slots,
    ...Object.keys(template.fallback_clauses),
  ]);
  for (const slot of slots) {
    const supplied = template.model_writable_slots.includes(slot) ? values[slot] : undefined;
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
