import {
  type CalendarDay,
  type Container,
  type GardenSpace,
  isContainerResting,
  isResting,
  wasRestedWhileAway,
  withContainerResting,
  withResting,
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
import type { RestOffer } from '../model/rest-offer';

export function restingRowValue(space: GardenSpace): string {
  return isResting(space) ? YES : NO;
}

export interface RestingBand {
  readonly line: string;
  readonly control: string;
}

export function restingBand(space: GardenSpace): RestingBand | null {
  const since = space.resting_since;
  if (since === undefined) return null;
  const line = wasRestedWhileAway(space) ? restedWhileAwayLine(since) : restingSinceLine(since);
  return { line, control: START_PLANNING_AGAIN };
}

export type RestAnswer = 'tend' | 'rest';

export interface RestChoice {
  readonly answer: RestAnswer;
  readonly label: string;
}

export interface RestingScreen {
  readonly question: string;
  readonly body: string;
  readonly reason: string | null;
  readonly choices: readonly [RestChoice, RestChoice];
  readonly promise: string;
  readonly standing: RestAnswer | null;
}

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

export function spaceAfterRestAnswer(
  space: GardenSpace,
  answer: RestAnswer,
  today: CalendarDay,
): GardenSpace {
  return withResting(space, answer === 'rest' ? today : null);
}

export function containerRestingRowValue(container: Container): string {
  return isContainerResting(container) ? YES : NO;
}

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

export function containerAfterRestAnswer(
  container: Container,
  answer: RestAnswer,
  today: CalendarDay,
): Container {
  return withContainerResting(container, answer === 'rest' ? today : null);
}
