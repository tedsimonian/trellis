import type { SlotValue, Task, TaskCopy, UnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { retell, synthesise } from './synthesise.js';
import { TEMPLATES_BY_ID } from './templates.js';

/**
 * A card stores a sentence and not a figure, and what that costs.
 *
 * `promote_candidate` writes six finished English sentences onto every row of
 * `tasks`, and design-system amendment A6 says the opposite for exactly this
 * reason: a task stores "the source's own figures" and re-renders, never a
 * stored sentence. The app has always obeyed it, because it carries candidates
 * and calls `synthesise` on every draw. The engine did not, and it is the half
 * that cannot be corrected afterwards: a push notification is the one surface
 * this product cannot recall.
 *
 * Two things move under a frozen sentence, and neither leaves a mark on the row.
 *
 * The first is a unit setting. Twenty of the forty-eight templates state a
 * measurement in their card body, the daily message sends that card body, and
 * the gardener answers the You tab's two unit rows whenever they like. A message composed
 * from the stored sentence states the figure in the scale that was in force on
 * the day the card was promoted.
 *
 * The second is a correction to the catalogue. Both frost templates were
 * corrected on 23 August 2026 to name no night, because a phrase that can
 * outlive the day it was written has to be an absolute one, and every frost card
 * already in `tasks` went on carrying "tonight" in the headline the push reads.
 * That is the defect this file is named for, and it is why the answer is to
 * unwind stored copy rather than to keep a rule about which words a template may
 * use: a rule like that has to be remembered every time the catalogue gains a
 * phrase, it fails quietly, and it fails as a wrong sentence in front of a
 * gardener.
 *
 * `retell` is the answer, and it is one function rather than a habit: a caller
 * holding a task holds the figures the sentences were made from, so it writes
 * them again at the moment it says them.
 */

/** The gardener who reads Celsius, which is the scale every figure is stored in. */
const CELSIUS: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** The gardener who reads Fahrenheit, which no curated figure is stored in. */
const FAHRENHEIT: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

/** The night's low the frost card is about, a degree below freezing. */
const NIGHT_LOW_C = -1;

/** The slots `frost.protect.cover` declares, filled the way the generator fills them. */
const FROST_SLOTS: Readonly<Record<string, SlotValue>> = {
  plant_name: 'tomato',
  container_label: 'one raised bed',
  frost_probability_percent: 70,
  temperature_min: NIGHT_LOW_C,
};

/** The instant a task is minted at, which nothing here reads back. */
const PROMOTED_AT = new Date('2027-04-16T10:00:00Z');

/**
 * One released frost card, exactly as a pass would have written it.
 *
 * Built through `synthesise` rather than typed out, so the figures and the
 * sentences on it really do agree to begin with and a test below can then move
 * one of them.
 */
function frostCard(units: UnitPreferences = CELSIUS): Task {
  return synthesise(
    {
      id: 'candidate-frost',
      garden_space_id: '11111111-1111-4111-8111-111111111111',
      planting_id: 'planting-1',
      subject_task_id: null,
      family: 'frost.protect',
      rule_id: 'ruleFrost',
      template_id: 'frost.protect.cover',
      slot_values: FROST_SLOTS,
      urgency: 5,
      weather_dependent: true,
      window_start: new Date('2027-04-16T00:00:00Z'),
      window_end: new Date('2027-04-17T00:00:00Z'),
      justification: {
        crop_fields: ['stages[].frost_tolerance_at_stage'],
        crop_version: 1,
        weather_rows: ['cell:44.98,-93.26:2027-04-16'],
        observations: [],
        precondition: 'a frosty night the plants are not covered against',
      },
    },
    PROMOTED_AT,
    units,
  );
}

/** The six copy fields of a task, which is what a retelling answers with. */
function copyOf(task: Task): TaskCopy {
  return {
    headline: task.headline,
    card_body: task.card_body,
    instructions: task.instructions,
    diary_headline: task.diary_headline,
    diary_note: task.diary_note,
    success_criterion: task.success_criterion,
  };
}

describe('a task retold from its own figures', () => {
  it('says what the same figures said at promotion', () => {
    // The two doors into the catalogue are one function underneath, so a card
    // nothing has moved under reads exactly as it was written.
    expect(retell(frostCard(), CELSIUS)).toStrictEqual(copyOf(frostCard()));
  });

  it('states the figure in the scale the account holds now, not the one it was promoted in', () => {
    // The gardener answered Celsius on the day the card went out and Fahrenheit
    // since. The card body carries the night's low, so the message the daily
    // digest sends is the one that changes.
    const promotedInCelsius = frostCard(CELSIUS);
    expect(promotedInCelsius.card_body).toContain('-1°C');

    expect(retell(promotedInCelsius, FAHRENHEIT).card_body).toContain('30°F');
    expect(retell(promotedInCelsius, FAHRENHEIT).card_body).not.toContain('-1°C');
  });

  it('reaches a card promoted before its own template was corrected', () => {
    // What every frost card in `tasks` looked like before 23 August 2026: the
    // figures are the same figures, and the sentence names a night. Nothing can
    // rewrite the row, by design. Reading it again is the whole fix.
    const promotedBeforeTheCorrection: Task = {
      ...frostCard(),
      headline: 'Cover the tomato tonight',
    };

    expect(retell(promotedBeforeTheCorrection, CELSIUS).headline).toBe('Cover the tomato');
  });

  it('is the catalogue as it stands, so a template rewritten today reaches yesterday cards', () => {
    // The general form of the case above, stated without leaning on one
    // template's history: whatever the catalogue says now is what a card reads
    // as now, and the row is a record of what it used to say.
    const stored = frostCard();
    const template = TEMPLATES_BY_ID.get(stored.template_id);

    expect(template).toBeDefined();
    expect(retell({ ...stored, headline: 'Something else entirely' }, CELSIUS).headline).toBe(
      template?.headline.replace('{plant_name}', 'tomato'),
    );
  });
});

describe('a task the catalogue can no longer write', () => {
  it('falls back to the words the gardener already saw, rather than throwing', () => {
    // A template retired from the catalogue leaves a released task nothing can
    // write again. Throwing here would take down the pass that promoted this
    // morning's work, over a sentence; the frozen copy is what was on the card.
    const orphan: Task = { ...frostCard(), template_id: 'frost.protect.retired_last_spring' };

    expect(retell(orphan, CELSIUS)).toStrictEqual(copyOf(orphan));
  });

  it('falls back where its template has since gained a slot it cannot fill', () => {
    // The other way a card outlives its own words, and the one the app already
    // guards in `synthesise.test.ts`: a required slot added to a shipped
    // template makes every task promoted before it unrenderable.
    const missingASlot: Task = { ...frostCard(), slot_values: { plant_name: 'tomato' } };

    expect(retell(missingASlot, CELSIUS)).toStrictEqual(copyOf(missingASlot));
  });

  it('falls back whole, so no sentence comes back half written', () => {
    // Six fields and one answer. A retelling that filled in the fields it could
    // would put a corrected headline over a stale body, which is worse than
    // either on its own.
    const missingASlot: Task = { ...frostCard(), slot_values: { plant_name: 'tomato' } };
    const retold = retell(missingASlot, FAHRENHEIT);

    expect(retold.headline).toBe(missingASlot.headline);
    expect(retold.card_body).toBe(missingASlot.card_body);
    expect(retold.diary_note).toBe(missingASlot.diary_note);
  });
});
