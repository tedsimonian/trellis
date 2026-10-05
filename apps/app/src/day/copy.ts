import {
  type CalendarDay,
  type ForecastDay,
  formatMeasurement,
  GREENHOUSE_SUNNY_DAY_FRACTION,
  isFreezing,
  type TaskFamily,
  type UnitPreferences,
} from '@trellis/domain';
import { completionWordsFor } from '@trellis/task-engine';

import type { Away, AwayCheckIn, AwayLoss } from '../model/away';
import type { Answer } from '../model/job-answer';
import { dayAndMonth, monthName } from '../model/calendar';
import { andList, countWord } from '../model/words';

const DAYS_PER_WEEK = 7;

const WEEKS_FROM_DAYS = 14;

const RAIN_WORTH_NAMING_MM = 1;

// Force 2, light breeze, tops out at 6 knots, which is 11 km/h:
// https://weather.metoffice.gov.uk/guides/coast-and-sea/beaufort-scale
const STILL_UP_TO_KMH = 11;

const SKY_BRIGHT_FROM = GREENHOUSE_SUNNY_DAY_FRACTION;

const SKY_OVERCAST_BELOW = 0.125;

export function daysLeftSentence(days: number): string {
  if (days <= 0) return TODAY_IS_THE_LAST_DAY;
  if (days === 1) return TOMORROW_IS_THE_LAST_DAY;
  if (days >= WEEKS_FROM_DAYS) return `${String(Math.floor(days / DAYS_PER_WEEK))} weeks left`;
  return `${String(days)} days left`;
}

const TODAY_IS_THE_LAST_DAY = 'Today is the last day';
const TOMORROW_IS_THE_LAST_DAY = 'Tomorrow is the last day';

export function deadlineKicker(days: number, day: string, weather: string | null): string {
  if (weather !== null)
    return days <= 0 ? `${weather}, last day for it` : `${weather}, up to ${day}`;
  if (days <= 0) return TODAY_IS_THE_LAST_DAY;
  if (days === 1) return TOMORROW_IS_THE_LAST_DAY;
  if (days >= WEEKS_FROM_DAYS) {
    return `Any time within ${String(Math.floor(days / DAYS_PER_WEEK))} weeks`;
  }
  return `Any day up to ${day}`;
}

export function daysPastSentence(days: number): string {
  if (days <= 0) return LATE_AND_STILL_OPEN;
  const late = days === 1 ? '1 day late' : `${String(days)} days late`;
  return `${late}. ${YOU_CAN_STILL_DO_IT}`;
}

const YOU_CAN_STILL_DO_IT = 'You can still do it.';

const LATE_AND_STILL_OPEN = `Late. ${YOU_CAN_STILL_DO_IT}`;

const FROST_OPENING = 'Frost, a low around';

export interface WeatherLine {
  readonly sentence: string;
  readonly frost: boolean;
}

function windWord(speed: number | null): string | null {
  if (speed === null) return null;
  return speed <= STILL_UP_TO_KMH ? 'still' : null;
}

function skyWord(share: number | null): string | null {
  if (share === null) return null;
  if (share >= SKY_BRIGHT_FROM) return 'bright';
  return share < SKY_OVERCAST_BELOW ? 'overcast' : 'cloudy';
}

function secondHalf(day: ForecastDay): string | null {
  if (day.precipitation_mm >= RAIN_WORTH_NAMING_MM) return 'rain';
  return windWord(day.wind_speed_max_kmh) ?? skyWord(day.sunshine_fraction);
}

export function weatherLine(day: ForecastDay, units: UnitPreferences): WeatherLine {
  const frost = isFreezing({ value: day.temperature_min_c, unit: 'C' });
  const reading = frost ? day.temperature_min_c : day.temperature_max_c;
  const figure = formatMeasurement({ value: reading, unit: 'C' }, units);
  if (frost) return { sentence: `${FROST_OPENING} ${figure}`, frost };
  const word = secondHalf(day);
  return { sentence: word === null ? figure : `${figure}, ${word}`, frost };
}

