import { clampToUnitInterval, type UnitInterval } from '@trellis/domain';

export type AmbientReading =
  | { readonly kind: 'illuminance'; readonly lux: number }
  | { readonly kind: 'brightness'; readonly fraction: UnitInterval }
  | { readonly kind: 'unavailable' };

export function ambientFromBrightness(automatic: boolean, fraction: number | null): AmbientReading {
  if (!automatic || fraction === null) return { kind: 'unavailable' };
  return { kind: 'brightness', fraction: clampToUnitInterval(fraction) };
}
