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
 * the 412 by 812 below. That is not a rounding difference. 707dp is past
 * Android's own compact width class, which every phone layout in this app is
 * drawn for, and it is the leading candidate for the report that the app looks
 * nothing like the prototype. The captain's answer, taken the same day, is that
 * the product becomes responsive across the whole range rather than being
 * capped at one width, so both screens are now something the harness has to be
 * able to photograph rather than an awkwardness to work around.
 *
 * So the figures below are the width the design system draws today rather than
 * the only width the product will have. Width is an axis of the comparison
 * alongside the palette, and the naming rule below carries it, so a run judges
 * every width it finds rather than the one it was written for.
 */

/**
 * The one width the design system draws, in CSS pixels. `ds-shared.css`,
 * `.phone`.
 *
 * The width the prototype is drawn at and the width every capture is taken at
 * today, and no longer the only width the product will have: the captain settled
 * on 2026-08-14 that Trellis is fully responsive across screen widths, drawn on
 * purpose at each of them. So this is the default a capture and a comparison
 * take, and never an assumption either of them makes. The tiers themselves are
 * a design decision that has not been made, so none is named here.
 */
export const DEVICE_WIDTH = 412;

/**
 * The prototype's screen height in CSS pixels. `ds-shared.css`, `.screen.tall`.
 *
 * The tall variant of the class, not the plain one. This read 760, which is
 * `.screen` on its own, until 2026-08-16: the note control made every day about
 * 49dp taller, the design system moved its own drawn phone to the tall variant
 * to hold it, and the prototype followed on the captain's answer of that date,
 * key `proto-day-height`. The two have to move together, because a screen
 * drawn at 812 inside a viewport of 760 is a photograph with its bottom 52
 * rows cut off that the harness would report as a success.
 */
export const DEVICE_HEIGHT = 812;

/**
 * The strip the design system reserves at the head of every screen, in pixels.
 *
 * `.statusbar` in `ds-shared.css`. Both sides draw it and neither draws
 * anything in it: `STRIP_CHROME` in `prototype.ts` empties the prototype's
 * clock and glyphs, the app has never drawn any, and `safe-area.harness.tsx`
 * hands the app the same figure so its first row of content starts where the
 * drawing's does.
 */
export const STATUS_BAR_STRIP = 34;

/**
 * The strip the design system reserves at the foot of every screen, in pixels.
 *
 * `.homebar` in `ds-shared.css`, which draws the gesture-navigation pill. The
 * head strip's opposite number in every way that matters here: both sides
 * reserve it, neither draws content in it, `STRIP_CHROME` in `prototype.ts`
 * empties the prototype's pill, and `safe-area.harness.tsx` hands the app the
 * same 24 so its last row of content stops where the drawing's does.
 *
 * So it is the seam a screen with no tab bar has at its foot, in the way
 * `TAB_BAR_TOP` in `divergences.ts` is the seam a tabbed screen has, and an
 * entry whose band runs to `DEVICE_HEIGHT` is excusing this strip along with
 * whatever it meant to excuse.
 */
export const HOME_BAR_STRIP = 24;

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
 * evidence and buy nothing.** Neither of the captain's screens is 412 by 812dp,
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

/**
 * A rectangle a browser capture is taken in.
 *
 * Both figures, because the second one is not derivable from the first: a
 * panel rotated is a different height as well as a different width, and the
 * captain's unfolded phone in landscape is 823 by 707 rather than 823 by
 * anything this file could work out.
 */
export interface Frame {
  /** The width in CSS pixels. */
  readonly width: number;
  /** The height in CSS pixels. */
  readonly height: number;
}

/**
 * The frame the design system draws, which is what a capture takes unless it
 * is told otherwise.
 */
export const DRAWN_FRAME: Frame = { width: DEVICE_WIDTH, height: DEVICE_HEIGHT };

/**
 * How a frame is written on the command line: `412x812`, or `412` on its own
 * where the drawn height is wanted.
 *
 * Zero is refused by the pattern rather than by a guard after it, because a
 * viewport of no height is not a frame anybody meant to ask for.
 */
const FRAME_TEXT = /^(?<width>[1-9]\d*)(?:x(?<height>[1-9]\d*))?$/u;

/**
 * Reads a frame off the command line.
 *
 * @param text - What was written after the flag.
 * @returns The rectangle.
 * @throws {Error} When it is not a frame.
 */
