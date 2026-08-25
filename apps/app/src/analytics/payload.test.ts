import { describe, expect, it } from 'vitest';

import {
  ANALYTICS_EVENT_NAMES,
  PROPERTIES_BY_EVENT,
  type AnalyticsEvent,
  type AnalyticsEventName,
} from './events';
import { captureBatch, captureItem } from './payload';

/**
 * The gate at the wire, which is the second half of the privacy promise.
 *
 * `events.test.ts` proves the vocabulary cannot express anything personal. This
 * proves the payload is built from that vocabulary rather than from the object a
 * caller handed over, so a key nobody declared cannot travel even where somebody
 * got past the compiler. It is asserted over the serialised batch as well as
 * over the properties, because the batch is what actually leaves the phone.
 */

/** The instant a measurement was taken, which is the only clock in this file. */
const AT = new Date('2027-04-15T09:30:00.000Z');

/** The name this installation is measured under, which names nobody. */
const INSTALLATION = 'lm0abc-qrstuvwxyz0123456789abcd';

/** One event of every kind, so a kind added to the union has to appear here. */
const EVERY_EVENT: Readonly<Record<AnalyticsEventName, AnalyticsEvent>> = {
  'app.opened': { name: 'app.opened' },
  'setting.up.reached': { name: 'setting.up.reached', flow: 'first-garden', step: 3 },
  'setting.up.finished': { name: 'setting.up.finished', flow: 'another-space' },
  'job.answered': { name: 'job.answered', answer: 'not-yet' },
};

/**
 * Everything the payload adds to a measurement, whichever one it is.
 *
 * Written out rather than imported from `payload.ts`, which is the one place in
 * this repository a name is deliberately stated twice. These three are the
 * service's own, not this product's: they are what tell PostHog which
 * installation a measurement belongs to, not to build a person out of it, and
 * not to look the request's address up on a map. Reading them off the constants
 * would make this test agree with a rename that quietly turned the last two
 * into ordinary properties nothing acts on.
 */
const ALWAYS_ADDED = ['distinct_id', '$process_person_profile', '$geoip_disable'];

/**
 * Things a gardener really told this product, smuggled onto every event.
 *
 * A town, a crop they chose, a bed they named, an address and a diary line. None
 * may appear anywhere in what leaves the phone.
 */
const WHAT_A_GARDENER_TOLD_IT = {
  town: 'Minneapolis',
  crop: 'cherry-tomato',
  container_label: 'the back beds',
  email: 'gardener@example.com',
  note: 'the tomatoes look sad today',
};

describe('what one measurement carries', () => {
  it('adds the installation and refuses a person and a place, on every event', () => {
    for (const name of ANALYTICS_EVENT_NAMES) {
      const item = captureItem(EVERY_EVENT[name], AT, INSTALLATION, {});
      expect(item?.event).toBe(name);
      expect(item?.properties['distinct_id']).toBe(INSTALLATION);
      expect(item?.properties['$process_person_profile']).toBe(false);
      expect(item?.properties['$geoip_disable']).toBe(true);
    }
  });

  it('carries the declared properties and nothing beside them', () => {
    for (const name of ANALYTICS_EVENT_NAMES) {
      const item = captureItem(EVERY_EVENT[name], AT, INSTALLATION, {});
      expect(Object.keys(item?.properties ?? {}).sort()).toEqual(
        [...PROPERTIES_BY_EVENT[name], ...ALWAYS_ADDED].sort(),
      );
    }
  });

  it('records when it was taken and never when it is sent', () => {
    expect(captureItem(EVERY_EVENT['app.opened'], AT, INSTALLATION, {})?.timestamp).toBe(
      AT.toISOString(),
    );
  });

  it('names the arm of each experiment as a property and never as a name', () => {
    const item = captureItem(EVERY_EVENT['app.opened'], AT, INSTALLATION, {
      'shortlist.length': 'longer',
    });
    expect(item?.properties['$feature/shortlist.length']).toBe('longer');
    expect(item?.properties['distinct_id']).toBe(INSTALLATION);
  });

  it('refuses a measurement carrying a value outside its own shape', () => {
    const wrong = {
      name: 'setting.up.reached',
      flow: 'first-garden',
      step: 99,
    } as unknown as AnalyticsEvent;
    expect(captureItem(wrong, AT, INSTALLATION, {})).toBeNull();
  });
});

describe('what a gardener told the product', () => {
  it('never reaches the wire, whichever event it is put on', () => {
    for (const name of ANALYTICS_EVENT_NAMES) {
      const smuggled = {
        ...EVERY_EVENT[name],
        ...WHAT_A_GARDENER_TOLD_IT,
      } as unknown as AnalyticsEvent;
      const item = captureItem(smuggled, AT, INSTALLATION, {});
      expect(item).not.toBeNull();
      const wire = JSON.stringify(
        captureBatch(
          'phc_test',
          [item].filter((one) => one !== null),
        ),
      );
      for (const said of Object.values(WHAT_A_GARDENER_TOLD_IT)) {
        expect(wire).not.toContain(said);
      }
      for (const key of Object.keys(WHAT_A_GARDENER_TOLD_IT)) {
        expect(wire).not.toContain(key);
      }
    }
  });
});

describe('a batch', () => {
  it('carries the project key and the measurements, and nothing else', () => {
    const item = captureItem(EVERY_EVENT['app.opened'], AT, INSTALLATION, {});
    const batch = captureBatch('phc_test', item === null ? [] : [item]);
    expect(Object.keys(batch).sort()).toEqual(['api_key', 'batch']);
    expect(batch.api_key).toBe('phc_test');
    expect(batch.batch).toHaveLength(1);
  });
});
