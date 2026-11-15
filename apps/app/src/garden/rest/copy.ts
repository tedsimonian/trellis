import { calendarDayAndShortMonth } from '../../model/calendar';
import { spaceInSentence } from '../../model/words';

export const TASKS_ON = 'On';

export function restingSinceLine(since: string): string {
  return `Paused since ${calendarDayAndShortMonth(since)}. No tasks for this space.`;
}

export function restedWhileAwayLine(since: string): string {
  return `I paused this space on ${calendarDayAndShortMonth(since)} while you were away. No tasks for it.`;
}

export const START_PLANNING_AGAIN = 'Resume tasks for this space';

export const SHALL_I_RESUME_THIS_BED = 'Resume tasks for this space?';

export const IF_YOU_RESUME_I_WILL_ASK =
  "If you resume, I'll ask what's still growing before I give you tasks again.";

export const AM_I_PLANNING_FOR_THIS_BED = 'Pause tasks for this space?';

export const REST_IT_AND_I_WILL_STOP = "If you pause it, I'll stop giving you tasks for it.";

export const YES_KEEP_IT_ON_MY_LIST = 'Keep tasks coming';

export const NO_LET_IT_REST = 'Pause tasks';

export const YOU_CAN_START_AGAIN =
  "You can resume any time. I'll ask what's still growing before I pick up again.";

export function shallIRestLine(spaceName: string): string {
  return `Pause ${spaceInSentence(spaceName)}?`;
}

export function jobsHandedOverLine(jobs: number, since: string): string {
  const day = calendarDayAndShortMonth(since);
  if (jobs === 1) return `You haven't answered its task since ${day}.`;
  return `You haven't answered its tasks since ${day}.`;
}

export const ONLY_YOU_KNOW_WHICH =
  "Maybe you're taking a break, or maybe you forgot. Either is fine.";

export const YES_LET_IT_REST = 'Yes, pause it';

export const NO_I_AM_STILL_TENDING = "No, I'm still looking after it";

export const RESTING_CHANGES_NOTHING =
  'Pausing only stops tasks. Your plants stay in the app, and you can resume any time.';

export const AM_I_PLANNING_FOR_THESE = 'Pause tasks for these plants?';

export const REST_THESE_AND_I_WILL_STOP =
  "If you pause them, I'll stop giving you tasks for their plants. Your time goes to the rest of your garden.";

export const YES_KEEP_THESE_ON_MY_LIST = 'Keep tasks coming';

export const NO_LET_THESE_REST = 'Pause tasks';

export const THIS_WHOLE_SPACE_IS_PAUSED = 'This whole space is paused';

export const NO_TASKS_WHILE_SPACE_PAUSED =
  "I'm not giving you tasks for any plants in a paused space. Resume the space to get them back.";

export const GO_TO_SPACE_PAUSE_SETTING = 'Go to space pause setting';

export function pickItUpLine(spaceName: string): string {
  return `Resume ${spaceName}?`;
}

export const I_STOPPED_WHILE_YOU_WERE_AWAY =
  'You were away for a whole season, so I paused this space.';

export const ONLY_YOU_KNOW_WHAT_IS_OUT_THERE = "Take a look at it. Only you know what's there now.";

export const YES_PICK_IT_UP = 'Yes, resume';

export const NO_LEAVE_IT_RESTING = 'No, keep it paused';
