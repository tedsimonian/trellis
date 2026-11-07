import { requiredFlag } from '@trellis/config';

export interface Place {
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
}

export const PLACE_OPTIONS = {
  latitude: { type: 'string' },
  longitude: { type: 'string' },
  timezone: { type: 'string' },
} as const;

export interface PlaceFlags {
  readonly latitude?: string | undefined;
  readonly longitude?: string | undefined;
  readonly timezone?: string | undefined;
}

export function placeFromFlags(flags: PlaceFlags): Place {
  return {
    latitude: Number(requiredFlag('latitude', flags.latitude)),
    longitude: Number(requiredFlag('longitude', flags.longitude)),
    timezone: requiredFlag('timezone', flags.timezone),
  };
}
