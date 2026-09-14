import {
  MEASUREMENT_PROSE_PATTERN_SOURCE,
  formatMeasurement,
  isFreezing,
  isTemperatureUnit,
  type SlotValue,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';
import { TEMPLATES_BY_ID, type MeasurementSlot } from '@trellis/task-engine';

export interface Run {
  readonly text: string;
  readonly freezing: boolean;
}

const PART_OF_A_LONGER_NUMBER = /[0-9.\-°]/;

/** A global regular expression carries its own `lastIndex` between calls. */
function proseMatcher(): RegExp {
  return new RegExp(MEASUREMENT_PROSE_PATTERN_SOURCE, 'g');
}

function freezingFigure(value: number, unit: string, units: UnitPreferences): string | null {
  if (!isTemperatureUnit(unit)) return null;
  const measurement = { value, unit };
  return isFreezing(measurement) ? formatMeasurement(measurement, units) : null;
}

function slotFigure(
  slot: MeasurementSlot,
  value: SlotValue,
  units: UnitPreferences,
): string | null {
  if (typeof value !== 'number') return null;
  return freezingFigure(value, slot.unit, units);
}

function proseFigures(text: string, units: UnitPreferences): readonly string[] {
  const found: string[] = [];
  for (const match of text.matchAll(proseMatcher())) {
    const figure = freezingFigure(Number(match[1]), match[2] ?? '', units);
    if (figure !== null) found.push(figure);
  }
  return found;
}

export function freezingFigures(task: Task, units: UnitPreferences): readonly string[] {
  const template = TEMPLATES_BY_ID.get(task.template_id);
  if (template === undefined) {
    throw new Error(`Template ${task.template_id} is not in the catalogue.`);
  }
  const figures = new Set<string>();
  for (const [name, value] of Object.entries(task.slot_values)) {
    const slot = template.measurement_slots[name];
    if (slot !== undefined) {
      const figure = slotFigure(slot, value, units);
      if (figure !== null) figures.add(figure);
    } else if (typeof value === 'string') {
      for (const figure of proseFigures(value, units)) figures.add(figure);
    }
  }
  return [...figures];
}

function figureStartsAt(text: string, index: number, figure: string): boolean {
  if (!text.startsWith(figure, index)) return false;
  return index === 0 || !PART_OF_A_LONGER_NUMBER.test(text.charAt(index - 1));
}

export function markFreezing(text: string, figures: readonly string[]): readonly Run[] {
  const longestFirst = [...figures].sort((left, right) => right.length - left.length);
  const runs: Run[] = [];
  let plain = '';
  let index = 0;
  while (index < text.length) {
    const figure = longestFirst.find((each) => figureStartsAt(text, index, each));
    if (figure === undefined) {
      plain += text.charAt(index);
      index += 1;
      continue;
    }
    if (plain !== '') runs.push({ text: plain, freezing: false });
    plain = '';
    runs.push({ text: figure, freezing: true });
    index += figure.length;
  }
  if (plain !== '') runs.push({ text: plain, freezing: false });
  return runs;
}
