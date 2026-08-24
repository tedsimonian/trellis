import { parseIsoDate, type SlotValue } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { candidateForTemplate, METRIC_UNITS, taskProse } from './fixtures.test-helper.js';
import { synthesise } from './synthesise.js';
import { TEMPLATES, type TaskTemplate } from './templates.js';

/**
 * A counted noun agrees with the figure in front of it, in every template.
 *
 * Walkthrough 5's finding 7: every acquisition card a new gardener read said
 * "1 plants". Every planting created was one plant then, so that was not an edge
 * case; it was the first thing anybody who finished onboarding read on every
 * seed, plant and stake card. The count is derived from the bed and the crop's
 * own spacing since 24 August 2026, so one is now the small end of a real range
 * rather than the only figure a card ever states; the agreement gate is what
 * makes both ends of it read correctly.
 *
 * The cure is machinery rather than eleven hand-written plurals, because a
 * hand-written plural is a decision each new sentence has to make again and the
 * twelfth one would get it wrong. `{plant_count:plant|plants}` in
 * `synthesise.ts` writes the word that agrees with the figure, and this gate
 * renders the whole catalogue at one and at three to prove that nothing states a
 * count with a word that disagrees with it.
 *
 * `container-plurality.test.ts` beside this one is the same shape for a
 * different half of the same problem: there the number comes from what the
 * gardener typed and the cure is phrasing, here it comes from a slot and the
 * cure is agreement. Neither gate reads the other's sentences.
 *
 * What this does not check is pronoun reference, for the reason its sibling
 * gives: "they" against one plant is as wrong as "plants", and no word list can
 * tell a pronoun's referent apart. That stays a reading job.
 */

/** The two counts the catalogue is rendered at, which is one and not-one. */
const SINGULAR = 1;
const PLURAL = 3;

/**
 * The nouns this catalogue counts, and the obvious next ones a writer reaches
 * for.
 *
 * A closed list rather than a pattern, for the reason `NUMBER_INFLECTED_VERBS`
 * beside it is a closed list: English marks a plural noun with the same trailing
 * `s` that marks a third person singular verb, so nothing can tell "days" from
 * "needs" without already knowing which one it is looking at. Add to it when a
 * template counts something it does not hold.
 */
const COUNTED_NOUNS: readonly { readonly one: string; readonly many: string }[] = [
  { one: 'plant', many: 'plants' },
  { one: 'seed', many: 'seeds' },
  { one: 'day', many: 'days' },
  { one: 'week', many: 'weeks' },
  { one: 'month', many: 'months' },
  { one: 'hour', many: 'hours' },
  { one: 'night', many: 'nights' },
  { one: 'row', many: 'rows' },
  { one: 'batch', many: 'batches' },
  { one: 'container', many: 'containers' },
  { one: 'pot', many: 'pots' },
  { one: 'tray', many: 'trays' },
  { one: 'bed', many: 'beds' },
  { one: 'support', many: 'supports' },
  { one: 'flower', many: 'flowers' },
  { one: 'fruit', many: 'fruits' },
  { one: 'time', many: 'times' },
];

/** The instant every rendering is made at, so nothing here reads a clock. */
const AT = parseIsoDate('2027-04-15');

/**
 * Every template rendered with each of its counts set to the same figure.
 *
 * Every count at once rather than one at a time, so the assertion below can scan
 * the whole card: with every count reading three, a "3" followed by a singular
 * noun can only have come from a count, and with every count reading one the
 * same is true of a "1" followed by a plural one.
 *
 * A count is a number the template does not declare as a measurement. A slot the
 * fixtures give a string to is left alone, which is every name, date and piece of
 * curated prose, and so is every measurement, which is left at its own figure:
 * a temperature is not a count, and "{day_temp_max} by day" would otherwise read
 * as three days rather than as the figure it is.
 *
 * @param template - The template to render.
 * @param count - What every count in it is set to.
 * @returns The lines a gardener would read.
 */
function proseAt(template: TaskTemplate, count: number): readonly string[] {
  const overrides: Record<string, SlotValue> = {};
  for (const [slot, value] of Object.entries(candidateForTemplate(template).slot_values)) {
    const counts = typeof value === 'number' && template.measurement_slots[slot] === undefined;
    if (counts) overrides[slot] = count;
  }
  return taskProse(synthesise(candidateForTemplate(template, overrides), AT, METRIC_UNITS));
}

