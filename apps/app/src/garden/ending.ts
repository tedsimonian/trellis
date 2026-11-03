import {
  fullForLine,
  nowhereToPutAnyLine,
  nowhereToPutHeading,
  nowhereToPutSomeLine,
} from './copy';
import {
  ADDING_THIS_SPACE,
  ADD_THIS_SPACE,
  COULD_NOT_ADD_THIS_SPACE,
  COULD_NOT_PLANT_THAT,
  COULD_NOT_PLANT_YOUR_GARDEN,
  PLANTING_IT,
  PICK_A_PLANT,
  PLANTING_YOUR_GARDEN,
  PLANT_NONE_OF_THESE,
  PLANT_NOTHING_YET,
  START_GROWING,
  pickedAnd,
  plantLabel,
} from './setup/onboarding-copy';
import type { FailureHue } from '../message/statements';
import type { FlowKind } from '../model/steps';
import type { Phase } from './setup/use-onboarding';

export type EndingKind = FlowKind | 'a-plant-here';

export interface EndingState {
  readonly kind: EndingKind;
  readonly picks: number;
  readonly phase: Phase;
  readonly cannotPlace?: readonly string[];
  readonly full?: readonly string[];
  readonly answered?: boolean;
}

export interface EndingProblem {
  readonly heading: string;
  readonly sentence: string;
  readonly hue: FailureHue;
  readonly standing: boolean;
}

export interface EndingControl {
  readonly label: string;
  readonly hint: string | null;
  readonly working: boolean;
  readonly disabled: boolean;
  readonly problem: EndingProblem | null;
}

function labelFor(state: EndingState, working: boolean): string {
  if (state.kind === 'another-space') return working ? ADDING_THIS_SPACE : ADD_THIS_SPACE;
  return working ? workingLabel(state.kind) : plantableLabel(state);
}

function workingLabel(kind: EndingKind): string {
  return kind === 'a-plant-here' ? PLANTING_IT : PLANTING_YOUR_GARDEN;
}

function plantableLabel(state: EndingState): string {
  const going = plantableIn(state);
  if (going > 0) {
    return state.kind === 'first-garden'
      ? START_GROWING
      : pickedAnd(state.picks, plantLabel(going));
  }
  return state.picks === 0 ? nothingPickedLabel(state.kind) : PLANT_NONE_OF_THESE;
}

function nothingPickedLabel(kind: EndingKind): string {
  if (kind === 'first-garden') return START_GROWING;
  return kind === 'a-plant-here' ? PICK_A_PLANT : plantLabel(0);
}

function hintFor(state: EndingState): string | null {
  const nothingPicked = state.kind !== 'another-space' && state.picks === 0;
  return nothingPicked ? PLANT_NOTHING_YET : null;
}

function plantableIn(state: EndingState): number {
  return Math.max(0, state.picks - (state.cannotPlace ?? []).length);
}

function problemFor(state: EndingState): EndingProblem | null {
  if (state.phase.kind === 'failed') {
    return {
      heading: FAILED_HEADING[state.kind],
      sentence: state.phase.message,
      hue: 'late',
      standing: false,
    };
  }
  const cannot = state.cannotPlace ?? [];
  if (cannot.length === 0) return null;
  return {
    heading: nowhereToPutHeading(cannot.length),
    sentence: cannotPlaceLine(state, cannot),
    hue: 'rest',
    standing: true,
  };
}

function cannotPlaceLine(state: EndingState, cannot: readonly string[]): string {
  const full = state.full ?? [];
  const unsuited = cannot.filter((name) => !full.includes(name));
  const anythingGoing = plantableIn(state) > 0;
  const unsuitedLine =
    unsuited.length === 0
      ? []
      : [anythingGoing ? nowhereToPutSomeLine(unsuited) : nowhereToPutAnyLine(unsuited)];
  const fullLine = full.length === 0 ? [] : [fullForLine(full)];
  return [...unsuitedLine, ...fullLine].join(' ');
}

const FAILED_HEADING: Readonly<Record<EndingKind, string>> = {
  'first-garden': COULD_NOT_PLANT_YOUR_GARDEN,
  'another-space': COULD_NOT_ADD_THIS_SPACE,
  'a-plant-here': COULD_NOT_PLANT_THAT,
};

export function endingControl(state: EndingState): EndingControl {
  const working = state.phase.kind === 'working';
  return {
    label: labelFor(state, working),
    hint: hintFor(state),
    working,
    disabled:
      state.answered === false || (state.kind !== 'another-space' && plantableIn(state) === 0),
    problem: problemFor(state),
  };
}
