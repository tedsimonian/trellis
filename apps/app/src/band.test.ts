import { describe, expect, it } from 'vitest';

import { BAND_APPEARANCE, bandAppearance, type QuietNotice } from './band';

/**
 * The four bands, proved to draw four different things.
 *
 * `scenario-add-space.html` bans one failure by name: a band drawn as a coloured
 * rectangle with no boundary and no mark. Before this suite existed the app drew
 * every state in the resting surface with no glyph at all, so the stale forecast
 * and the offline line were the same pixels. The assertions below are written so
 * that neither can come back.
 *
 * The important one is the mark. Three of the four bands share the resting hue on
 * purpose, so hue alone is not a signal here and a test that only counted hues
 * would pass on the drawing this replaces.
 */

/** The four states, each as the strip receives it. */
const BANDS: readonly QuietNotice[] = [
  { kind: 'replanned', movedJobs: 3, added: { noun: 'space', count: 1 } },
  { kind: 'offline', lastKnown: '2027-04-17' },
  { kind: 'stale', lastKnown: '2027-04-17' },
  { kind: 'away', away: { kind: 'nothing_ended', place: { kind: 'garden' }, days: 11 } },
];

describe('a band carries a mark and not only a hue', () => {
  it('gives every state its own mark', () => {
    const marks = BANDS.map((notice) => bandAppearance(notice).mark);
    expect(new Set(marks).size).toBe(BANDS.length);
  });

  it('leaves four distinct drawings once the hue is removed', () => {
    const drawings = BANDS.map((notice) => bandAppearance(notice).mark);
    expect(new Set(drawings).size).toBe(BANDS.length);
  });

  it('rests the three that state something and asks to be read on the one that matters', () => {
    expect(BAND_APPEARANCE.replanned.hue).toBe('rest');
    expect(BAND_APPEARANCE.offline.hue).toBe('rest');
    expect(BAND_APPEARANCE.away.hue).toBe('rest');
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
    expect(BAND_APPEARANCE.away.mark).toBe('leaf');
  });

  it("rests the band naming a plant that died, which is the card's own argument", () => {
    // Nothing on it can be acted on, the frost has been, and the diary has
    // already recorded it: the cold hue would warn about weather that has
    // passed, and the late hue would say the gardener is in trouble for having
    // been away.
    const ending = bandAppearance({
      kind: 'away',
      away: {
        kind: 'something_ended',
        place: { kind: 'garden' },
        days: 11,
        ending: { crop: 'basil', on: '2026-10-06' },
      },
    });

    expect(ending).toStrictEqual({ hue: 'rest', mark: 'leaf' });
  });

  it('gives the weather it has never checked a pair neither band beside it has', () => {
    // The card's rule is that no two bands share both a hue and a mark, and this
    // one is where that pair matters rather than either half: it takes the hue
    // staleness takes because it is asking to be read, and the mark being
    // offline takes because it is about the weather.
    const neverKnown = bandAppearance({ kind: 'neverKnown' });

    expect(neverKnown).toStrictEqual({ hue: 'due', mark: 'cloud' });
    expect(neverKnown.hue).toBe(BAND_APPEARANCE.stale.hue);
    expect(neverKnown.mark).not.toBe(BAND_APPEARANCE.stale.mark);
    expect(neverKnown.mark).toBe(BAND_APPEARANCE.offline.mark);
    expect(neverKnown.hue).not.toBe(BAND_APPEARANCE.offline.hue);
  });

  it('draws the two questions about a bed at rest as one drawing', () => {
    // Asking to rest a bed and asking to pick one back up are one conversation
    // about one bed, and the mark names what a band is about rather than what it
    // does. Only one of the two can be on the strip at a time, and the sentence
    // is what tells them apart.
    expect(BAND_APPEARANCE.comingBack).toStrictEqual(BAND_APPEARANCE.offer);
    expect(BAND_APPEARANCE.comingBack).toStrictEqual({ hue: 'rest', mark: 'leaf' });
  });
});
