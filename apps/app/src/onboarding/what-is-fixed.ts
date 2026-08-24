import {
  CARRIED_OVER_FROM_YOUR_ACCOUNT,
  EVERYTHING_ELSE_YOU_CAN_CHANGE,
  FIXED_ANSWERS,
  TELL_ME_WHERE_IT_WILL_BE,
  TELL_ME_WHERE_YOU_LIVE,
  THESE_THREE_STAY,
  THESE_YOU_CAN_CHANGE,
  THIS_ONE_STAYS,
  THREE_ANSWERS_I_WILL_HOLD_YOU_TO,
  WHAT_YOU_CAN_CHANGE_SENTENCE,
  YOU_MAKE_ANOTHER_BED,
} from './copy';
import type { FlowKind, OnboardingRoute } from './steps';

/**
 * What stays as a gardener sets it, said before they set it.
 *
 * The captain settled it on 24 August 2026 and `scenario-what-is-fixed.html`
 * draws it. Three answers about a garden space are set for the life of that
 * space, and the gardener is told so **before they answer them** rather than
 * finding out months later.
 *
 * It is told three times and each telling has a job the other two cannot do.
 * Here, before the first of the three is answered, so the answer is given
 * knowingly and there is nothing to undo because nothing has been decided. Then
 * one band on each of the three screens at the moment that answer is given,
 * because a statement made once at the top of a seven-step flow is a statement
 * four steps ago by the time it matters. Then on the space's own settings, which
 * is the telling a gardener reads when they come looking.
 *
 * **None of the three is a dead end, and every telling says so.** A bed
 * somewhere else, a bed under glass, a bed facing another way: each of those is
 * a new space and a gardener may have as many as they like. So the sentence that
 * closes the screen is not *you cannot change this*, it is where to go instead,
 * which is the same rule this system's failure card keeps before anything has
 * failed.
 *
 * **It is drawn on every bed, not once per gardener.** A gardener adding their
 * sixth bed reads it in a few seconds and presses on; a gardener who saw it in
 * April and is adding a bed in July has forgotten it, and the answer they are
 * about to give is the one that costs. If it proves to be real friction the
 * honest fix is to shorten the screen rather than to hide it.
 */

/** One of the three answers, as the screen states it. */
export interface FixedAnswer {
  /** What it is, which is the half in full ink. */
  readonly name: string;
  /** Why it is one of the three, which is the half in secondary ink. */
  readonly why: string;
}

/** The whole of the screen, in the order it is drawn. */
export interface WhatIsFixed {
  /** The heading. */
  readonly title: string;
  /** The sentence under it. */
  readonly body: string;
  /** The heading over the three. */
  readonly fixedHeading: string;
  /** The three, one to a line with its reason beside it. */
  readonly fixed: readonly FixedAnswer[];
  /** The heading over the rest. */
  readonly changeableHeading: string;
  /** The rest, run together in one sentence. */
  readonly changeable: string;
  /**
   * The line about the city, or null on the flow that asks for one.
   *
   * Drawn only where the answer is already given, which is the flow that adds a
   * bed to a garden the gardener already has.
   */
  readonly carried: string | null;
  /** The way out, which is what stops the screen reading as a refusal. */
  readonly wayOut: string;
  /** The control, which names the question behind it rather than acknowledging this one. */
  readonly control: string;
}

/**
 * The screen, for whichever flow is being walked.
 *
 * @param kind - Which flow.
 * @returns Everything on it.
 */
export function whatIsFixed(kind: FlowKind): WhatIsFixed {
  const carrying = kind === 'another-space';
  return {
    title: THREE_ANSWERS_I_WILL_HOLD_YOU_TO,
    body: EVERYTHING_ELSE_YOU_CAN_CHANGE,
    fixedHeading: THESE_THREE_STAY,
    fixed: FIXED_ANSWERS.map((answer) => ({ name: answer.name, why: answer.why })),
    changeableHeading: THESE_YOU_CAN_CHANGE,
    changeable: WHAT_YOU_CAN_CHANGE_SENTENCE,
    carried: carrying ? CARRIED_OVER_FROM_YOUR_ACCOUNT : null,
    wayOut: YOU_MAKE_ANOTHER_BED,
    control: carrying ? TELL_ME_WHERE_IT_WILL_BE : TELL_ME_WHERE_YOU_LIVE,
  };
}

/**
 * The screens that ask one of the three, which are the screens the band is on.
 *
 * `Live` is where the gardener lives, `Grow` is whether the bed is under cover,
 * and `Facing` is which way it faces. `Town` is on the list because it is the
 * other way into the same answer: a gardener who refused the location permission
 * types a town, and that answer is as fixed as the one the button gives.
 *
 * `Found` is deliberately not, because it states an answer already given rather
 * than asking for one, and the band belongs at the moment of the answer.
 */
const ASKS_A_FIXED_QUESTION: readonly OnboardingRoute[] = ['Live', 'Town', 'Grow', 'Facing'];

/**
 * The band on a screen, or null where the screen asks nothing that is fixed.
 *
 * The same twenty-nine characters on each of them, because three wordings would
 * read as three different rules. It is a fact about the answer being given, so
 * it is drawn in the hue this system uses for a fact rather than for a warning.
 *
 * It is deliberately absent from the four changeable questions: a band on every
 * screen is a band nobody reads, and a band saying *you can change this later*
 * is reassurance about a thing that was never at risk. The three are marked and
 * the rest are silent, which is what makes the mark mean something.
 *
 * On the flow that adds a bed the city is the account's and is not asked, so the
 * two location screens are never reached there and the band never shows on one.
 *
 * @param route - The screen being drawn.
 * @returns The sentence, or null.
 */
export function fixedQuestionLine(route: OnboardingRoute): string | null {
  return ASKS_A_FIXED_QUESTION.includes(route) ? THIS_ONE_STAYS : null;
}
