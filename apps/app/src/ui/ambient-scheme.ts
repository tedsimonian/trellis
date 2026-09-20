import { type ColorScheme } from '@trellis/design-tokens';

import { type AmbientReading } from '../device/ambient-reading';

import { type ThemeChoice } from './theme-choice';

export type AmbientOverride = 'light' | null;

const AUTO_LIGHT_ABOVE_LUX = 10000;

const DARK_PALETTE_CEILING_LUX = 12250;

const LIGHT_ABOVE_LUX = Math.min(AUTO_LIGHT_ABOVE_LUX, DARK_PALETTE_CEILING_LUX);

const DARK_BELOW_LUX = 3000;

const AUTO_LIGHT_ABOVE_BRIGHTNESS = 0.85;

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
