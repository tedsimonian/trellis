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
  NO_LET_IT_REST,
  NO_LET_THESE_REST,
  REST_IT_AND_I_WILL_STOP,
  REST_THESE_AND_I_WILL_STOP,
  RESTING,
  restedWhileAwayLine,
  restingSinceLine,
  START_PLANNING_AGAIN,
  TASKS_COMING,
  YES_KEEP_IT_ON_MY_LIST,
  YES_KEEP_THESE_ON_MY_LIST,
  YOU_CAN_START_AGAIN,
} from './copy';

export function restingRowValue(space: GardenSpace): string {
  return isResting(space) ? RESTING : TASKS_COMING;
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

export interface RestingScreenModel {
  readonly question: string;
  readonly body: string;
  readonly reason: string | null;
  readonly choices: readonly [RestChoice, RestChoice];
  readonly promise: string;
  readonly standing: RestAnswer | null;
}

export function restingScreen(space: GardenSpace): RestingScreenModel {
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

export function spaceAfterRestAnswer(
  space: GardenSpace,
  answer: RestAnswer,
  today: CalendarDay,
): GardenSpace {
  return withResting(space, answer === 'rest' ? today : null);
}

export function containerRestingRowValue(space: GardenSpace, container: Container): string {
  return isResting(space) || isContainerResting(container) ? RESTING : TASKS_COMING;
}

export function containerRestingScreen(container: Container): RestingScreenModel {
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
