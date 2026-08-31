import { color } from '@trellis/design-tokens';

import { type Theme } from './device.js';

/**
 * What palette the running app is really drawing in, as a colour a page can be
 * asked for.
 *
 * The browser route photographs a surface in both palettes from one visit, so
 * something has to prove the second palette arrived. Two pictures of one palette
 * filed under two names is the failure this harness exists to refuse, and a
 * switch that silently did nothing would produce exactly that.
 *
 * The app's own frame is what is asked. `APP_FRAME_ID` in `apps/app/src/app.tsx`
 * is the one view drawn on every surface there is, above the session and inside
 * the palette, and it is filled with `bg.canvas`.
 */

/**
 * How that frame is found on the page.
 *
 * react-native-web writes `testID` out as `data-testid`, which is the one handle
 * a React Native view has on the web.
 */
export const APP_FRAME_SELECTOR = '[data-testid="app-frame"]';

/** Where each channel of a `#rrggbb` starts. */
const CHANNEL_STARTS = [1, 3, 5] as const;

/** How many characters a channel is written in. */
const CHANNEL_CHARS = 2;

/** The base a hex colour is written in. */
const HEX = 16;

/**
 * A palette's canvas, in the words `getComputedStyle` answers in.
 *
 * Read off the token document rather than written down, so a palette whose
 * canvas moves in the design system moves here with it.
 *
 * @param theme - The palette.
 * @returns Its canvas colour as `rgb(r, g, b)`, which is Chrome's own spelling.
 */
export function canvasColour(theme: Theme): string {
  const hex = color('bg.canvas', theme);
  const channels = CHANNEL_STARTS.map((at) =>
    Number.parseInt(hex.slice(at, at + CHANNEL_CHARS), HEX),
  );
  return `rgb(${channels.join(', ')})`;
}

/**
 * The page-side function that answers what the app's frame is filled with.
 *
 * @returns The source of a function returning that colour, or a sentence saying
 *          the app has drawn no frame at all.
 */
export function frameColourSource(): string {
  return `() => {
    const frame = document.querySelector(${JSON.stringify(APP_FRAME_SELECTOR)});
    return frame === null ? 'the app has drawn no frame' : getComputedStyle(frame).backgroundColor;
  }`;
}
