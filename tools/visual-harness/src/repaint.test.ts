import { describe, expect, it } from 'vitest';

import { FRAMES_AFTER_AN_INVALIDATION, repaintSource } from './repaint.js';

/**
 * The page-side repaint, held to the two things that were measured about it.
 *
 * Both are invisible in the result and expensive to find again: a repaint that
 * quietly stopped invalidating anything would leave every picture exactly as
 * unsteady as it was before, and the run would go on reporting a step that took
 * a frame and did nothing. `repaint.ts` carries the measurements behind each.
 */

describe('repaintSource', () => {
  it('hides the page and shows it again', () => {
    const source = repaintSource();
    expect(source).toContain("page.style.visibility = 'hidden'");
    expect(source).toContain('page.style.visibility = held');
  });

  it('reads the layout back on both sides of the toggle, so neither write is folded away', () => {
    const source = repaintSource();
    const reads = source.split('void page.offsetHeight;').length - 1;
    expect(reads).toBe(2);
  });

  it('shows the page again before it waits for a frame', () => {
    // The load-bearing half. Letting the browser paint a hidden frame and then
    // showing the page again lets it restore what it had rather than paint the
    // page from nothing, which is a measured regression rather than a worry.
    const source = repaintSource();
    const shown = source.indexOf('page.style.visibility = held');
    const firstFrame = source.indexOf('requestAnimationFrame');
    expect(shown).toBeGreaterThan(-1);
    expect(firstFrame).toBeGreaterThan(shown);
  });

  it('waits for the frame after the one the change is committed in', () => {
    expect(FRAMES_AFTER_AN_INVALIDATION).toBe(2);
    expect(repaintSource()).toContain(`let frames = ${String(FRAMES_AFTER_AN_INVALIDATION)}`);
  });

  it('answers how long the fresh frame took', () => {
    expect(repaintSource()).toContain('painted({ waited:');
  });
});
