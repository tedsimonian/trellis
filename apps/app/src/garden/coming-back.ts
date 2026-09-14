import { type CalendarDay, type GardenSpace, wasRestedWhileAway } from '@trellis/domain';

import {
  I_STOPPED_WHILE_YOU_WERE_AWAY,
  NO_LEAVE_IT_RESTING,
  ONLY_YOU_KNOW_WHAT_IS_OUT_THERE,
  pickItUpLine,
  WHATEVER_YOU_SAY_NOTHING_MOVES,
  YES_PICK_IT_UP,
} from './copy';
import type { RestAnswer, RestingScreen } from './resting';

export interface ComingBack {
  readonly spaceId: string;
  readonly spaceName: string;
  readonly since: CalendarDay;
}

export function comingBackQuestion(spaces: readonly GardenSpace[]): ComingBack | null {
  for (const space of spaces) {
    const since = space.resting_since;
    if (since === undefined || !wasRestedWhileAway(space)) continue;
    return { spaceId: space.id, spaceName: space.name, since };
  }
  return null;
}

export function comingBackScreen(question: ComingBack): RestingScreen {
  return {
    question: pickItUpLine(question.spaceName),
    body: I_STOPPED_WHILE_YOU_WERE_AWAY,
    reason: ONLY_YOU_KNOW_WHAT_IS_OUT_THERE,
    choices: [
      { answer: 'tend', label: YES_PICK_IT_UP },
      { answer: 'rest', label: NO_LEAVE_IT_RESTING },
    ],
    promise: WHATEVER_YOU_SAY_NOTHING_MOVES,
    standing: null,
  };
}

export function restingAfterComingBack(
  question: ComingBack,
  answer: RestAnswer,
): CalendarDay | null {
  return answer === 'rest' ? question.since : null;
}
