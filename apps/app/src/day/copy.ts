import {
  type CalendarDay,
  type ForecastDay,
  formatMeasurement,
  GREENHOUSE_SUNNY_DAY_FRACTION,
  isFreezing,
  type TaskFamily,
  type UnitPreferences,
} from '@trellis/domain';
import { COMPLETION_WORDS_BY_FAMILY } from '@trellis/task-engine';

import type { Away, AwayPlace } from './away';
import { dayAndMonth, monthName } from './calendar';

const SMALL_NUMBER_WORDS = [
  'nothing',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
] as const;

const SMALL_ORDINAL_WORDS = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
] as const;

const DAYS_PER_WEEK = 7;

const WEEKS_FROM_DAYS = 14;

const RAIN_WORTH_NAMING_MM = 1;

// Force 2, light breeze, tops out at 6 knots, which is 11 km/h:
// https://weather.metoffice.gov.uk/guides/coast-and-sea/beaufort-scale
const STILL_UP_TO_KMH = 11;

const SKY_BRIGHT_FROM = GREENHOUSE_SUNNY_DAY_FRACTION;

const SKY_OVERCAST_BELOW = 0.125;

export function countWord(count: number): string {
  return SMALL_NUMBER_WORDS[count] ?? String(count);
}

export function daysLeftSentence(days: number): string {
  if (days <= 0) return TODAY_IS_THE_LAST_DAY;
  if (days === 1) return TOMORROW_IS_THE_LAST_DAY;
  if (days >= WEEKS_FROM_DAYS) return `${String(Math.floor(days / DAYS_PER_WEEK))} weeks`;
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
    return `Any time within ${countWord(Math.floor(days / DAYS_PER_WEEK))} weeks`;
  }
  return `Any day up to ${day}`;
}

export function daysPastSentence(days: number): string {
  if (days <= 0) return CLOSED_TODAY_AND_STILL_OPEN;
  return days === 1 ? 'Still open, 1 day past' : `Still open, ${String(days)} days past`;
}

const CLOSED_TODAY_AND_STILL_OPEN = 'Still open, closed today';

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

export const THIS_MONTH = 'this month';

export function beforeMonth(month: string): string {
  return `before ${month}`;
}

export function countedLine(count: number, horizon: string): string | null {
  if (count <= 0) return null;
  const things = count === 1 ? 'more thing' : 'more things';
  return `${countWordCapitalised(count)} ${things} ${horizon}`;
}

export function finishedSentence(heldBack: number): string {
  if (heldBack <= 0) return EVERYTHING_FOR_TODAY;
  return `${EVERYTHING_FOR_TODAY} I have kept ${countWord(heldBack)} more back for tomorrow.`;
}

const EVERYTHING_FOR_TODAY = 'That is everything for today.';

const NOTHING_TODAY = 'Nothing today';

export const REST_SENTENCE = 'Nothing needs you today.';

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

const THE_ONLY_ONE_TODAY = 'The only one today';

export function dayCountLine(answered: number, total: number): string {
  if (total <= 0) return NOTHING_TODAY;
  if (answered >= total) return total === 1 ? NOTHING_LEFT_TODAY : `All ${countWord(total)} done`;
  if (total === 1) return THE_ONLY_ONE_TODAY;
  const ordinal = SMALL_ORDINAL_WORDS[answered];
  if (ordinal === undefined) return `${String(answered + 1)} of ${String(total)}`;
  return `The ${ordinal} of ${countWord(total)}`;
}

const THE_LAST_ONE = 'The last one';

export function afterLine(after: number): string {
  return after <= 0 ? THE_LAST_ONE : `${String(after)} more after this`;
}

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

export function jobPrimaryLabel(family: TaskFamily | null): string {
  return family === null ? DONE : `${I_HAVE} ${COMPLETION_WORDS_BY_FAMILY[family].claimed}`;
}

export const LAST_OF_IT = 'That was the last of it';

export const PUT_IT_SOMEWHERE_ELSE = 'I put it somewhere else';

export const NOT_TODAY = 'Not today';

export const TRY_AGAIN = 'Try again';

export const WHEN_DID_YOU_DO_IT = 'When did you do it?';

export const JUST_NOW = 'Just now';

export const YESTERDAY = 'Yesterday';

export const PICK_A_DAY = 'Pick a day';

export function whichDayQuestion(family: TaskFamily | null): string {
  if (family === null) return WHEN_DID_YOU_DO_IT;
  return `Which day did you ${COMPLETION_WORDS_BY_FAMILY[family].asked}?`;
}

export const CLOSE_WITHOUT_ANSWERING = 'Close without answering';

export const WINDOW_CLOSED = ' - the day the window closed';

