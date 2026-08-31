import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { sunlightCeiling } from '@trellis/design-tokens/sunlight';

import { type BrightLightChoice } from './bright-light';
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
 * The illuminance above which the app must not be dark, in lux.
 *
 * Two numbers meet here and the lower of them wins. `theme.autoLightAboveLux` is
 * where the design system chose to switch. `sunlightCeiling.dark.lux` is where
 * the dark palette was measured to give out, which is its weakest pair dropping
 * through the floor its role is held to. The system's own choice currently sits
 * below the measurement, with margin, and this cap is what keeps that true: the
 * threshold can be moved down in the design system, and it cannot be moved above
 * the evidence.
 */
export const LIGHT_ABOVE_LUX = Math.min(tokens.theme.autoLightAboveLux, sunlightCeiling.dark.lux);

/**
 * The illuminance the app returns to dark below, in lux.
 *
 * Well under `LIGHT_ABOVE_LUX` on purpose. The gap is the whole point: stepping
 * under a tree changes the reading by more than the width of a single threshold,
 * and without the gap the interface would flip twice on one walk.
 */
export const DARK_BELOW_LUX = tokens.theme.autoDarkBelowLux;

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
    return reading.fraction > tokens.theme.autoLightAboveBrightness ? 'light' : null;
  }
  if (reading.lux > LIGHT_ABOVE_LUX) return 'light';
  if (reading.lux < DARK_BELOW_LUX) return null;
  return current;
}

/**
 * The override, after the gardener has had their say about it.
 *
 * `foundations-dark-theme.html` draws the bright-light row and gives it two
 * answers, and this is the second one doing something: "Said no. The lux rule
 * stops running for this gardener, and the palette they asked for is the
 * palette they get."
 *
 * The reading itself is not stopped, and that is deliberate. `nextOverride`
 * above keeps following the light either way, so a gardener who moves the row
 * back to `Switches to light` is overruled by the light they are standing in
 * rather than by the light of whenever the sensor was last listened to. What
 * the answer gates is whether the override decides anything, which is what the
 * card means by the rule no longer running for them.
 *
 * @param brightLight - What the gardener said should happen in bright light.
 * @param override - Whatever the light has forced, if anything.
 * @returns The override to resolve with, which is nothing where they said no.
 */
export function allowedOverride(
  brightLight: BrightLightChoice,
  override: AmbientOverride,
): AmbientOverride {
  return brightLight === 'keeps_your_theme' ? null : override;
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