export function capitalised(phrase: string): string {
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

export function countWordCapitalised(count: number): string {
  return capitalised(countWord(count));
}

export const SEASON_CONTROL_LABEL = 'Season';

export function finishedSentence(heldBack: number): string {
  if (heldBack <= 0) return EVERYTHING_FOR_TODAY;
  return `${EVERYTHING_FOR_TODAY} I have kept ${String(heldBack)} more back for tomorrow.`;
}

const EVERYTHING_FOR_TODAY = 'That is everything for today.';

const NOTHING_TODAY = 'Nothing today';

export const REST_SENTENCE = 'Nothing needs you today.';

export function nextTaskClause(opensOn: string): string {
  return `your next task opens on ${opensOn}`;
}

export const NOTHING_CLOSING_CLAUSE = 'nothing has a window closing this week';

const REST_REASON_JOIN = ', and ';

export function restReasonLine(clauses: readonly string[]): string | null {
  const [first, ...rest] = clauses;
  return first === undefined ? null : restSentenceOf(first, ...rest);
}

function restSentenceOf(first: string, ...rest: readonly string[]): string {
  return `${capitalised([first, ...rest].join(REST_REASON_JOIN))}.`;
}

const NOTHING_LEFT_TODAY = 'Nothing left today';

function tasksWord(count: number): string {
  return count === 1 ? 'task' : 'tasks';
}

function allAnsweredLine(total: number): string {
  return total === 1 ? NOTHING_LEFT_TODAY : `All ${String(total)} answered`;
}

export function dayCountLine(open: number, total: number): string {
  if (total <= 0) return NOTHING_TODAY;
  if (open <= 0) return allAnsweredLine(total);
  return open >= total
    ? `${String(total)} ${tasksWord(total)} today`
    : `${String(open)} of ${String(total)} left`;
}

export const ANSWERED_LABELS: Readonly<Record<Answer, string>> = {
  done: 'Done',
  'not-yet': 'Not yet',
  'not-today': 'Not today',
  declined: "Didn't do it",
};

export const NEXT_LABEL = 'Next';

export function nextThingLine(day: string, headline: string): string {
  return `${day} - ${headline}`;
}

export const LOOK_AT_THE_GARDEN = 'Look at the garden';

const DONE = 'Done';

const MARK_DONE = 'Mark done';

export function donePrimaryLabel(windowClosed: boolean): string {
  return windowClosed ? MARK_DONE : DONE;
}

const I_HAVE = 'I have';

export function jobPrimaryLabel(templateId: string): string {
  return `${I_HAVE} ${completionWordsFor(templateId).claimed}`;
}

export const LAST_OF_IT = 'That was the last of it';

export const PUT_IT_SOMEWHERE_ELSE = 'I put it somewhere else';

export const NOT_TODAY = 'Not today';

export const TRY_AGAIN = 'Try again';

export const WHEN_DID_YOU_DO_IT = 'When did you do it?';

export const JUST_NOW = 'Just now';

export const YESTERDAY = 'Yesterday';

export const PICK_A_DAY = 'Pick a day';

export function whichDayQuestion(templateId: string): string {
  return `Which day did you ${completionWordsFor(templateId).asked}?`;
}

export const CLOSE_WITHOUT_ANSWERING = 'Close without answering';

export const WINDOW_CLOSED = ' - the day the window closed';

export const GAVE_YOU_THIS = ' - the day I gave you this';

export function backstopSentence(dayPhrase: string, boundedByTask: boolean): string {
  const stem = `Anything back to ${dayPhrase}`;
  return boundedByTask ? `${stem}, when I gave you the task.` : `${stem}.`;
}

export function filedOnLine(day: string): string {
  return `Saved as done on ${day}.`;
}

export const THE_FIGURES = 'The figures';

export const KNOW_IT_WORKED = 'You will know it worked when';

export const HOW_DEEP = 'How deep';

export const HOW_FAR_APART = 'How far apart';

export const THIN_TO = 'Thin to';

export const READY_IN = 'Ready in';

export const ONCE_THE_TRUE_LEAVES_OPEN = 'once the first true leaves open';

export const WHY_NOW = 'Why now?';

export const COULD_NOT_DO_THIS_TODAY = 'Not today';

export function figureRange(low: string, high: string): string {
  return low === high ? low : `${low} to ${high}`;
}

export function daysRange(low: number, high: number): string {
  const days = low === high ? String(low) : `${String(low)} to ${String(high)}`;
  return `${days} days`;
}

export const FROST_FAMILY: TaskFamily = 'frost.protect';

export const FROST_WORD = 'Frost';

export const WINDOW_NAME_BY_FAMILY: Readonly<Record<TaskFamily, string>> = {
  'sow.indoor': 'Sowing window',
  'sow.direct': 'Sowing window',
  'sow.succession': 'Sowing window',
  pot_on: 'Potting-on window',
  harden_off: 'Hardening-off window',
  transplant: 'Planting-out window',
  graft: 'Grafting window',
  'water.outdoor': 'Watering window',
  'water.indoor': 'Watering window',
  'water.greenhouse': 'Watering window',
  [FROST_FAMILY]: FROST_WORD,
  'heat.protect': 'Heat',
  thin: 'Thinning window',
  support: 'Support window',
  'prune.pinch': 'Pinching window',
  pollinate: 'Flowering window',
  'light.adjust': 'Light',
  'greenhouse.condition': 'Warmth',
  'greenhouse.vent': 'Venting',
  'greenhouse.read': 'Thermometer',
  harvest: 'Harvest window',
  acquire: 'Lead time',
  'observe.confirm': 'Checking window',
  end_of_life: 'Clearing window',
};

export const WEATHER_TAGS: Readonly<Partial<Record<TaskFamily, string>>> = {
  [FROST_FAMILY]: WINDOW_NAME_BY_FAMILY[FROST_FAMILY],
  'heat.protect': WINDOW_NAME_BY_FAMILY['heat.protect'],
};

export function awayLine(away: Away): string {
  if (away.kind === 'season_turned') {
    return `${YOU_HAVE_BEEN_AWAY} since ${monthName(away.since)}. ${SEASON_IS_OVER}`;
  }
  const clause = awayForDays(away.days);
  return away.kind === 'nothing_ended' ? clause : `${clause} ${lostToFrost(away.lost)}`;
}

const TELL_ME_WHAT_IS_GROWING = "Tell me what's still growing.";

export function checkInLead(checkIn: AwayCheckIn): string {
  const lost = checkIn.lost === null ? [] : [lostToFrost(checkIn.lost)];
  return [awayForDays(checkIn.days), ...lost, TELL_ME_WHAT_IS_GROWING].join(' ');
}

const YOU_HAVE_BEEN_AWAY = "You've been away";

function awayForDays(days: number): string {
  return `${YOU_HAVE_BEEN_AWAY} ${String(days)} ${days === 1 ? 'day' : 'days'}.`;
}

const SEASON_IS_OVER = "That season is over, and it's all in your diary.";

function lostToFrost(lost: AwayLoss): string {
  if (lost.lastClearNight !== null) return endedUnseen(lost.crops, lost.lastClearNight);
  const when = lost.on === null ? '' : ` on ${dayAndMonth(lost.on)}`;
  return `The ${andList(lost.crops)} didn't make it through the frost${when}.`;
}

function endedUnseen(crops: readonly string[], lastClearNight: CalendarDay): string {
  return `The ${andList(crops)} ended while you were away, some time after ${dayAndMonth(lastClearNight)}. That's the last clear night I knew of.`;
}

export function staleWeatherLine(day: string): string {
  return `No weather update since ${day}. These tasks use that forecast.`;
}

export function offlineLine(day: string): string {
  return `No signal here. This is what I knew on ${day}.`;
}

export function neverKnownWeatherLine(): string {
  return 'I have never been able to check the weather here. Nothing on this day is read off a forecast.';
}

export const DAY_MOVED_ON_HEADING = 'This task is from an earlier day';

export const DAY_MOVED_ON_SENTENCE =
  "It's no longer on today's list. Anything you told me about it is saved.";

export const FAILED_HEADING = "Couldn't save your answer";

export const FAILED_SENTENCE = 'Your answer is still here. Tap Try again.';

export const REFUSED_HEADING = "Your answer wasn't saved to your account";

export function refusedSentence(job: string): string {
  return `"${job}" is saved on this phone only. Stay signed in here to keep it in your diary.`;
}

export const NOTHING_WRITTEN_DOWN = 'Nothing written down';

export const CONFIRMATION_LABELS = {
  did: 'I did',
  didNot: 'I did not',
} as const;

export const OBSERVATION_LABELS = {
  seen: 'I can see it',
  notYet: 'Not yet',
} as const;

export const SOW_AGAIN = {
  question: 'Sow again?',
  yes: 'Yes, sow again',
  no: 'No, keep waiting',
} as const;

export const FINISHED_ANSWERS = {
  finished: 'It is finished',
  moreToCome: 'There is more to come',
} as const;

export const TAB_LABELS = {
  tasks: 'Tasks',
  garden: 'Garden',
  diary: 'Diary',
  you: 'You',
} as const;

export const ANSWER_HEARD: Readonly<
  Record<'done' | 'declined' | 'not-today' | 'not-yet' | 'sow-again', string>
> = {
  done: "Got it. I've marked that done.",
  declined: "Got it. I've noted that you skipped it.",
  'not-today': "Got it. I'll ask again later.",
  'not-yet': "Got it. I'll ask again later.",
  'sow-again': "Got it. I'll plan a new sowing.",
};
