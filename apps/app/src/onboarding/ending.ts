import {
  ADDING_THIS_SPACE,
  ADD_THIS_SPACE,
  COULD_NOT_ADD_THIS_SPACE,
  COULD_NOT_PLANT_THAT,
  COULD_NOT_PLANT_YOUR_GARDEN,
  PLANTING_IT,
  PLANTING_YOUR_GARDEN,
  PLANT_NOTHING_YET,
  plantLabel,
} from './copy';
import type { FlowKind } from './steps';
import type { Phase } from './use-onboarding';

/**
 * The control that ends a flow, and everything drawn around it.
 *
 * **Pressing it is the longest wait in the product.** It derives the gardener's
 * climate cell from the ERA5-Land archive, reads a forecast, and replays the
 * whole first season through the real engine on the device. Eight seconds in a
 * browser on a fast connection, and longer on a phone.
 *
 * Until 14 August 2026 the first flow's control said nothing for any of that and
 * nothing at all when it did not work: `finish` sets a working phase and then a
 * failed one, and the only screen reading either was step one. The captain
 * pressed it on a real phone and reported a button that does nothing. Both
 * halves are the design system's own rules, and both were already written down
 * before this: a control mid-act draws its working state and is never greyed
 * out, and a failure the app has to say is the ruled card above the control that
 * failed.
 *
 * One module for all three flows, because they end in three different acts
 * through one control and three copies of this would eventually disagree about
 * one of them. Adding a plant is the third, and it walks no steps at all:
 * `scenario-add-planting.html` asks one question, so it has a `finish` and a
 * shortlist and nothing else the two onboarding flows have.
 */

/**
 * Which act the control ends.
 *
 * The two flows `steps.ts` knows about, and adding one plant, which is not one
 * of them: it has no steps, no progress bar and no count, and it is drawn in the
 * bar of the screen it is pushed under rather than in the flow frame.
 */
export type EndingKind = FlowKind | 'a-plant-here';

/** Where a flow stands, as far as its last control is concerned. */
export interface EndingState {
  readonly kind: EndingKind;
  /** How many crops are ticked. */
  readonly picks: number;
  readonly phase: Phase;
}

/** The card above the control, where the flow did not finish. */
export interface EndingProblem {
  /** The agent's own statement, which names the act that did not happen. */
  readonly heading: string;
  /** Why, and what to do about it. */
  readonly sentence: string;
}

/** What the last control of a flow says, and what it is doing. */
export interface EndingControl {
  /** Its label, which is the act at rest and the state while it runs. */
  readonly label: string;
  /** True while the flow is writing, which the control draws and announces. */
  readonly working: boolean;
  /** True where it is shut, which is a different fact from being mid-act. */
  readonly disabled: boolean;
  /** The card above it, or null where nothing has gone wrong. */
  readonly problem: EndingProblem | null;
}

/**
 * What the control says.
 *
 * @param kind - Which flow is ending.
 * @param picks - How many crops are ticked.
 * @param working - Whether the flow is writing.
 * @returns The label.
 */
function labelFor(kind: EndingKind, picks: number, working: boolean): string {
  if (kind === 'another-space') return working ? ADDING_THIS_SPACE : ADD_THIS_SPACE;
  if (working) return kind === 'a-plant-here' ? PLANTING_IT : PLANTING_YOUR_GARDEN;
  return picks === 0 ? PLANT_NOTHING_YET : plantLabel(picks);
}

/**
 * The card above it, where there is one.
 *
 * @param kind - Which flow is ending.
 * @param phase - Where the flow stands.
 * @returns The problem, or null.
 */
function problemFor(kind: EndingKind, phase: Phase): EndingProblem | null {
  if (phase.kind !== 'failed') return null;
  return { heading: FAILED_HEADING[kind], sentence: phase.message };
}

/** What each of the three acts calls the thing that did not happen. */
const FAILED_HEADING: Readonly<Record<EndingKind, string>> = {
  'first-garden': COULD_NOT_PLANT_YOUR_GARDEN,
  'another-space': COULD_NOT_ADD_THIS_SPACE,
  'a-plant-here': COULD_NOT_PLANT_THAT,
};

/**
 * The whole of the control that ends a flow.
 *
 * @param state - Where the flow stands.
 * @returns What to draw.
 */
export function endingControl(state: EndingState): EndingControl {
  const working = state.phase.kind === 'working';
  const { picks } = state;
  return {
    label: labelFor(state.kind, picks, working),
    working,
    // Shut because nothing is ticked, which the naming step does not ask about.
    // Never because the flow is mid-act: the control draws that state instead.
    // Adding a plant is shut for the same reason a first garden is: the one
    // question it asks is the one the control acts on.
    disabled: state.kind !== 'another-space' && picks === 0,
    problem: problemFor(state.kind, state.phase),
  };
}
