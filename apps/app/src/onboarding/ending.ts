import {
  ADDING_THIS_SPACE,
  ADD_THIS_SPACE,
  COULD_NOT_ADD_THIS_SPACE,
  COULD_NOT_PLANT_YOUR_GARDEN,
  PLANTING_YOUR_GARDEN,
  PLANT_NOTHING_YET,
  plantLabel,
} from './copy';
import type { FlowKind } from './steps';
import type { OnboardingState, Phase } from './use-onboarding';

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
 * One module for both flows, because they end in two different acts through one
 * `finish` and two copies of this would eventually disagree about one of them.
 */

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
function labelFor(kind: FlowKind, picks: number, working: boolean): string {
  if (kind === 'another-space') return working ? ADDING_THIS_SPACE : ADD_THIS_SPACE;
  if (working) return PLANTING_YOUR_GARDEN;
  return picks === 0 ? PLANT_NOTHING_YET : plantLabel(picks);
}

/**
 * The card above it, where there is one.
 *
 * @param kind - Which flow is ending.
 * @param phase - Where the flow stands.
 * @returns The problem, or null.
 */
function problemFor(kind: FlowKind, phase: Phase): EndingProblem | null {
  if (phase.kind !== 'failed') return null;
  const heading = kind === 'another-space' ? COULD_NOT_ADD_THIS_SPACE : COULD_NOT_PLANT_YOUR_GARDEN;
  return { heading, sentence: phase.message };
}

/**
 * The whole of the control that ends a flow.
 *
 * @param state - Where the flow stands.
 * @returns What to draw.
 */
export function endingControl(state: OnboardingState): EndingControl {
  const working = state.phase.kind === 'working';
  const picks = state.answers.picks.length;
  return {
    label: labelFor(state.kind, picks, working),
    working,
    // Shut because nothing is ticked, which the naming step does not ask about.
    // Never because the flow is mid-act: the control draws that state instead.
    disabled: state.kind === 'first-garden' && picks === 0,
    problem: problemFor(state.kind, state.phase),
  };
}
