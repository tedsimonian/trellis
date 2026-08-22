import { describe, expect, it } from 'vitest';

import { BAND_APPEARANCE, bandAppearance, type QuietNotice } from './band';

/**
 * The three bands, proved to draw three different things.
 *
 * `scenario-add-space.html` bans one failure by name: a band drawn as a coloured
 * rectangle with no boundary and no mark. Before this suite existed the app drew
 * all three states in the resting surface with no glyph at all, so the stale
 * forecast and the offline line were the same pixels. The assertions below are
 * written so that neither can come back.
 *
 * The important one is the mark. Two of the three bands share the resting hue on
 * purpose, so hue alone is not a signal here and a test that only counted hues
 * would pass on the drawing this replaces.
 */

/** The three states, each as the strip receives it. */
const BANDS: readonly QuietNotice[] = [
  { kind: 'replanned', movedJobs: 3, added: { noun: 'space', count: 1 } },
  { kind: 'offline', lastKnown: '2027-04-17' },
  { kind: 'stale', lastKnown: '2027-04-17' },
];

describe('a band carries a mark and not only a hue', () => {
  it('gives every state its own mark', () => {
    const marks = BANDS.map((notice) => bandAppearance(notice).mark);
    expect(new Set(marks).size).toBe(BANDS.length);
  });

  it('leaves three distinct drawings once the hue is removed', () => {
    const drawings = BANDS.map((notice) => bandAppearance(notice).mark);
    expect(new Set(drawings).size).toBe(BANDS.length);
  });

  it('rests the two that state something and asks to be read on the one that matters', () => {
    expect(BAND_APPEARANCE.replanned.hue).toBe('rest');
    expect(BAND_APPEARANCE.offline.hue).toBe('rest');
    expect(BAND_APPEARANCE.stale.hue).toBe('due');
  });

  it('separates the two resting bands by the mark and not the hue', () => {
    const offline = bandAppearance({ kind: 'offline', lastKnown: '2027-04-17' });
    const replanned = bandAppearance({
      kind: 'replanned',
      movedJobs: 1,
      added: { noun: 'plant', count: 1 },
    });
    expect(offline.hue).toBe(replanned.hue);
    expect(offline.mark).not.toBe(replanned.mark);
  });

  it('names the marks the design system names', () => {
    expect(BAND_APPEARANCE.replanned.mark).toBe('clock');
    expect(BAND_APPEARANCE.offline.mark).toBe('cloud');
    expect(BAND_APPEARANCE.stale.mark).toBe('alert');
  });
});
