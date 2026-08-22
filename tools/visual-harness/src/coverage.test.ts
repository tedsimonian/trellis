import { describe, expect, it } from 'vitest';

import { isJudgedSurface, judgedSurfaces } from './coverage.js';
import { APP_SURFACES } from './surfaces.js';

/**
 * That the comparison judges every app surface and no other name.
 *
 * The old version of this file held two lists against each other, because the
 * comparison paired the app with a prototype and forty-four surfaces had nothing
 * on the other side. Since the re-baseline of 22 August 2026 there is one list:
 * every surface the app has is judged against a frozen picture of itself. So
 * what is worth proving is that nothing drops out of that list quietly.
 */
describe('what the comparison covers', () => {
  it('is every app surface, in catalogue order', () => {
    expect(judgedSurfaces()).toEqual(APP_SURFACES.map((surface) => surface.name));
  });

  it('names each surface once', () => {
    expect(new Set(judgedSurfaces()).size).toBe(judgedSurfaces().length);
  });

  it('recognises a surface it judges', () => {
    expect(isJudgedSurface(APP_SURFACES[0]?.name ?? '')).toBe(true);
  });

  it('recognises nothing else', () => {
    expect(isJudgedSurface('onboarding-3-read-back')).toBe(false);
  });
});
