import type { Location as GardenLocation } from '@trellis/domain';

import type { Phase } from '../onboarding/use-onboarding';

import type { AccountCity } from './city';

/**
 * Changing the city a new bed is planned against, as a state machine.
 *
 * `screens-your-city.html` draws two screens and this walks between them: the
 * location question the product already asks, and the give-back that states
 * what a change would do before it is taken. Nothing else happens here, which
 * is the captain's decision of 24 August 2026 in code: no space row is read,
 * no season is re-derived, and no plan moves.
 *
 * It is a reducer for the reason setting up is one: back has to work, and the
 * answer is not taken until the last press. The pure half is here and
 * `use-change-city.ts` is the edge, which is the split every flow in this app
 * keeps.
 *
 * **The give-back holds a guarded cell.** A cell the archive answered with is a
 * measurement and a cell a season is planned against is a judgement about the
 * terrain; the guard runs where a cell is read, so it runs the moment the
 * finder answers rather than at the moment the gardener presses. What is
 * written down when they do press is what every screen would have stated.
 */

/** Which of the flow's three screens is up. */
export type ChangeCityStep = 'live' | 'town' | 'found';

/** Everything the flow's screens are drawn from. */
export interface ChangeCityState {
  readonly step: ChangeCityStep;
  readonly phase: Phase;
  /** What the gardener has typed into the town field. */
  readonly town: string;
  /** The places a typed name matched, where it matched more than one. */
  readonly matches: readonly GardenLocation[];
  /** The city they found, with its cell already guarded, or null. */
  readonly found: AccountCity | null;
}

/** The flow before anything has been asked. */
export const NO_CHANGE: ChangeCityState = {
  step: 'live',
  phase: { kind: 'asking' },
  town: '',
  matches: [],
  found: null,
};

/** Everything that moves the flow along. */
export type ChangeCityAction =
  | { readonly type: 'working' }
  | { readonly type: 'failed'; readonly message: string }
  | { readonly type: 'matches'; readonly matches: readonly GardenLocation[] }
  | { readonly type: 'found'; readonly city: AccountCity }
  | { readonly type: 'typeATown' }
  | { readonly type: 'setTown'; readonly town: string }
  | { readonly type: 'back' };

/**
 * Which screen a back press lands on, or null where it leaves the flow.
 *
 * The typed route goes back to the question that offered it, and the give-back
 * goes back to the same question rather than off the flow: a gardener looking at
 * a city they did not mean is asking to look again, and the quiet control beside
 * it is the one that leaves everything as it was.
 *
 * @param step - Which screen is up.
 * @returns The screen behind it, or null.
 */
export function backFromStep(step: ChangeCityStep): ChangeCityStep | null {
  return step === 'live' ? null : 'live';
}

/**
 * The flow after one thing happened.
 *
 * @param state - Where it stands.
 * @param action - What happened.
 * @returns Where it stands now.
 */
export function reduceChangeCity(
  state: ChangeCityState,
  action: ChangeCityAction,
): ChangeCityState {
  switch (action.type) {
    case 'working':
      return { ...state, phase: { kind: 'working' } };
    case 'failed':
      return { ...state, phase: { kind: 'failed', message: action.message } };
    case 'matches':
      return { ...state, phase: { kind: 'asking' }, matches: action.matches, step: 'town' };
    case 'found':
      // The matches go with the answer, so coming back to the question opens it
      // on the field rather than on a list the gardener has already chosen from.
      return {
        ...state,
        phase: { kind: 'asking' },
        matches: [],
        found: action.city,
        step: 'found',
      };
    case 'typeATown':
      return { ...state, phase: { kind: 'asking' }, step: 'town' };
    case 'setTown':
      return { ...state, town: action.town };
    case 'back': {
      const behind = backFromStep(state.step);
      return behind === null
        ? state
        : { ...state, phase: { kind: 'asking' }, step: behind, found: null };
    }
  }
}
