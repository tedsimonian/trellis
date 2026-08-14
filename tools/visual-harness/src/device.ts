/**
 * The frame the two browser sides are drawn in, and the file-naming rule all
 * three sides share.
 *
 * The two figures below come from the prototype's own frame, so that a picture
 * of the app in a browser and a picture of the prototype can be laid on top of
 * each other without either being scaled. `.phone` and `.screen` in the design
 * system's `ds-shared.css` are where they are declared, and this file is the
 * only place the harness restates them.
 *
 * **A real phone is not drawn in that frame, and the captain's has two screens
 * that are each wrong in a different direction.** Measured 14 August 2026: the
 * unfolded screen is 707 by 823dp and the cover screen is 369 by 905dp, against
 * the 412 by 760 below. That is not a rounding difference. 707dp is past
 * Android's own compact width class, which every phone layout in this app is
 * drawn for, and it is the leading candidate for the report that the app looks
 * nothing like the prototype. The captain's answer, taken the same day, is that
 * the product becomes responsive across the whole range rather than being
 * capped at one width, so both screens are now something the harness has to be
 * able to photograph rather than an awkwardness to work around.
 */

/** The prototype's phone frame width in CSS pixels. `ds-shared.css`, `.phone`. */
export const DEVICE_WIDTH = 412;

/** The prototype's screen height in CSS pixels. `ds-shared.css`, `.screen`. */
export const DEVICE_HEIGHT = 760;

/**
 * The device pixel ratio every browser capture is taken at.
 *
 * One, not the phone's real 2.625. The comparison is about layout, colour and
 * type, and a one-to-one capture is the one at which a CSS pixel in the
 * prototype and a density-independent pixel in the app are the same distance on
 * screen. Retaking at three would sharpen both pictures and change neither.
 *
 * **The phone route deliberately does not follow this, and that last sentence
 * is the reason.** A browser capture at another ratio is the same picture drawn
 * sharper, so the ratio is free to choose. A phone capture is not drawn at a
 * ratio at all: it comes off the panel at whatever density the handset has, and
 * resampling it to one pixel per dp would destroy exactly the evidence the
 * device route exists to collect, which is how the real renderer shapes real
 * text at real density. Clipped text is one of the defect classes a browser
 * cannot see at all, and a resample is the first thing that would blur it away.
 *
 * **Scaling would also not make the pictures overlay, so it would cost the
 * evidence and buy nothing.** Neither of the captain's screens is 412 by 760dp,
 * so a phone picture and a prototype picture differ in the layout they are of
 * and not only in how finely it is drawn. A picture of a 707dp screen laid over
 * a picture of a 412dp design would be comparing two different layouts and
 * calling the difference a defect.
 *
 * So a phone picture keeps the phone's own pixels and states its own unit
 * instead. `frameRecord` in `adb.ts` records the screen, its density and its
 * size in both units for every capture, the side label in the file name carries
 * the width the picture is of, and a comparison scales at the moment it lays
 * two pictures over each other. Scaling once, at the comparison, is reversible.
 * Scaling at capture is not.
 */
export const DEVICE_SCALE = 1;

/** The two palettes every surface is captured in. */
export const THEMES = ['light', 'dark'] as const;

/** One of the two palettes. */
export type Theme = (typeof THEMES)[number];

/**
 * Which of the app's phone screens a picture came off.
 *
 * The width in dp rather than a name, because that is the fact that
 * distinguishes them, it is measured off the phone rather than chosen, and it
 * is the thing a reviewer of a responsive layout is actually asking about.
 * `inner` and `cover` would be Samsung's vocabulary for one handset, and the
 * phone does not publish either word: it names its folded states, not its
 * panels.
 */
export type DeviceSide = `device-${number}dp`;

/**
 * Which of the three things being compared a picture came from.
 *
 * `proto` is the design system's own prototype and `app` is the app in a
 * browser; both are drawn at the frame above, at one pixel per CSS pixel. A
 * `device-<n>dp` is the app on a real phone screen `n` density-independent
 * pixels wide, at that screen's own density. They are separate labels because
 * they answer different questions and a run needs all of them.
 */
export type Side = 'proto' | 'app' | DeviceSide;

/**
 * The side label for one of a phone's screens.
 *
 * @param widthDp - The screen's width in density-independent pixels.
 * @returns The label its pictures are filed under.
 */
export function deviceSide(widthDp: number): DeviceSide {
  return `device-${String(Math.round(widthDp)) as `${number}`}dp`;
}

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
 * One rule, used by all three sides, so a reviewer can put two pictures side by
 * side by swapping one word in the name.
 *
 * @param surface - The surface name.
 * @param theme - The palette it was drawn in.
 * @param side - Which of the three it came from.
 * @returns The file name, without a directory.
 */
export function captureFileName(surface: string, theme: Theme, side: Side): string {
  return `${surface}.${theme}.${side}.png`;
}
