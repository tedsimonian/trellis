import { describe, expect, it } from 'vitest';

import { FLOW_KINDS, totalSteps } from '../onboarding/steps';
import { ANSWERS } from '../record/answers';
import {
  ANALYTICS_EVENT_NAMES,
  ANALYTICS_PROPERTY_NAMES,
  PROPERTIES_BY_EVENT,
  SHAPE_BY_PROPERTY,
  propertiesOf,
  shapeHolds,
  type AnalyticsEvent,
  type AnalyticsEventName,
} from './events';

/**
 * The gate over what this product is allowed to measure about itself.
 *
 * The claim under test is the one the whole boundary rests on: nothing a
 * gardener told the product can be expressed here at all. It is checked as a
 * property of the declarations rather than by looking at the call sites, because
 * a call site can be added and this cannot be got round.
 */

/** One event of every kind, so a kind added to the union has to appear here. */
const EVERY_EVENT: Readonly<Record<AnalyticsEventName, AnalyticsEvent>> = {
  'app.opened': { name: 'app.opened' },
  'setting.up.reached': { name: 'setting.up.reached', flow: 'first-garden', step: 3 },
  'setting.up.finished': { name: 'setting.up.finished', flow: 'another-space' },
  'job.answered': { name: 'job.answered', answer: 'done' },
};

/**
 * Things a gardener really does tell this product, none of which may travel.
 *
 * A town, a crop, a bed they named and an address. Each is a string, which is
 * the whole point: the vocabulary has no shape that accepts one, so there is no
 * rule to keep about which strings are safe.
 */
const WHAT_A_GARDENER_TOLD_IT = [
  'Minneapolis',
  'cherry-tomato',
  'the back beds',
  'gardener@example.com',
];

describe('the event vocabulary', () => {
  it('says what every event carries', () => {
    for (const name of ANALYTICS_EVENT_NAMES) {
      expect(PROPERTIES_BY_EVENT[name]).toBeDefined();
    }
  });

  it('says what every property may hold', () => {
    for (const name of ANALYTICS_PROPERTY_NAMES) {
      expect(SHAPE_BY_PROPERTY[name]).toBeDefined();
    }
  });

  it('names only properties the events declare', () => {
    const used = new Set(Object.values(PROPERTIES_BY_EVENT).flat());
    for (const name of used) {
      expect(ANALYTICS_PROPERTY_NAMES).toContain(name);
    }
  });

  it('reads its word lists off the modules that own them', () => {
    expect(SHAPE_BY_PROPERTY.flow).toEqual({ kind: 'one_of', words: FLOW_KINDS });
    expect(SHAPE_BY_PROPERTY.answer).toEqual({ kind: 'one_of', words: ANSWERS });
  });
});

describe('what a property may hold', () => {
  it('has no shape that accepts a string nobody declared', () => {
    for (const name of ANALYTICS_PROPERTY_NAMES) {
      for (const said of WHAT_A_GARDENER_TOLD_IT) {
        expect(shapeHolds(SHAPE_BY_PROPERTY[name], said)).toBe(false);
      }
    }
  });

  it('refuses a word that is not on the list', () => {
    expect(shapeHolds({ kind: 'one_of', words: ['done'] }, 'declined')).toBe(false);
    expect(shapeHolds({ kind: 'one_of', words: ['done'] }, 'done')).toBe(true);
  });

  it('refuses a number outside the range, and a fraction inside it', () => {
    const shape = { kind: 'whole_number', least: 1, most: 7 } as const;
    expect(shapeHolds(shape, 0)).toBe(false);
    expect(shapeHolds(shape, 8)).toBe(false);
    expect(shapeHolds(shape, 3.5)).toBe(false);
    expect(shapeHolds(shape, 1)).toBe(true);
    expect(shapeHolds(shape, 7)).toBe(true);
  });

  it('refuses a number, an object and nothing at all where a word was declared', () => {
    const shape = SHAPE_BY_PROPERTY.answer;
    expect(shapeHolds(shape, 1)).toBe(false);
    expect(shapeHolds(shape, { answer: 'done' })).toBe(false);
    expect(shapeHolds(shape, undefined)).toBe(false);
    expect(shapeHolds(shape, null)).toBe(false);
  });

  it('counts a step no further than the longest flow goes', () => {
    const shape = SHAPE_BY_PROPERTY.step;
    expect(shape.kind).toBe('whole_number');
    // The ceiling is read off `steps.ts` rather than written down here, because
    // the flows lost a step on 5 September 2026 and a figure typed into this
    // file would have gone on admitting a step no gardener can reach. The point
    // of the claim is that a step number cannot be a smuggled figure of any
    // other kind.
    const longest = Math.max(...FLOW_KINDS.map(totalSteps));
    expect(shapeHolds(shape, longest)).toBe(true);
    expect(shapeHolds(shape, longest + 1)).toBe(false);
    expect(shapeHolds(shape, 1_000)).toBe(false);
  });
});

describe('what an event travels with', () => {
  it('carries exactly what its own entry declares', () => {
    for (const name of ANALYTICS_EVENT_NAMES) {
      const spoken = propertiesOf(EVERY_EVENT[name]);
      expect(spoken).not.toBeNull();
      expect(Object.keys(spoken ?? {}).sort()).toEqual([...PROPERTIES_BY_EVENT[name]].sort());
    }
  });

  it('never looks at a key nobody declared', () => {
    const smuggled = {
      ...EVERY_EVENT['job.answered'],
      town: 'Minneapolis',
      bed: 'the back beds',
    } as unknown as AnalyticsEvent;
    expect(propertiesOf(smuggled)).toEqual({ answer: 'done' });
  });

  it('refuses the whole event where a declared value is outside its shape', () => {
    const wrong = {
      name: 'setting.up.reached',
      flow: 'first-garden',
      step: 'the third one',
    } as unknown as AnalyticsEvent;
    expect(propertiesOf(wrong)).toBeNull();
  });

  it('refuses an event whose declared property is missing', () => {
    const missing = { name: 'job.answered' } as unknown as AnalyticsEvent;
    expect(propertiesOf(missing)).toBeNull();
  });
});
