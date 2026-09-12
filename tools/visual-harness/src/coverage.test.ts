import { describe, expect, it } from 'vitest';

import {
  cardOf,
  counterpartOf,
  isJudgedSurface,
  judgedSurfaces,
  pairings,
  referencedCards,
  unpaired,
  unreferenced,
  WITHOUT_REFERENCE,
  type Catalogue,
} from './coverage.js';
import { APP_SURFACES, PROTOTYPE_SURFACES } from './surfaces.js';

/** Both catalogues, so a claim about one is asked of the other as well. */
const SIDES: readonly Catalogue[] = ['cards', 'app'];

/**
 * The names one catalogue holds.
 *
 * @param side - Which catalogue.
 * @returns Its surface names.
 */
function namesIn(side: Catalogue): readonly string[] {
  return (side === 'app' ? APP_SURFACES : PROTOTYPE_SURFACES).map((surface) => surface.name);
}

describe('the surfaces with no reference', () => {
  it.each(SIDES)('names %s surfaces that exist', (side) => {
    const names = new Set(namesIn(side));
    for (const entry of WITHOUT_REFERENCE.filter((one) => one.side === side)) {
      expect(names).toContain(entry.surface);
    }
  });

  it('names each surface once per side', () => {
    const seen = WITHOUT_REFERENCE.map((entry) => `${entry.side}/${entry.surface}`);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('gives every one of them a reason', () => {
    for (const entry of WITHOUT_REFERENCE) {
      expect(entry.why.length).toBeGreaterThan(0);
    }
  });

  it('claims nothing that is in a pair', () => {
    const pairs = pairings('cards');
    const paired = {
      app: new Set(pairs.map((pair) => pair.app)),
      cards: new Set(pairs.map((pair) => pair.reference)),
    };
    for (const entry of WITHOUT_REFERENCE) {
      expect(paired[entry.side]).not.toContain(entry.surface);
    }
  });

  it.each(SIDES)('accounts for every unpaired %s surface', (side) => {
    const stated = new Set(
      WITHOUT_REFERENCE.filter((entry) => entry.side === side).map((entry) => entry.surface),
    );
    for (const name of unpaired(side)) {
      expect(stated).toContain(name);
    }
  });

  it.each(SIDES)('reports each unpaired %s surface with its own reason', (side) => {
    const reported = unreferenced(side);
    expect(reported.map((entry) => entry.surface)).toEqual([...unpaired(side)]);
    for (const entry of reported) {
      expect(entry.side).toBe(side);
      expect(entry.why).not.toBe('No reason has been written down.');
    }
  });
});

describe('the pairing', () => {
  it('judges an app surface against the catalogued surface of its own name', () => {
    expect(counterpartOf('tasks')).toBe('tasks');
  });

  it('judges a renamed app surface against the surface it was named for', () => {
    expect(counterpartOf('onboarding-live')).toBe('onboarding-1');
  });

  it('judges nothing against a name the cards catalogue does not hold', () => {
    // The question behind the You tab's own city row, which no card draws at
    // all, so the fallback has nothing of the same name to reach for.
    expect(counterpartOf('city')).toBeNull();
  });

  /**
   * How much sun the bed gets is judged against the card's third phone, and the
   * pair is a named one because the two catalogues call the screen two things.
   *
   * It was unreferenced until 13 September 2026, on the ground that no card drew
   * the question as a screen. `scenario-four-questions.html` draws it now, so
   * leaving it out would be the silent skip this whole file exists to prevent.
   */
  it('judges the sun question against the card that now draws it', () => {
    expect(counterpartOf('onboarding-sun')).toBe('onboarding-3-sun');
    expect(cardOf('onboarding-3-sun')).not.toBeNull();
  });

  it('names only app surfaces that exist', () => {
    const names = new Set(namesIn('app'));
    for (const pair of pairings('cards')) {
      expect(names).toContain(pair.app);
    }
  });

  it('names only catalogued surfaces the design system draws', () => {
    for (const pair of pairings('cards')) {
      expect(cardOf(pair.reference)).not.toBeNull();
    }
  });

  it('judges each app surface once', () => {
    const judged = judgedSurfaces('cards');
    expect(new Set(judged).size).toBe(judged.length);
  });

  it('judges the whole app catalogue against the frozen photograph', () => {
    expect(judgedSurfaces('baseline')).toEqual(namesIn('app'));
  });

  it('captures a card for every reference in a pair, and no other', () => {
    const wanted = new Set(pairings('cards').map((pair) => pair.reference));
    expect(new Set(referencedCards())).toEqual(wanted);
  });

  it('captures each card once, in catalogue order', () => {
    const cards = referencedCards();
    expect(new Set(cards).size).toBe(cards.length);
    const order = namesIn('cards');
    expect(cards).toEqual(order.filter((name) => cards.includes(name)));
  });

  it('answers for a surface the comparison cannot judge rather than denying it', () => {
    expect(isJudgedSurface('task-detail')).toBe(true);
    expect(isJudgedSurface('a-surface-nobody-has-drawn')).toBe(false);
  });
});
