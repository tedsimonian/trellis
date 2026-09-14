import { type ColorScheme } from '@trellis/design-tokens';

import { type ThemeChoice } from './theme-choice';

/**
 * Which palette to draw in, given what the gardener chose and how much light is
 * falling on the phone.
 *
 * `foundations-dark-theme.html` states the policy in one line: theme in Trellis
 * is a condition, not a preference. A dark surface stops being legible in bright
 * light at a measured illuminance, so above that illuminance the app is light
 * whatever the setting says. Below it the setting decides.
 *
 * The whole rule is here, with no React and no native module in it, for the same
 * reason the day's decisions live in `day/`: the failure that matters happens on
 * a phone in a garden, and a rule that can only be exercised there is a rule
 * nobody checks.
 */

/**
 * What the app managed to learn about the light around it.
 *
 * Three kinds, because the two platforms answer differently and one of them
 * often cannot answer at all. `illuminance` is a real measurement, in lux, which
 * Android reports from its light sensor. `brightness` is the iOS proxy: a
 * fraction of full panel brightness, which means something about the ambient
 * light only while the phone is setting that brightness itself. `unavailable`
 * is every other case, and it is the common one.
 */
export type AmbientReading =
  | { readonly kind: 'illuminance'; readonly lux: number }
  | { readonly kind: 'brightness'; readonly fraction: number }
  | { readonly kind: 'unavailable' };

/**
 * Whether the light has taken the decision away from the setting.
 *
 * It only ever has one value, and that is deliberate. The ambient rule can force
 * the app light, because bright light is a thing a screen cannot argue with. It
 * can never force the app dark, because a dim room is not a reason to overrule
 * somebody who asked for light.
 */
export type AmbientOverride = 'light' | null;

/**
 * Where the design system chose to switch away from dark, in lux.
 *
 * A choice rather than a measurement, which is why the measurement below caps it.
 */
const AUTO_LIGHT_ABOVE_LUX = 10000;

/**
 * The illuminance at which the dark palette was measured to give out, in lux.
 *
 * Its weakest pair is rest ink on rest surface, which drops through the 1.8
 * contrast floor a status mark is held to at 12250 lux. A palette holds only as
 * far as its worst pair does.
 */
const DARK_PALETTE_CEILING_LUX = 12250;

/**
 * The illuminance above which the app must not be dark, in lux.
 *
 * Two numbers meet here and the lower of them wins: where the system chose to
 * switch, and where the dark palette was measured to give out. The choice
 * currently sits below the measurement, with margin, and this cap is what keeps
 * that true. The threshold can be moved down, and it cannot be moved above the
 * evidence.
 */
export const LIGHT_ABOVE_LUX = Math.min(AUTO_LIGHT_ABOVE_LUX, DARK_PALETTE_CEILING_LUX);

/**
 * The illuminance the app returns to dark below, in lux.
 *
 * Well under `LIGHT_ABOVE_LUX` on purpose. The gap is the whole point: stepping
 * under a tree changes the reading by more than the width of a single threshold,
 * and without the gap the interface would flip twice on one walk.
 */
export const DARK_BELOW_LUX = 3000;

/**
 * The share of full panel brightness above which iOS is taken to be fighting the
 * sun, from 0 to 1.
 */
const AUTO_LIGHT_ABOVE_BRIGHTNESS = 0.85;

/**
 * A reading built from the iOS brightness proxy.
 *
 * iOS publishes no ambient light sensor, so the design system infers from the
 * panel instead: with auto-brightness on, a system brightness this high means
 * the phone is fighting the sun. Both halves are required. A brightness a person
 * set by hand says nothing about the light in the garden, so a phone that cannot
 * say whether it is adjusting its own brightness has not made a reading at all.
 *
 * @param automatic - Whether the phone is setting its own brightness. Unknown
 *   counts as false, because a guess is what this exists to avoid.
 * @param fraction - Panel brightness from 0 to 1, or null when it could not be read.
 * @returns The reading, which is `unavailable` unless both halves answered.
 */
export function ambientFromBrightness(automatic: boolean, fraction: number | null): AmbientReading {
  if (!automatic || fraction === null) return { kind: 'unavailable' };
  return { kind: 'brightness', fraction };
}

/**
 * The override after one reading.
 *
 * An unavailable reading clears it. That is the load-bearing line in this file:
 * with nothing known about the light, there is no condition to enforce, so the
 * gardener's setting is the answer and nothing silently replaces it. It is what
 * happens on iOS today, every time, because the proxy above needs a fact iOS
 * does not publish.
 *
 * @param current - The override before this reading.
 * @param reading - What the app just learned about the light.
 * @returns The override to draw with.
 */
export function nextOverride(current: AmbientOverride, reading: AmbientReading): AmbientOverride {
  if (reading.kind === 'unavailable') return null;
  if (reading.kind === 'brightness') {
    // One threshold in both directions, because the design system states one
    // number for the proxy and no second one to come back below. The lux path
    // has its pair and gets its gap; inventing a second brightness figure here
    // would be inventing exactly the kind of number this product does not.
    return reading.fraction > AUTO_LIGHT_ABOVE_BRIGHTNESS ? 'light' : null;
  }
  if (reading.lux > LIGHT_ABOVE_LUX) return 'light';
  if (reading.lux < DARK_BELOW_LUX) return null;
  return current;
}

/**
 * The palette to draw in.
 *
 * @param choice - What the gardener chose on the You tab.
 * @param systemScheme - What the phone's own appearance setting says.
 * @param override - Whatever the light has forced, if anything.
 * @returns The palette every surface reads its colours from.
 */
export function resolveScheme(
  choice: ThemeChoice,
  systemScheme: ColorScheme,
  override: AmbientOverride,
): ColorScheme {
  if (override !== null) return override;
  return choice === 'system' ? systemScheme : choice;
}
