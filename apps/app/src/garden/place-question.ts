import type { Location as GardenLocation } from '@trellis/domain';

import type { Phase } from './use-onboarding';

export interface PlaceQuestionState {
  readonly phase: Phase;
  readonly town: string;
  readonly matches: readonly GardenLocation[];
}

export interface PlaceQuestionHandle {
  readonly state: PlaceQuestionState;
  readonly useMyLocation: () => void;
  readonly typeATown: () => void;
  readonly setTown: (town: string) => void;
  readonly findTown: () => void;
  readonly takeMatch: (place: GardenLocation) => void;
}
