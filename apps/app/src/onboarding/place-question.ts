import type { Location as GardenLocation } from '@trellis/domain';

import type { Phase } from './use-onboarding';

/**
 * What a screen of the location question reads and presses.
 *
 * Two flows ask it. Setting up asks it as step one, and the gardener changing
 * the city a new bed is planned against asks the same question from the You
 * tab. `screens-your-city.html` settles that they are one question rather than
 * two: changing a city is "the location question this product already asks",
 * and "nothing about finding a city is drawn twice".
 *
 * So this is the narrow view of a flow that those screens need, and both flows
 * satisfy it. `onboarding/place-finder.ts` is the half behind it, which is the
 * four things outside the app; this is the half in front of it, which is what
 * a screen is drawn from.
 */
export interface PlaceQuestionState {
  /** What the flow is doing, which a screen draws instead of its question. */
  readonly phase: Phase;
  /** What the gardener has typed into the town field. */
  readonly town: string;
  /** The places a typed name matched, where it matched more than one. */
  readonly matches: readonly GardenLocation[];
}

/** A flow asking where the gardener is, as its own screens see it. */
export interface PlaceQuestionHandle {
  readonly state: PlaceQuestionState;
  /** Asks the phone where it is. */
  readonly useMyLocation: () => void;
  /** Goes to the typed route, which is a path of its own and never a fallback. */
  readonly typeATown: () => void;
  /** Holds what the gardener has typed so far. */
  readonly setTown: (town: string) => void;
  /** Looks up what they typed. */
  readonly findTown: () => void;
  /** Takes one of the places a typed name matched. */
  readonly takeMatch: (place: GardenLocation) => void;
}
