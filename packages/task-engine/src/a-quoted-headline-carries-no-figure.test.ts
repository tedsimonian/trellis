import { describe, expect, it } from 'vitest';

import { slotNamesIn } from './synthesise.js';
import { TEMPLATES } from './templates.js';

/**
 * The one property the two surfaces that still quote a stored sentence rest on.
 *
 * Everything the engine *tells* a gardener is written again from the task's own
 * figures at the moment it says it, which is `retell`: a sentence frozen onto a
 * task at promotion goes stale when the gardener changes a unit setting and
 * when the catalogue is corrected under it. Two surfaces deliberately do not
 * retell, because they are not telling anybody anything now. `cancelledLines`,
 * `supersededLines` and `assumedNotDoneLines` in `apps/engine/src/copy.ts` each
 * quote the job's own headline into a diary entry, and a diary entry is a record
 * of what was said on the day it was said; retelling there would put sentences
 * the gardener never read into their own past.
 *
 * That is only safe while a headline carries no figure. A unit setting is what
 * a retelling would correct about a quoted sentence, and a sentence with no
 * measurement in it reads the same in both scales, so the quote is exact rather
 * than merely close. Twenty of the forty-eight templates state a measurement in
 * their card body, and the same twenty state one in their diary note; not one
 * states one in either headline, and this is what fails the day that changes.
 *
 * It is not a rule about what a headline may say. It is a gate on a dependency:
 * the day a template does want a figure in its headline, the two files above
 * are what has to answer for it, and this test names them rather than leaving
 * somebody to find them.
 */

/** The two fields the engine quotes rather than writes again. */
const QUOTED_FIELDS = ['headline', 'diary_headline'] as const;

/** Every slot one piece of template text writes that carries a measurement. */
function measuredSlotsIn(text: string, measured: ReadonlySet<string>): readonly string[] {
  return slotNamesIn(text).filter((name) => measured.has(name));
}

/** Every quoted field in the catalogue that writes a measurement, named. */
function figuresInQuotedCopy(): readonly string[] {
  const found: string[] = [];
  for (const template of TEMPLATES) {
    const measured = new Set(Object.keys(template.measurement_slots));
    for (const field of QUOTED_FIELDS) {
      const text = template[field];
      if (text === undefined) continue;
      for (const slot of measuredSlotsIn(text, measured)) {
        found.push(`${template.id}.${field} writes {${slot}}`);
      }
    }
  }
  return found;
}

describe('the headline the engine quotes into a diary entry', () => {
  it('carries no measurement, in any template in the catalogue', () => {
    // A template that trips this is not wrong. What it means is that quoting a
    // stored headline has started to carry a figure, so the two callers named
    // above have to retell instead, and a retelling in a diary entry needs an
    // answer to which day's words a record quotes.
    expect(figuresInQuotedCopy()).toStrictEqual([]);
  });

  it('is measured against a catalogue that really does state figures elsewhere', () => {
    // The guard above would pass just as well over a catalogue with no
    // measurement slots at all, which is the shape a gate like this fails in
    // silently. The card body is where the figures are, so it is asserted here.
    const bodies = TEMPLATES.filter(
      (template) =>
        measuredSlotsIn(template.card_body, new Set(Object.keys(template.measurement_slots)))
          .length > 0,
    );

    expect(bodies.length).toBeGreaterThan(0);
  });
});
