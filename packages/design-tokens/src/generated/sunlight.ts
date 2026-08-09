// GENERATED FILE. DO NOT EDIT.
// Source of truth: the Trellis design system project,
// 815381a1-3be3-429e-a89c-153cd81223b5.
// Regenerate with: pnpm design:pull
// A value this file does not carry is a value the design system does not
// define. Extend the system there, never here.

/**
 * The illuminance above which a palette can no longer be read, in lux.
 *
 * The weakest measured pair in each palette, taken from the sunlight results
 * beside this file. A palette holds only as far as its worst pair does, so the
 * app must not draw a scheme above its own ceiling.
 */
export const sunlightCeiling = {
  light: {
    lux: 28000,
    pair: 'rest-ink-on-surface',
    role: 'body',
    floor: 2.6,
  },
  dark: {
    lux: 12250,
    pair: 'rest-base-on-canvas',
    role: 'statusMark',
    floor: 1.8,
  },
} as const;

/** Which palette a ceiling belongs to. */
export type CeilingScheme = keyof typeof sunlightCeiling;
