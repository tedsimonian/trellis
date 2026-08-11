/**
 * The one phone the two sides are both drawn on.
 *
 * Every figure here comes from the prototype's own frame, so that a picture of
 * the app and a picture of the prototype can be laid on top of each other
 * without either being scaled. `.phone` and `.screen` in the design system's
 * `ds-shared.css` are where they are declared, and this file is the only place
 * the harness restates them.
 */

/** The prototype's phone frame width in CSS pixels. `ds-shared.css`, `.phone`. */
export const DEVICE_WIDTH = 412;

/** The prototype's screen height in CSS pixels. `ds-shared.css`, `.screen`. */
export const DEVICE_HEIGHT = 760;

/**
 * The device pixel ratio every capture is taken at.
 *
 * One, not the phone's real three. The comparison is about layout, colour and
 * type, and a one-to-one capture is the one at which a CSS pixel in the
 * prototype and a density-independent pixel in the app are the same distance on
 * screen. Retaking at three would sharpen both pictures and change neither.
 */
export const DEVICE_SCALE = 1;

/** The two palettes every surface is captured in. */
export const THEMES = ['light', 'dark'] as const;

/** One of the two palettes. */
export type Theme = (typeof THEMES)[number];

/** Which of the two things being compared a picture came from. */
export type Side = 'proto' | 'app';

/**
 * @param value - A candidate theme name.
 * @returns Whether it is one of the two.
 */
export function isTheme(value: string): value is Theme {
  return (THEMES as readonly string[]).includes(value);
}

/**
 * The file a capture is written to.
 *
 * One rule, used by both sides, so a reviewer can put two pictures side by side
 * by swapping one word in the name.
 *
 * @param surface - The surface name.
 * @param theme - The palette it was drawn in.
 * @param side - Which of the two it came from.
 * @returns The file name, without a directory.
 */
export function captureFileName(surface: string, theme: Theme, side: Side): string {
  return `${surface}.${theme}.${side}.png`;
}
