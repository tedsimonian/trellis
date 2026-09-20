import { clampToUnitInterval, type UnitInterval } from '@trellis/domain';

export type AmbientReading =
  | { readonly kind: 'illuminance'; readonly lux: number }
  | { readonly kind: 'brightness'; readonly fraction: UnitInterval }
  | { readonly kind: 'unavailable' };

// iOS publishes no ambient light sensor, so panel brightness stands in for one, and only while the phone is setting that brightness itself.
export function ambientFromBrightness(automatic: boolean, fraction: number | null): AmbientReading {
  if (!automatic || fraction === null) return { kind: 'unavailable' };
  return { kind: 'brightness', fraction: clampToUnitInterval(fraction) };
}
