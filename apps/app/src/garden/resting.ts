import {
  isContainerResting,
  isResting,
  wasRestedWhileAway,
  withContainerResting,
  withResting,
  type Container,
  type GardenSpace,
} from '@trellis/domain';

import {
  AM_I_PLANNING_FOR_THESE,
  AM_I_PLANNING_FOR_THIS_BED,
  jobsHandedOverLine,
  NO,
  NO_I_AM_STILL_TENDING,
  NO_LET_IT_REST,
  NO_LET_THESE_REST,
  ONLY_YOU_KNOW_WHICH,
  REST_IT_AND_I_WILL_STOP,
  REST_THESE_AND_I_WILL_STOP,
  restedWhileAwayLine,
  RESTING_CHANGES_NOTHING,
  restingSinceLine,
  START_PLANNING_AGAIN,
  shallIRestLine,
  YES,
  YES_KEEP_IT_ON_MY_LIST,
  YES_KEEP_THESE_ON_MY_LIST,
  YES_LET_IT_REST,
  YOU_CAN_START_AGAIN,
} from './copy';
import type { RestOffer } from './offer-to-rest';

/**
 * A bed at rest, and the screen that asks about one.
 *
 * The captain settled it on 24 August 2026: a gardener can rest a garden space,
 * and a resting space generates nothing and spends none of the week. It is not
 * archiving, it is not deleting and it is not hiding. The bed is still there,
 * the plants in it are still there, the diary still holds everything that
 * happened in it, and the only thing that stops is the product asking anything
 * of it.
 *
 * **It takes no confirmation.** `component-confirm-destructive.html` names four
 * callers and this is deliberately not one of them: a screen that asks *are you
 * sure* about something reversible teaches a gardener to press through the ones
 * that are not. So the whole of the answer is the two choices below, and one
 * press on the same row undoes it.
 *
 * `garden-paused-space.html` draws all of it, and `scenario-offer-to-pause.html`
 * draws the one variant of this screen the product opens by itself.
 */

/**
 * What the settings row named `Resting` states about a bed.
 *
 * Yes and no, which is what a row named for the state it reports can say. It
 * answered `Resting` and `Being tended` until 6 September 2026, when the name
 * moved onto the row and the answer moved beside it.
 *
 * @param space - The space.
 * @returns What the row states.
 */
export function restingRowValue(space: GardenSpace): string {
  return isResting(space) ? YES : NO;
}

/** The band at the top of a resting bed, and the one control on it. */
export interface RestingBand {
  /** What the band says, which names the day and then what it means. */
  readonly line: string;
  /**
   * The control under it, which stands where the jobs would have been.
   *
   * It is the outlined one rather than the filled one: starting a bed again is a
   * way out of a state rather than the thing the screen is for, and this product
   * draws no screen with two filled controls on it.
   */
  readonly control: string;
}

/**
 * The band at the top of a resting bed, or null while it is being tended.
 *
 * **Which of the two sentences it draws is read off who rested the bed**, which
 * is the captain's condition of 25 August 2026: a rest the product chose is not
 * the same as a rest the gardener chose, and the gardener has to be able to
 * tell. `wasRestedWhileAway` is the one reading of that, and the control is the
 * same either way, because starting a bed again is the same act whoever put it
 * down.
 *
 * @param space - The space.
 * @returns The band, or null.
 */
export function restingBand(space: GardenSpace): RestingBand | null {
  const since = space.resting_since;
  if (since === undefined) return null;
  const line = wasRestedWhileAway(space) ? restedWhileAwayLine(since) : restingSinceLine(since);
  return { line, control: START_PLANNING_AGAIN };
}

/** What one answer on the resting screen means. */
export type RestAnswer = 'tend' | 'rest';

/** One of the two answers, as the screen draws it. */
export interface RestChoice {
  /** What pressing it means. */
  readonly answer: RestAnswer;
  /** The words on it. */
  readonly label: string;
}

/** The whole of the resting screen, in the order it is drawn. */
export interface RestingScreen {
  /** The question. */
  readonly question: string;
  /**
   * The line under it.
   *
   * What resting does, where the gardener asked; what the product has to show
   * for itself, where the product asked. It is one slot rather than two because
   * only one of the two sentences is ever true of a given opening, and a screen
   * carrying both would say why it is asking and what the answer means in the
   * wrong order.
   */
  readonly body: string;
  /** Why the product is asking rather than deciding, or null where it did not ask. */
  readonly reason: string | null;
  /** The two answers, in the order they are drawn. */
  readonly choices: readonly [RestChoice, RestChoice];
  /** The line under them, which is what makes resting safe to try. */
  readonly promise: string;
  /** Which answer the bed already stands on, or null where it has not been asked. */
  readonly standing: RestAnswer | null;
}

/**
 * The screen the settings row opens.
 *
 * Two answers with the standing one marked, in the shape every two-answer
 * question in this product takes. There is no switch on any surface of this app.
 *
 * @param space - The space being asked about.
 * @returns The screen.
 */
