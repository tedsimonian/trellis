import { describe, expect, it } from 'vitest';

import { TEMPLATES, TEMPLATES_BY_ID, techniqueFor } from './templates.js';

/**
 * The two copy fields the task detail view added to the catalogue.
 *
 * `success_criterion` is what a gardener looks for a week later, and `technique`
 * is the named action behind a figure. Neither reaches any other surface, so
 * neither is covered by the copy-length gate, and both are the kind of field a
 * new template quietly forgets. These are the gates that stop it.
 *
 * The caps are not repeated here. The success criterion is uncapped for the same
 * reason the instructions are: it is drawn on the one screen in the product
 * allowed to be long, and shortening it to fit a card would throw away the part
 * that answers the question. That it holds no slot the generator leaves unfilled
 * is `copy-length.test.ts`'s job, because only a synthesised task can show it.
 */

/** The shortest sentence that could be an answer rather than a placeholder. */
const SHORTEST_USEFUL_CRITERION = 20;

describe('what a gardener looks for afterwards', () => {
  it.each(TEMPLATES.map((template) => [template.id, template] as const))(
    'gives %s something to look at rather than a date',
    (_id, template) => {
      expect(template.success_criterion.length).toBeGreaterThan(SHORTEST_USEFUL_CRITERION);
    },
  );

  it('states it as something seen, never as a day on the calendar', () => {
    // The window bar already says when. A criterion that answered with a date
    // would be the second, competing claim about timing that the design system
    // spends the whole card avoiding.
    for (const template of TEMPLATES) {
      expect(template.success_criterion).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    }
  });
});

describe('the technique behind a figure', () => {
  it('reads back the catalogue entry for a template that carries one', () => {
    expect(techniqueFor('thin.seedlings')?.question).toBe('How do I thin?');
  });

  it('says nothing for a template with no named action behind it', () => {
    // The rule the design card states: only where there is a real technique. A
    // control that opened onto a restatement of the figure would teach the
    // gardener that these controls are not worth pressing.
    expect(techniqueFor('water.outdoor.dry_spell')).toBeNull();
  });

  it('refuses a template that is not in the catalogue at all', () => {
    expect(() => techniqueFor('sow.direct.no_such_template')).toThrow(/not in the catalogue/);
  });

  it('explains one named action one way, however many templates ask for it', () => {
    // Four hardening-off templates are one run rather than four jobs, and a
    // gardener who opens the control on day one and again on day seven must not
    // be told two different things about the same word.
    const byQuestion = new Map<string, Set<string>>();
    for (const template of TEMPLATES) {
      const { technique } = template;
      if (technique === undefined) continue;
      const methods = byQuestion.get(technique.question) ?? new Set<string>();
      methods.add(technique.method);
      byQuestion.set(technique.question, methods);
    }
    for (const [question, methods] of byQuestion) {
      expect(methods, `${question} is explained more than one way`).toHaveLength(1);
    }
  });

  it('says what the next press will do rather than carrying a state word', () => {
    // `component-controls.html`: the disclosure has no glyph, so the label is
    // the state. The closed label asks the question and the open one offers to
    // put it away again.
    for (const template of TEMPLATES) {
      const { technique } = template;
      if (technique === undefined) continue;
      expect(technique.question.endsWith('?')).toBe(true);
      expect(technique.hide.startsWith('Hide ')).toBe(true);
    }
  });

  it('restates no figure, because the table above it already carries them', () => {
    for (const template of TEMPLATES) {
      const { technique } = template;
      if (technique === undefined) continue;
      expect(technique.method).not.toMatch(/\d/);
    }
  });

  it('is the same object every template of one action points at', () => {
    // Shared constants rather than copies, which is the mechanism behind the
    // one-explanation rule above: two templates cannot drift apart if they are
    // the same value.
    const first = TEMPLATES_BY_ID.get('harden_off.first_day')?.technique;
    const last = TEMPLATES_BY_ID.get('harden_off.overnight')?.technique;

    expect(first).toBe(last);
  });
});
