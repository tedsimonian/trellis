import { describe, expect, it } from 'vitest';

import { deviceDateOf } from '../day/calendar';
import { HARNESS_CLOCK, HARNESS_TODAY, STATUS_KEYS } from './harness-garden';
import {
  PLAIN_GARDENS,
  harnessGardenAsked,
  harnessGardenNamed,
  statusAsked,
} from './harness-garden-asked';

/**
 * The one place that says which fixture garden the harness asked for, and the
 * one claim three stand-ins now rest on together.
 *
 * `use-garden.harness.ts` draws that garden, `use-season.harness.tsx` puts the
 * matching season behind it and `use-clock.harness.ts` pins the day to the one
 * that garden is drawn on. A name that stopped being recognised would leave the
 * three disagreeing rather than failing, so the recognising is held here.
 *
 * It is a pure test and imports no stand-in: everything under test is an
 * ordinary module that only the stand-ins reach.
 */

describe('a name the flag can hold', () => {
  it('is recognised for every plain garden', () => {
    for (const plain of PLAIN_GARDENS) expect(harnessGardenNamed(plain)).toBe(plain);
  });

  it('is recognised for every status garden', () => {
    for (const status of STATUS_KEYS)
      expect(harnessGardenNamed(`status-${status}`)).toBe(`status-${status}`);
  });

  it('is nothing where nothing was named', () => {
    // Anything unrecognised draws the app's own garden rather than a garden
    // nobody chose, which is what makes a stale mark harmless.
    expect(harnessGardenNamed('')).toBeNull();
    expect(harnessGardenNamed('status-')).toBeNull();
    expect(harnessGardenNamed('status-nobody-drew-this')).toBeNull();
    expect(statusAsked('prototype')).toBeNull();
  });
});

describe('a run with no device storage under it', () => {
  it('asks for no fixture at all', () => {
    // Node has no `localStorage`, which is the same absence a phone has. The
    // read is guarded rather than checked because the app's own program carries
    // the DOM library and therefore believes the global is always there.
    expect(harnessGardenAsked()).toBeNull();
  });
});

describe('the instant a fixture garden is drawn at', () => {
  it('falls on the day that garden is pinned to', () => {
    // `use-clock.harness.ts` answers `HARNESS_CLOCK` and every screen turns that
    // into a date with `deviceDateOf`, which reads local fields. So the two have
    // to agree in the zone the capture is taken in, and a machine far enough east
    // of the fixture's own instant would photograph the day after it. Stated as a
    // failure rather than left to be discovered in a picture.
    expect(deviceDateOf(HARNESS_CLOCK)).toBe(HARNESS_TODAY);
  });
});
