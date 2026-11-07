import { required } from '@trellis/config';

export interface Place {
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
}

export function placeFromArguments(): Place {
  return {
    latitude: Number(required('latitude')),
    longitude: Number(required('longitude')),
    timezone: required('timezone'),
  };
}
