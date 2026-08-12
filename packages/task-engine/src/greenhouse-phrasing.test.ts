import { describe, expect, it } from 'vitest';

import { TEMPLATES, type TaskTemplate } from './templates.js';

/**
 * The honest phrasing rules, as a gate rather than as a paragraph.
 *
 * Plan section 6.5 writes them down "so they are testable", and this is the
 * half that holds the sentences up; `greenhouse.test.ts` holds up the rules
 * that feed them. The split matters, because a rule that concludes honestly can
 * still be wired to a template that claims more than it concluded, and that
 * failure would read perfectly well to anybody reviewing either half alone.
 *
 * What every rule here defends is one sentence from plan section 6.1: the app
 * cannot see inside a greenhouse. Everything it says about one is either an
 * outdoor measurement, a curated crop figure, a bound in words, or a question.
 */

/** Every template belonging to one of the greenhouse families. */
const GREENHOUSE_TEMPLATES: readonly TaskTemplate[] = TEMPLATES.filter((template) =>
  template.family.startsWith('greenhouse.'),
);

/**
 * Every template that speaks about a greenhouse at all.
 *
 * Wider than the three families, because the frost task changes its wording
 * inside a structure and the watering task is a greenhouse job under another
 * family's name. A rule that only looked at `greenhouse.*` would miss both.
 */
const SPEAKS_ABOUT_A_GREENHOUSE: readonly TaskTemplate[] = TEMPLATES.filter(
  (template) =>
    template.family.startsWith('greenhouse.') ||
    template.id === 'frost.protect.cover_greenhouse' ||
    template.id === 'water.greenhouse.under_cover',
);

/** Every line of a template a gardener ever reads. */
function proseOf(template: TaskTemplate): string {
  return [
    template.headline,
    template.card_body,
    template.instructions,
    template.diary_headline,
    template.diary_note,
    template.success_criterion,
  ].join('\n');
}

/** The slot names a template writes anywhere in its prose. */
function slotsIn(template: TaskTemplate): readonly string[] {
  return [...proseOf(template).matchAll(/\{([a-z_]+)\}/g)].map((match) => match[1] ?? '');
}

describe('what a greenhouse task may state', () => {
  it('names no slot that would carry a measured interior condition', () => {
    // The first rule in the section 6.5 table, and it is enforced by there
    // being no such slot rather than by anybody remembering not to fill one.
    // The day this product does know an interior number it will have come from
    // a reading, and the template that states it will be a new one written
    // against `greenhouse_readings` with this list extended to name it.
    const forbidden = /^(interior|inside|indoor|internal|greenhouse)_/;

    for (const template of SPEAKS_ABOUT_A_GREENHOUSE) {
      for (const slot of slotsIn(template)) {
        expect(slot, `${template.id} carries an interior slot`).not.toMatch(forbidden);
      }
    }
  });

  it('attributes every outdoor figure as outdoor', () => {
    // The second rule: "It should reach 19 C outside" and never "it should
    // reach 19 C". The slot is named for what it is, and the fixed text around
    // it has to say so, because the slot name is invisible to the gardener.
    for (const template of SPEAKS_ABOUT_A_GREENHOUSE) {
      if (!slotsIn(template).includes('outdoor_max')) continue;
      const sentences = proseOf(template)
        .split('\n')
        .filter((line) => line.includes('{outdoor_max}'));

      expect(sentences.length, `${template.id} states no outdoor figure`).toBeGreaterThan(0);
      for (const sentence of sentences) {
        expect(sentence, `${template.id} states an outdoor figure unattributed`).toMatch(
          /\boutside\b/,
        );
      }
    }
  });

  it('states the rise a closed house gains as a bound and never as a number', () => {
    // The third rule. A closed greenhouse "can get much hotter than that" is
    // the claim the product is entitled to; a figure is not, because nobody
    // publishes one for a hobby structure and no reading exists to check it
    // against. So the prose may carry the words and must not carry a degree
    // figure attached to them.
    const boundPhrases = /\b(a great deal hotter|much hotter|far hotter|hotter than that)\b/;
    const quantified = /\b(a great deal hotter|much hotter|far hotter) by \{/;

    for (const template of SPEAKS_ABOUT_A_GREENHOUSE) {
      const prose = proseOf(template);
      if (!boundPhrases.test(prose)) continue;
      expect(prose, `${template.id} puts a number on the rise`).not.toMatch(quantified);
    }
  });

  it('asks for a reading and never for a judgement', () => {
    // Plan section 6.5's own test of whether the reading task stays inside the
    // prime directive: "tell us the highest it reached" is being the eyes, and
    // "check whether the greenhouse is too hot" would be doing the thinking.
    const judgement = /\b(check whether|decide|work out|judge|assess|if you think)\b/i;

    for (const template of GREENHOUSE_TEMPLATES) {
      expect(proseOf(template), `${template.id} asks the gardener to interpret`).not.toMatch(
        judgement,
      );
    }
  });

  it('says why it is asking, in the one family that asks for anything', () => {
    // The tone rule for the whole feature, and the reason the reading task is
    // not a nag: it is the one place the product admits a limit out loud.
    const asking = TEMPLATES.find((template) => template.family === 'greenhouse.read');

    expect(asking?.instructions).toMatch(/because we cannot see inside/);
  });

  it('lets no model write a word of any of it', () => {
    // Plan section 5.9's carve-out, and section 8.4.2 reaches the same answer
    // from the other end: no provider's structured-output layer can constrain a
    // number, so a model-emitted temperature could not be bounded even in
    // principle. Every greenhouse figure is a curated one, so every template
    // that states one is safety critical and has nothing writable on it.
    for (const template of GREENHOUSE_TEMPLATES) {
      expect(template.safety_critical, `${template.id} is not safety critical`).toBe(true);
      expect(template.model_writable_slots, `${template.id} lets a model write`).toHaveLength(0);
      expect(Object.keys(template.fallback_clauses)).toHaveLength(0);
    }
  });

  it('never promises that glass will hold a frost off', () => {
    // Section 6.6, in the wording rather than in the trigger. A beginner who has
    // just put up a greenhouse will assume it protects, and the one night that
    // assumption costs them a crop is the night this task is written for.
    const greenhouseFrost = TEMPLATES.find(
      (template) => template.id === 'frost.protect.cover_greenhouse',
    );

    expect(greenhouseFrost?.instructions).toMatch(/close to the air outside/);
    expect(greenhouseFrost?.card_body).toMatch(/will not hold that off/);
  });
});
