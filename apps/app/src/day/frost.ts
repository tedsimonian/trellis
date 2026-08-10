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

/**
 * Which figures on a task are below freezing, and where they sit in its prose.
 *
 * The problem this module exists for is that the number cannot carry the
 * warning, because the number changes. A night at minus two reads `-2°C` to one
 * gardener and `28°F` to another, and 28 carries none of the alarm minus does.
 * So the freezing test is made against the stored value, in the unit the source
 * stored it in, and the rendered string is used only to find the figure again
 * inside a sentence that has already been written.
 *
 * That ordering is the whole design. A module that read the sentence and parsed
 * a number out of it would stop marking anything the moment a unit setting
 * changed, which is the exact failure the design system's amendment A6 exists to
 * prevent.
 *
 * Decisions only. `ui/frost.tsx` draws what this decides, in the frost colour
 * and beside the frost glyph, and holds no rule of its own.
 */

/**
 * A run of a sentence, and whether it is a figure at or below freezing.
 *
 * A sentence is drawn as a list of these rather than as one string, because the
 * figure inside it takes the frost colour and the words around it do not.
 */
export interface Run {
  readonly text: string;
  readonly freezing: boolean;
}

/**
 * What sitting immediately before a match means the match is inside a longer
 * figure rather than being one.
 *
 * `0°C` is a substring of `30°C`, so a bare search would mark a warm day as a
 * freezing one. A figure always ends in its own unit, so only the character in
 * front of it can turn one number into another and only this class has to be
 * ruled out.
 */
const PART_OF_A_LONGER_NUMBER = /[0-9.\-°]/;

/** A fresh matcher, because a global regular expression carries its own state. */
function proseMatcher(): RegExp {
  return new RegExp(MEASUREMENT_PROSE_PATTERN_SOURCE, 'g');
}

/** The figure a freezing measurement is written as, or null when it is not freezing. */
function freezingFigure(value: number, unit: string, units: UnitPreferences): string | null {
  if (!isTemperatureUnit(unit)) return null;
  const measurement = { value, unit };
  return isFreezing(measurement) ? formatMeasurement(measurement, units) : null;
}

/** The figure a template's own measurement slot is written as, when it is freezing. */
function slotFigure(
  slot: MeasurementSlot,
  value: SlotValue,
  units: UnitPreferences,
): string | null {
  if (typeof value !== 'number') return null;
  return freezingFigure(value, slot.unit, units);
}

/**
 * Every freezing figure inside a piece of curated prose.
 *
 * Prose in a crop record cannot carry a template slot, so a measurement in it is
 * written `{{-5 C}}` and rendered on the way out. Those go through the same test
 * as a slot does, so a curated cold-hardiness figure is marked exactly like a
 * forecast one.
 */
function proseFigures(text: string, units: UnitPreferences): readonly string[] {
  const found: string[] = [];
  for (const match of text.matchAll(proseMatcher())) {
    const figure = freezingFigure(Number(match[1]), match[2] ?? '', units);
    if (figure !== null) found.push(figure);
  }
  return found;
}

/**
 * Every figure a task states that is at or below freezing, as the gardener reads it.
 *
 * The task keeps its source-native numbers in `slot_values`, so this reads the
 * stored figure and renders it again rather than reaching into the sentence the
 * engine already wrote. Both doors into the conversion layer are covered: a
 * template's own measurement slot, and a measurement placeholder inside curated
 * prose carried in a slot.
 *
 * @param task - The released task, already written in the gardener's units.
 * @param units - The gardener's two unit settings, which decide how it reads.
 * @returns Each distinct freezing figure, exactly as it appears in the copy.
 * @throws {Error} When the identifier names no template, which `synthesise`
 *   already refuses, so no released task can reach this. It refuses rather than
 *   returning nothing, for the reason `familyOf` in the engine does: a template
 *   this cannot find would leave a figure below freezing silently unmarked,
 *   which is the failure this module exists to prevent.
 */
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

/** True when a figure starts at this position and is not part of a longer number. */
function figureStartsAt(text: string, index: number, figure: string): boolean {
  if (!text.startsWith(figure, index)) return false;
  return index === 0 || !PART_OF_A_LONGER_NUMBER.test(text.charAt(index - 1));
}

/**
 * A sentence split so its freezing figures can be drawn apart from it.
 *
 * The longest figure is tried first, so a catalogue holding both `-2°C` and a
 * longer figure that starts the same way can never mark half of one.
 *
 * @param text - The sentence, as the engine wrote it.
 * @param figures - The freezing figures in it, from `freezingFigures`.
 * @returns The sentence in order, as runs that are either marked or not.
 */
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
