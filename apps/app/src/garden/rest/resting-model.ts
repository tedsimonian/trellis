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

import { RESTING } from '../copy';
import {
  AM_I_PLANNING_FOR_THESE,
  AM_I_PLANNING_FOR_THIS_BED,
  GO_TO_SPACE_PAUSE_SETTING,
  IF_YOU_RESUME_I_WILL_ASK,
  NO_TASKS_WHILE_SPACE_PAUSED,
  NO_LET_IT_REST,
  NO_LET_THESE_REST,
  REST_IT_AND_I_WILL_STOP,
  REST_THESE_AND_I_WILL_STOP,
  restedWhileAwayLine,
  restingSinceLine,
  SHALL_I_RESUME_THIS_BED,
  START_PLANNING_AGAIN,
  THIS_WHOLE_SPACE_IS_PAUSED,
  TASKS_ON,
  YES_KEEP_IT_ON_MY_LIST,
  NO_LEAVE_IT_RESTING,
  YES_KEEP_THESE_ON_MY_LIST,
  YES_PICK_IT_UP,
  YOU_CAN_START_AGAIN,
} from './copy';

export function restingRowValue(space: GardenSpace): string {
  return isResting(space) ? RESTING : TASKS_ON;
}

export interface RestingCallout {
  readonly line: string;
  readonly control: string;
}

export function restingCallout(space: GardenSpace): RestingCallout | null {
  const since = space.resting_since;
  if (since === undefined) return null;
  const line = wasRestedWhileAway(space) ? restedWhileAwayLine(since) : restingSinceLine(since);
  return { line, control: START_PLANNING_AGAIN };
}

export type RestAnswer = 'tend' | 'rest';

export type ContainerRestAnswer = RestAnswer | 'space';

export interface RestChoice<Answer extends string = RestAnswer> {
  readonly answer: Answer;
  readonly label: string;
}

export interface RestingScreenModel<Answer extends string = RestAnswer> {
  readonly question: string;
  readonly body: string;
  readonly reason: string | null;
  readonly choices: readonly RestChoice<Answer>[];
  readonly promise: string | null;
  readonly standing: Answer | null;
}

const PAUSED_SPACE_SCREEN: RestingScreenModel = {
  question: SHALL_I_RESUME_THIS_BED,
  body: IF_YOU_RESUME_I_WILL_ASK,
  reason: null,
  choices: [
    { answer: 'tend', label: YES_PICK_IT_UP },
    { answer: 'rest', label: NO_LEAVE_IT_RESTING },
  ],
  promise: null,
  standing: 'rest',
};

const ACTIVE_SPACE_SCREEN: RestingScreenModel = {
  question: AM_I_PLANNING_FOR_THIS_BED,
  body: REST_IT_AND_I_WILL_STOP,
  reason: null,
  choices: [
    { answer: 'tend', label: YES_KEEP_IT_ON_MY_LIST },
    { answer: 'rest', label: NO_LET_IT_REST },
  ],
  promise: YOU_CAN_START_AGAIN,
  standing: 'tend',
};

export function restingScreenModel(space: GardenSpace): RestingScreenModel {
  return isResting(space) ? PAUSED_SPACE_SCREEN : ACTIVE_SPACE_SCREEN;
}

export function spaceAfterRestAnswer(
  space: GardenSpace,
  answer: RestAnswer,
  today: CalendarDay,
): GardenSpace {
  return withResting(space, answer === 'rest' ? today : null);
}

export function containerRestingRowValue(space: GardenSpace, container: Container): string {
  return isResting(space) || isContainerResting(container) ? RESTING : TASKS_ON;
}

export function containerRestingScreenModel(
  space: GardenSpace,
  container: Container,
): RestingScreenModel<ContainerRestAnswer> {
  if (isResting(space)) {
    return {
      question: THIS_WHOLE_SPACE_IS_PAUSED,
      body: NO_TASKS_WHILE_SPACE_PAUSED,
      reason: null,
      choices: [{ answer: 'space', label: GO_TO_SPACE_PAUSE_SETTING }],
      promise: null,
      standing: null,
    };
  }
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
