import { describe, expect, it } from 'vitest';

import { BAND_CLAIM, RULED_CARD_CLAIM, claimFor, computedClaimSource } from './proof.js';
import { APP_SURFACES } from './surfaces.js';

/**
 * The claim table, held against the catalogue it reads.
 *
 * A claim that matched nothing would be a check nobody notices has stopped
 * running, which is the same failure the divergence register's second rule
 * exists for. So this proves every surface that has a claim is a surface, that
 * each of the two claims is claimed by something, and that the two say different
 * things: a band and a ruled card are the two drawings this whole check exists to
 * keep apart.
 */

/** The claim's four figures, which the page-side function joins in this order. */
const FIGURES = 4;

describe('claimFor', () => {
  it('claims something of every notice surface and of nothing else', () => {
    for (const surface of APP_SURFACES) {
      expect(claimFor(surface) === null).toBe(surface.noticeAt === undefined);
    }
  });

  it('is claimed by at least one surface either way', () => {
    const claimed = APP_SURFACES.map(claimFor);
    expect(claimed).toContain(BAND_CLAIM);
    expect(claimed).toContain(RULED_CARD_CLAIM);
  });

  it('keeps the band and the ruled card apart', () => {
    expect(BAND_CLAIM.is).not.toBe(RULED_CARD_CLAIM.is);
  });

  it.each([BAND_CLAIM, RULED_CARD_CLAIM])('states four figures in $is', (claim) => {
    expect(claim.is.split(' ')).toHaveLength(FIGURES);
  });
});

describe('computedClaimSource', () => {
  it('carries the sentence in, lowered, and quoted', () => {
    expect(computedClaimSource('No Signal Here.')).toContain('"no signal here."');
  });

  it('quotes a sentence that carries a quotation mark', () => {
    expect(computedClaimSource('say "this"')).toContain(String.raw`"say \"this\""`);
  });

  it('reads the four figures the claims are written in', () => {
    const source = computedClaimSource('anything');
    for (const property of ['borderTopWidth', 'borderLeftWidth', 'paddingTop', 'paddingLeft']) {
      expect(source).toContain(property);
    }
  });
});