export function restingScreen(space: GardenSpace): RestingScreen {
  return {
    question: AM_I_PLANNING_FOR_THIS_BED,
    body: REST_IT_AND_I_WILL_STOP,
    reason: null,
    choices: [
      { answer: 'tend', label: YES_KEEP_IT_ON_MY_LIST },
      { answer: 'rest', label: NO_LET_IT_REST },
    ],
    promise: YOU_CAN_START_AGAIN,
    standing: isResting(space) ? 'rest' : 'tend',
  };
}

/**
 * The same screen with the offer's own two sentences in front of it.
 *
 * The product opened this one itself, so it says which bed and what it has to go
 * on, and then says outright that it cannot tell the two readings apart. Neither
 * answer is marked, because the gardener has not answered anything yet: marking
 * one would be the product putting words in their mouth on a screen it raised.
 *
 * The two answers are worded differently from the settings screen's, and the
 * card gives both: a gardener who opened the settings row is answering *am I
 * planning for this bed*, and a gardener reading this is answering *shall I rest
 * it*, so `Yes` means the opposite thing on the two screens and each set says
 * what it means rather than restating the question.
 *
 * @param offer - What the product can say about the bed.
 * @returns The screen.
 */
export function restOfferScreen(offer: RestOffer): RestingScreen {
  return {
    question: shallIRestLine(offer.spaceName),
    body: jobsHandedOverLine(offer.jobs, offer.since),
    reason: ONLY_YOU_KNOW_WHICH,
    choices: [
      { answer: 'rest', label: YES_LET_IT_REST },
      { answer: 'tend', label: NO_I_AM_STILL_TENDING },
    ],
    promise: RESTING_CHANGES_NOTHING,
    standing: null,
  };
}

/**
 * The same space with one answer folded into it.
 *
 * The day travels rather than the press, which is the rule every write on this
 * road keeps: the device states the settled day and a request that landed twice
 * costs nothing.
 *
 * @param space - The space.
 * @param answer - What the gardener said.
 * @param today - The day they said it, as `YYYY-MM-DD`.
 * @returns The space.
 */
export function spaceAfterRestAnswer(
  space: GardenSpace,
  answer: RestAnswer,
  today: string,
): GardenSpace {
  return withResting(space, answer === 'rest' ? today : null);
}

/* ---------------------------------------------------------------------------
 * One thing in a bed at rest
 * ------------------------------------------------------------------------ */

/**
 * The same act one level down, on one thing in a bed rather than on the bed.
 *
 * The captain settled it on 25 August 2026: a gardener with one bed of eight
 * containers who has finished with two of them had no way to say so at all, so
 * resting reaches a container as well as a space. It is the same one-way date on
 * the same kind of row answered by the same two choices, and `resolvePlantings`
 * in the engine is the one seam behind it: a plant standing in a resting
 * container proposes nothing, so it releases no work and spends none of the
 * week.
 *
 * **A bed whose every container is resting is not a resting bed.** Resting is
 * what somebody said, which is what lets a band name a day and what makes one
 * press undo it. Deriving the bed's own answer from its containers would leave a
 * band naming a day nobody chose, and it would break the one press that undoes a
 * rest: starting the bed again would leave every container in it still resting
 * and the bed still silent. The two fields stay apart and neither is read off
 * the other; see `0044_resting_one_container_and_coming_back.sql`.
 */

/**
 * What the container's settings row named `Resting` states about a group.
 *
 * The bed's own two words, because neither of them says anything about a bed.
 *
 * @param container - The container.
 * @returns What the row states.
 */
export function containerRestingRowValue(container: Container): string {
  return isContainerResting(container) ? YES : NO;
}

/**
 * The screen that row opens.
 *
 * The same shape as the bed's, in the same drawing, with the standing answer
 * marked: this is the gardener opening a settings row rather than the product
 * raising a question, so there is always an answer standing.
 *
 * @param container - The container being asked about.
 * @returns The screen.
 */
export function containerRestingScreen(container: Container): RestingScreen {
  return {
    question: AM_I_PLANNING_FOR_THESE,
    body: REST_THESE_AND_I_WILL_STOP,
    reason: null,
    choices: [
      { answer: 'tend', label: YES_KEEP_THESE_ON_MY_LIST },
      { answer: 'rest', label: NO_LET_THESE_REST },
    ],
    promise: YOU_CAN_START_AGAIN,
    standing: isContainerResting(container) ? 'rest' : 'tend',
  };
}

/**
 * The same container with one answer folded into it.
 *
 * The day travels rather than the press, exactly as it does for a bed.
 *
 * @param container - The container.
 * @param answer - What the gardener said.
 * @param today - The day they said it, as `YYYY-MM-DD`.
 * @returns The container.
 */
export function containerAfterRestAnswer(
  container: Container,
  answer: RestAnswer,
  today: string,
): Container {
  return withContainerResting(container, answer === 'rest' ? today : null);
}
