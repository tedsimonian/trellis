import type { AppSurface } from './surfaces.js';

/**
 * A claim about the drawn page that text on the screen cannot make.
 *
 * Everything else the browser route checks before the shutter is words: the
 * sentence a surface draws, and the screen the router says is on top. Words
 * cannot tell a band with a boundary and a mark from a coloured rectangle with
 * neither, because both draw the same sentence. So a surface whose whole subject
 * is a geometry states one figure the stylesheet has to produce, and the run
 * throws rather than filing a picture of the drawing it was meant to replace.
 *
 * **It is a staleness guard rather than a measurement.** What the picture is
 * judged on is measured off the picture; this only refuses a capture taken
 * against a bundle that is not the one the branch is about. Metro caches, and a
 * cache that held the old module cost an afternoon on 2026-08-11 on a different
 * question entirely.
 *
 * So the figure asked for is one no palette changes, and the check is read off
 * the innermost box that carries a boundary and holds the surface's own sentence.
 */

/** What a surface claims its own box is drawn as. */
export interface ComputedClaim {
  /** What the claim is about, in the words a failure names it by. */
  readonly named: string;
  /** The four figures, in the order `computedClaimSource` reads them. */
  readonly is: string;
}

/**
 * The band: a hairline all the way round, `space.xs` above and `space.sm` either
 * side.
 *
 * `scenario-add-space.html` states every one of them, and the drawing this
 * replaced produced `0px 0px 12px 12px`, so no palette and no hue can make the
 * old band answer this.
 */
export const BAND_CLAIM: ComputedClaim = {
  named: "the band's own boundary and padding",
  is: '1px 1px 8px 12px',
};

/**
 * The ruled late card: a hairline round it, the heavy weight down its side, and
 * the card's own `12px 16px` at the corner the check reads.
 */
export const RULED_CARD_CLAIM: ComputedClaim = {
  named: "the ruled card's own rule and padding",
  is: '1px 4px 12px 16px',
};

/**
 * The page-side function that settles a claim.
 *
 * The innermost box holding the sentence and carrying a boundary, because the
 * sentence itself is drawn in a box with none: `querySelectorAll` answers in
 * document order and an ancestor always precedes its descendant, so the last
 * match is the deepest one.
 *
 * @param sentence - Text this surface draws, which the box in question holds.
 * @returns The source of a function returning the four figures, or a sentence
 *          saying no such box was drawn.
 */
export function computedClaimSource(sentence: string): string {
  return `() => {
    const wanted = ${JSON.stringify(sentence.toLowerCase())};
    const holding = [...document.querySelectorAll('*')].filter(
      (element) => (element.textContent ?? '').toLowerCase().includes(wanted),
    );
    for (let index = holding.length - 1; index >= 0; index -= 1) {
      const style = getComputedStyle(holding[index]);
      if (style.borderTopWidth !== '0px') {
        return [
          style.borderTopWidth,
          style.borderLeftWidth,
          style.paddingTop,
          style.paddingLeft,
        ].join(' ');
      }
    }
    return 'nothing with a boundary holds that sentence';
  }`;
}

/**
 * What a surface has to prove about its own box, or null where it proves nothing.
 *
 * The three bands and the two cards are the whole of it today, and each of them
 * exists to show a geometry rather than a sentence. Every other surface is judged
 * against its counterpart picture, which is a stronger claim than any one figure.
 *
 * @param surface - The surface being captured.
 * @returns The claim, or null.
 */
export function claimFor(surface: AppSurface): ComputedClaim | null {
  if (surface.noticeAt === undefined) return null;
  const ruled = surface.noticeAt === 'notice-failed' || surface.noticeAt === 'notice-refused';
  return ruled ? RULED_CARD_CLAIM : BAND_CLAIM;
}
