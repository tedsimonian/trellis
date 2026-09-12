import { nowhereToPutAnyLine, nowhereToPutHeading, nowhereToPutSomeLine } from '../garden/copy';
import {
  ADDING_THIS_SPACE,
  ADD_THIS_SPACE,
  COULD_NOT_ADD_THIS_SPACE,
  COULD_NOT_PLANT_THAT,
  COULD_NOT_PLANT_YOUR_GARDEN,
  PLANTING_IT,
  PLANTING_YOUR_GARDEN,
  PLANT_NONE_OF_THESE,
  PLANT_NOTHING_YET,
  plantLabel,
} from './copy';
import type { FailureHue } from '../missing-answer';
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
  /**
   * The ticked crops this space has nowhere to put, in the gardener's own words.
   *
   * Empty on every ordinary run and absent from the two flows that walk steps:
   * setting up and adding a space each plant into the container they are
   * describing, so a tick there always has somewhere to go. Adding a plant to a
   * bed that already exists is the one flow that can be handed a tick the bed
   * cannot hold, because the escape route behind its shortlist draws exactly
   * those crops with the control that says yes anyway.
   *
   * Named here rather than after the press, because a tick that disappears with
   * nothing said is worse than a refusal: it is what the gardener chose. The
   * word on the control comes off this too, so a bed with somewhere to put one
   * of two ticks reads `Add plant` rather than promising both.
   */
  readonly cannotPlace?: readonly string[];
}

/** The card above the control, where the flow did not finish. */
export interface EndingProblem {
  /** The agent's own statement, which names the act that did not happen. */
  readonly heading: string;
  /** Why, and what to do about it. */
  readonly sentence: string;
  /**
   * Which rule the card is drawn with, which is the failure's rust by default.
   *
   * Slate where nothing has gone wrong, which is a bed that cannot hold what was
   * ticked: the product is stating a fact about the garden rather than reporting
   * something that did not work. It is the same axis `FailureCard` already takes
   * for the day moving on from a job.
   */
  readonly hue: FailureHue;
  /**
   * Whether the card stands rather than taking itself away.
   *
   * A press that did not work is a message: it is about the moment the gardener
   * has just made, the control under it is the retry, and the next thing they do
   * settles it either way. A bed that cannot hold what was ticked is not one.
   * That sentence is derived from the ticks rather than held anywhere, so a card
   * that left would leave a shut control, or a count shorter than the gardener's
   * own ticks, with nothing on the screen saying why, and nothing would ever put
   * it back while those same ticks stand. It is `crops.tsx`'s own reason for the
   * refusal that replaced a control, said at the foot of a flow instead of on a
   * row.
   *
   * A field of its own rather than a second reading of the hue, because the rule
   * a card is drawn in and whether it is let go of are two questions: they agree
   * on both of the answers this file has today, and a third could part them, at
   * which point reading one off the other would be wrong with nothing failing.
   */
  readonly standing: boolean;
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
 * @param state - Where the flow stands.
 * @param working - Whether the flow is writing.
 * @returns The label.
 */
function labelFor(state: EndingState, working: boolean): string {
  const { kind } = state;
  if (kind === 'another-space') return working ? ADDING_THIS_SPACE : ADD_THIS_SPACE;
  if (working) return kind === 'a-plant-here' ? PLANTING_IT : PLANTING_YOUR_GARDEN;
  const going = plantableIn(state);
  if (going > 0) return plantLabel(going);
  // Choosing nothing, and choosing only what the bed cannot hold, are two
  // different facts and the control says so. `PLANT_NOTHING_YET` asks for one to
  // be added, which is untrue of a gardener who has already added several.
  return state.picks === 0 ? PLANT_NOTHING_YET : PLANT_NONE_OF_THESE;
}

/** How many of the ticks this space really has somewhere to put. */
function plantableIn(state: EndingState): number {
  return Math.max(0, state.picks - (state.cannotPlace ?? []).length);
}

/**
 * The card above it, where there is one.
 *
 * @param state - Where the flow stands.
 * @returns The problem, or null.
 */
function problemFor(state: EndingState): EndingProblem | null {
  // The press the gardener just made outranks the standing fact about the bed,
  // because it is the newer of the two and it carries the retry. The bed's own
  // sentence comes back once the failure is cleared, which is the next tick or
  // the message leaving, whichever the gardener reaches first.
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
  const anythingGoing = plantableIn(state) > 0;
  return {
    heading: nowhereToPutHeading(cannot.length),
    sentence: anythingGoing ? nowhereToPutSomeLine(cannot) : nowhereToPutAnyLine(cannot),
    hue: 'rest',
    standing: true,
  };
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
  return {
    label: labelFor(state, working),
    working,
    // Shut because nothing would go in, which the naming step does not ask
    // about. Never because the flow is mid-act: the control draws that state
    // instead. Adding a plant is shut for the same reason a first garden is: the
    // one question it asks is the one the control acts on, and a bed with
    // nowhere to put any of the ticks answers it with nothing, so a press would
    // do nothing at all.
    disabled: state.kind !== 'another-space' && plantableIn(state) === 0,
    problem: problemFor(state),
  };
}