export const GAVE_YOU_THIS = ' - the day I gave you this';

export function backstopSentence(dayPhrase: string, boundedByTask: boolean): string {
  const stem = `Anything back to ${dayPhrase}`;
  return boundedByTask ? `${stem}, when I gave you the task.` : `${stem}.`;
}

export function filedOnLine(day: string): string {
  return `Filed on ${day}, which is the day you did it and not today.`;
}

export const BACK = 'Back';

export const THE_FIGURES = 'The figures';

export const KNOW_IT_WORKED = 'You will know it worked when';

export const HOW_DEEP = 'How deep';

export const HOW_FAR_APART = 'How far apart';

export const THIN_TO = 'Thin to';

export const READY_IN = 'Ready in';

export const ONCE_THE_TRUE_LEAVES_OPEN = 'once the first true leaves open';

export const WHY_NOW = 'Why now?';

export const COULD_NOT_DO_THIS_TODAY = 'I could not do this today';

export function figureRange(low: string, high: string): string {
  return low === high ? low : `${low} to ${high}`;
}

export function daysRange(low: number, high: number): string {
  const days = low === high ? String(low) : `${String(low)} to ${String(high)}`;
  return `${days} days`;
}

export const FROST_FAMILY: TaskFamily = 'frost.protect';

export const FROST_WORD = 'Frost';

const WINDOW_NAME_BY_FAMILY: Readonly<Record<TaskFamily, string>> = {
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

const WINDOW_NAME_WITHOUT_A_FAMILY = 'Window';

export function windowName(family: TaskFamily | null): string {
  return family === null ? WINDOW_NAME_WITHOUT_A_FAMILY : WINDOW_NAME_BY_FAMILY[family];
}

export const WEATHER_TAGS: Readonly<Partial<Record<TaskFamily, string>>> = {
  [FROST_FAMILY]: WINDOW_NAME_BY_FAMILY[FROST_FAMILY],
  'heat.protect': WINDOW_NAME_BY_FAMILY['heat.protect'],
};

export function awayLine(away: Away): string {
  const opening = awayOpening(away.place);
  if (away.kind === 'season_turned') {
    return `${opening} since ${monthName(away.since)}. ${SEASON_IS_OVER}`;
  }
  const clause = `${opening} for ${countWord(away.days)} days.`;
  return away.kind === 'nothing_ended'
    ? `${clause} ${NOTHING_HAS_GONE_WRONG}`
    : `${clause} ${didNotMakeIt(away.ending.crop, away.ending.on)}`;
}

function awayOpening(place: AwayPlace): string {
  return place.kind === 'space'
    ? `Your ${place.name} have been on their own`
    : 'Your garden has been on its own';
}

const NOTHING_HAS_GONE_WRONG = 'Nothing has gone wrong.';

const SEASON_IS_OVER = 'That season is over and it is all in your diary.';

function didNotMakeIt(crop: string, on: CalendarDay): string {
  return `The ${crop} did not make it through the frost on ${dayAndMonth(on)}.`;
}

export function staleWeatherLine(day: string): string {
  return `I have not been able to check your weather since ${day}. This is what I knew then.`;
}

export function offlineLine(day: string): string {
  return `No signal here. This is what I knew on ${day}.`;
}

export function neverKnownWeatherLine(): string {
  return 'I have never been able to check the weather here. Nothing on this day is read off a forecast.';
}

export const DAY_MOVED_ON_HEADING = 'The day has moved on from this job';

export const DAY_MOVED_ON_SENTENCE =
  'This job was on an earlier day, and the day I am holding now does not carry it. Anything you had already told me about it is written down, and the rest of your day is untouched.';

export const FAILED_HEADING = 'I could not save that';

export const FAILED_SENTENCE =
  'Your answer is still here and I will try again. Nothing has been lost.';

export const REFUSED_HEADING = 'That one did not stand';

export function refusedSentence(job: string): string {
  return `"${job}" was already settled before your answer reached me, so the record still says what it said.`;
}

export const NOTHING_WRITTEN_DOWN = 'Nothing written down';

export const CARD_NOT_WRITTEN_HEADLINE = 'I could not write this card';

export const CARD_NOT_WRITTEN_BODY =
  'Something is wrong with the words for this job, not with your garden. Nothing has been lost, and an update will bring the job back.';

export const CARD_NOT_WRITTEN_SUCCESS =
  'I cannot tell you, because the words for this job did not come out.';

export const CONFIRMATION_LABELS = {
  did: 'I did',
  didNot: 'I did not',
} as const;

export const OBSERVATION_LABELS = {
  seen: 'I can see it',
  notYet: 'Not yet',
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
