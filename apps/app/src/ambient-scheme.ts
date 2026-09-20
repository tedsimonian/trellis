import { clampToUnitInterval, type UnitInterval } from '@trellis/domain';
import { type ColorScheme } from '@trellis/design-tokens';

import { type ThemeChoice } from './ui/theme-choice';

export type AmbientReading =
  | { readonly kind: 'illuminance'; readonly lux: number }
  | { readonly kind: 'brightness'; readonly fraction: UnitInterval }
  | { readonly kind: 'unavailable' };

export type AmbientOverride = 'light' | null;

const AUTO_LIGHT_ABOVE_LUX = 10000;

const DARK_PALETTE_CEILING_LUX = 12250;

const LIGHT_ABOVE_LUX = Math.min(AUTO_LIGHT_ABOVE_LUX, DARK_PALETTE_CEILING_LUX);

const DARK_BELOW_LUX = 3000;

const AUTO_LIGHT_ABOVE_BRIGHTNESS = 0.85;

// iOS publishes no ambient light sensor, so panel brightness stands in for one, and only while the phone is setting that brightness itself.
export function ambientFromBrightness(automatic: boolean, fraction: number | null): AmbientReading {
  if (!automatic || fraction === null) return { kind: 'unavailable' };
  return { kind: 'brightness', fraction: clampToUnitInterval(fraction) };
}

export function nextOverride(current: AmbientOverride, reading: AmbientReading): AmbientOverride {
  if (reading.kind === 'unavailable') return null;
  if (reading.kind === 'brightness') {
    return reading.fraction > AUTO_LIGHT_ABOVE_BRIGHTNESS ? 'light' : null;
  }
  if (reading.lux > LIGHT_ABOVE_LUX) return 'light';
  if (reading.lux < DARK_BELOW_LUX) return null;
  return current;
}

export function resolveScheme(
  choice: ThemeChoice,
  systemScheme: ColorScheme,
  override: AmbientOverride,
): ColorScheme {
  if (override !== null) return override;
  return choice === 'system' ? systemScheme : choice;
}