export function frameFrom(text: string): Frame {
  const found: Partial<Record<'width' | 'height', string>> =
    FRAME_TEXT.exec(text.trim())?.groups ?? {};
  const { width, height } = found;
  if (width === undefined) {
    throw new Error(`A capture frame is written 412 or 823x707, not ${text}.`);
  }
  return { width: Number(width), height: height === undefined ? DEVICE_HEIGHT : Number(height) };
}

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
 * Which of the things being compared a picture came from.
 *
 * `cards` is a specimen out of the design system's own cards, `app` is the app
 * in a browser, and `proto` is the retired prototype; all three are drawn at
 * the frame above, at one pixel per CSS pixel. A `device-<n>dp` is the app on a
 * real phone screen `n` density-independent pixels wide, at that screen's own
 * density. They are separate labels because they answer different questions and
 * a run needs all of them.
 */
export type Side = 'proto' | 'app' | 'cards' | DeviceSide;

/**
 * The sides a comparison reads.
 *
 * Every one of them is drawn in a browser at a width that was asked for, which
 * is what makes two of them layable on top of each other without either being
 * scaled. A `device-<n>dp` picture is none of them: it is a real panel at its
 * own density and its own width, so it is evidence rather than one half of a
 * pair, and the reader below answers nothing for one.
 */
export type BrowserSide = 'proto' | 'app' | 'cards';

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
 * What separates a surface from the width it was captured at.
 *
 * Only written where the width is not the one the design system draws, so the
 * ordinary name stays the short one and a departure says so in its own name.
 */
const AT_WIDTH = '@';

/**
 * The file a capture is written to.
 *
 * One rule, used by every side, so a reviewer can put two pictures side by
 * side by swapping one word in the name.
 *
 * The width is in the name only where it is not the drawn width. Width is an
 * axis of the comparison in the same way the palette is, and a picture taken at
 * another width has to be able to sit in the same directory as the drawn one
 * without either being mistaken for the other.
 *
 * @param surface - The surface name.
 * @param theme - The palette it was drawn in.
 * @param side - Which side it came from.
 * @param width - The width it was captured at, defaulting to the drawn one.
 * @returns The file name, without a directory.
 */
export function captureFileName(
  surface: string,
  theme: Theme,
  side: Side,
  width: number = DEVICE_WIDTH,
): string {
  return `${captureStem(surface, theme, side, width)}.png`;
}

/**
 * The file the words of a capture are written to.
 *
 * The same stem as the picture with another extension, so the two readings of
 * one surface sit beside each other in a directory and a pair is still one name
 * read out of two directories. `words.ts` says what is in it and why the
 * comparison needs it.
 *
 * @param surface - The surface name.
 * @param theme - The palette it was drawn in.
 * @param side - Which side it came from.
 * @param width - The width it was captured at, defaulting to the drawn one.
 * @returns The file name, without a directory.
 */
export function wordsFileName(
  surface: string,
  theme: Theme,
  side: Side,
  width: number = DEVICE_WIDTH,
): string {
  return `${captureStem(surface, theme, side, width)}.txt`;
}

/**
 * What a picture and the words beside it share in their names.
 *
 * @param surface - The surface name.
 * @param theme - The palette it was drawn in.
 * @param side - Which side it came from.
 * @param width - The width it was captured at.
 * @returns The name, without an extension and without a directory.
 */
function captureStem(surface: string, theme: Theme, side: Side, width: number): string {
  const at = width === DEVICE_WIDTH ? '' : `${AT_WIDTH}${width}`;
  return `${surface}${at}.${theme}.${side}`;
}

/** What a capture's file name says about it. */
export interface CaptureName {
  /** The surface name. */
  readonly surface: string;
  /** The width it was captured at. */
  readonly width: number;
  /** The palette it was drawn in. */
  readonly theme: Theme;
  /** Which of the browser sides it came from. */
  readonly side: BrowserSide;
}

/** The shape a capture's file name takes. */
const CAPTURE_NAME =
  /^(?<surface>[^.@]+)(?:@(?<width>\d+))?\.(?<theme>[^.]+)\.(?<side>proto|app|cards)\.png$/u;

/**
 * Reads a capture's file name back.
 *
 * Only the browser sides, deliberately. A phone picture is not one half of a
 * pair: it is taken at the panel's own width and density, so it has no
 * reference drawn at the same size to be laid over. Answering null for one is
 * what keeps a directory holding both kinds from being read as a comparison
 * with half its pictures missing.
 *
 * @param file - The file name, without a directory.
 * @returns What it says, or null when it is not one of the two.
 */
export function readCaptureFileName(file: string): CaptureName | null {
  const found = CAPTURE_NAME.exec(file)?.groups;
  if (found === undefined) return null;
  const { surface, width, theme, side } = found;
  if (surface === undefined || theme === undefined || side === undefined) return null;
  if (!isTheme(theme)) return null;
  return {
    surface,
    width: width === undefined ? DEVICE_WIDTH : Number(width),
    theme,
    side: side as BrowserSide,
  };
}
