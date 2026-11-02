import type { Location as GardenLocation } from '@trellis/domain';

import type { PlacePhase } from './use-onboarding';

export interface PlaceQuestionState {
  readonly phase: PlacePhase;
  readonly town: string;
  readonly matches: readonly GardenLocation[];
  readonly unmatched: string | null;
}

export interface PlaceQuestionHandle {
  readonly state: PlaceQuestionState;
  readonly useMyLocation: () => void;
  readonly typeATown: () => void;
  readonly setTown: (town: string) => void;
  readonly findTown: () => void;
  readonly takeMatch: (place: GardenLocation) => void;
}

export function placeKey(place: GardenLocation): string {
  return `${place.label}-${String(place.latitude)}-${String(place.longitude)}`;
}