/**
 * How far past the figure the noun it counts may sit.
 *
 * Three words, because the words between them are the crop's own name and two of
 * the curated names are two words: "Get 1 sweet corn plants" is the same defect
 * as "Get 1 plants", and a detector that only read adjacency would not see
 * either of the two sentences the walkthrough quoted from this template.
 */
const WORDS_AFTER_THE_FIGURE = 3;

/** Every form of every noun this catalogue counts, for recognising one. */
const COUNTED_WORDS = new Set(COUNTED_NOUNS.flatMap((noun) => [noun.one, noun.many]));

/** The singular of each, which is the form that may only follow a one. */
const SINGULAR_WORDS = new Set(COUNTED_NOUNS.map((noun) => noun.one));

/**
 * A line as the words in it, with the punctuation between them dropped.
 *
 * @param line - One rendered line.
 * @returns Its words and figures, in order.
 */
function wordsOf(line: string): readonly string[] {
  return line.split(/[^A-Za-z0-9]+/).filter((word) => word !== '');
}

/**
 * The counted phrases in a line whose noun disagrees with the figure.
 *
 * The noun a figure governs is the first counted noun after it, which is why the
 * scan stops at one rather than reading every word in the window: "3 plants to
 * support" states three plants and not three supports, and a detector that kept
 * looking would report the verb.
 *
 * @param lines - The rendered lines.
 * @param count - The figure every count in them was rendered at.
 * @returns Each phrase that disagrees, ready to be named in a failure.
 */
function disagreements(lines: readonly string[], count: number): readonly string[] {
  const figure = String(count);
  const found: string[] = [];
  for (const line of lines) {
    const words = wordsOf(line);
    for (const [index, word] of words.entries()) {
      if (word !== figure) continue;
      const window = words.slice(index + 1, index + 1 + WORDS_AFTER_THE_FIGURE);
      const noun = window.find((entry) => COUNTED_WORDS.has(entry));
      if (noun === undefined) continue;
      if (SINGULAR_WORDS.has(noun) !== (count === SINGULAR)) found.push(`${figure} ${noun}`);
    }
  }
  return found;
}

describe('a figure and the noun after it', () => {
  it.each(TEMPLATES.map((template) => [template.id, template] as const))(
    '%s agrees at one',
    (_id, template) => {
      expect(disagreements(proseAt(template, SINGULAR), SINGULAR)).toEqual([]);
    },
  );

  it.each(TEMPLATES.map((template) => [template.id, template] as const))(
    '%s agrees above one',
    (_id, template) => {
      expect(disagreements(proseAt(template, PLURAL), PLURAL)).toEqual([]);
    },
  );

  it('is looking at the sentences that actually broke', () => {
    // The guard against a gate that passes because it matches nothing. All three
    // are the walkthrough's own quotations, and the detector has to see them
    // when they are put in front of it.
    expect(disagreements(['Enough for 1 plants.'], SINGULAR)).toEqual(['1 plants']);
    expect(disagreements(['Get 1 basil plants.'], SINGULAR)).toEqual(['1 plants']);
    expect(disagreements(['One for each of the 1 plants.'], SINGULAR)).toEqual(['1 plants']);
    // And the over-correction it must not invite: a catalogue written singular
    // everywhere would read just as wrongly at forty.
    expect(disagreements(['Enough for 3 plant.'], PLURAL)).toEqual(['3 plant']);
  });
});

describe('the acquisition cards a new gardener reads', () => {
  /**
   * What one seed card says at a given count.
   *
   * `acquire.seed` is the template the walkthrough quoted. One plant is still
   * reachable, on a bed that has no room for two of the crop; see
   * `plant-count.test.ts`.
   *
   * @param count - How many plants the seed is for.
   * @returns The card body a gardener reads.
   */
  function seedCardAt(count: number): string {
    const template = TEMPLATES.find((entry) => entry.id === 'acquire.seed');
    if (template === undefined) throw new Error('acquire.seed is not in the catalogue.');
    return synthesise(candidateForTemplate(template, { plant_count: count }), AT, METRIC_UNITS)
      .card_body;
  }

  it('reads correctly for one plant', () => {
    expect(seedCardAt(1)).toContain('Enough for 1 plant,');
  });

  it('reads correctly for two', () => {
    expect(seedCardAt(2)).toContain('Enough for 2 plants,');
  });

  it('reads correctly for eleven', () => {
    expect(seedCardAt(11)).toContain('Enough for 11 plants,');
  });
});
