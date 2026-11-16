import {
  type CalendarDay,
  GROWING_MEDIUM_NAMES,
  HEADLINE_MAX_CHARS,
  type TaskFamily,
} from '@trellis/domain';
import { completionWordsFor, type TemplateId } from '@trellis/task-engine';

import type { Away, AwayCheckIn, AwayLoss, AwayWhile } from '../model/away';
import type { Answer } from '../model/job-answer';
import {
  calendarDayAndShortMonth,
  dayAndMonth,
  daysBetween,
  monthName,
  nearDayName,
} from '../model/calendar';
import { andList, spaceInSentence } from '../model/words';

const DATE_FROM_DAYS = 7;

const TODAY_IS_THE_LAST_DAY = 'Today is the last day';
const TOMORROW_IS_THE_LAST_DAY = 'Tomorrow is the last day';

export interface DeadlineDays {
  readonly days: number;
  readonly weekday: string;
  readonly date: string;
}

export interface HeatStart {
  readonly today: boolean;
  readonly weekday: string;
}

function dayOrDate({ days, weekday, date }: DeadlineDays): string {
  return days >= DATE_FROM_DAYS ? date : weekday;
}

function weatherKicker(
  deadline: DeadlineDays,
  weather: string,
  heatStart: HeatStart | null,
): string {
  if (heatStart !== null) return `Heat from ${heatStart.today ? 'today' : heatStart.weekday}`;
  if (deadline.days <= 0) return `${weather}. Last day to do this`;
  return `${weather}. Do by ${dayOrDate(deadline)}`;
}

function byDeadline(deadline: DeadlineDays): string {
  return `By ${dayOrDate(deadline)}`;
}

export function deadlineChip(
  deadline: Pick<DeadlineDays, 'date'>,
  verb: string | undefined,
): string {
  return verb === undefined ? `By ${deadline.date}` : `${verb} by ${deadline.date}`;
}

function unweatheredKicker(deadline: DeadlineDays): string {
  if (deadline.days >= DATE_FROM_DAYS) return byDeadline(deadline);
  return `Any day until ${deadline.weekday}`;
}

const LAST_DAY_KICKERS = [TODAY_IS_THE_LAST_DAY, TOMORROW_IS_THE_LAST_DAY] as const;

const NO_RUSH_FAMILIES: readonly TaskFamily[] = [
  'observe.confirm',
  'water.outdoor',
  'water.indoor',
  'water.greenhouse',
  'harden_off',
];

export function isNoRushFamily(family: TaskFamily): boolean {
  return NO_RUSH_FAMILIES.includes(family);
}

function isNoRushLastDays(deadline: DeadlineDays, family: TaskFamily): boolean {
  return isNoRushFamily(family) && deadline.days < LAST_DAY_KICKERS.length;
}

export function deadlineKicker(
  deadline: DeadlineDays,
  weather: string | null,
  family: TaskFamily,
  heatStart: HeatStart | null = null,
): string {
  if (weather !== null) return weatherKicker(deadline, weather, heatStart);
  if (isNoRushLastDays(deadline, family)) return 'Today';
  return LAST_DAY_KICKERS[Math.max(deadline.days, 0)] ?? unweatheredKicker(deadline);
}

export const WINDOW_OPENS_TODAY = 'Today';

export function windowFromLabel(day: string): string {
  return `From ${day}`;
}

export function windowLastDayLabel(day: string): string {
  return `Last day ${day}`;
}

export function daysPastSentence(days: number): string {
  if (days <= 0) return LATE_AND_STILL_OPEN;
  const late = days === 1 ? '1 day late' : `${String(days)} days late`;
  return `${late}. ${YOU_CAN_STILL_DO_IT}`;
}

const YOU_CAN_STILL_DO_IT = 'You can still do it.';

const LATE_AND_STILL_OPEN = `Late. ${YOU_CAN_STILL_DO_IT}`;

export function capitalised(phrase: string): string {
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

export function batchRowLabel(label: string, sownOn: string | undefined, ordinal: number): string {
  if (sownOn === undefined) return `${label}, batch ${String(ordinal)}`;
  return `${label}, sown ${calendarDayAndShortMonth(sownOn)}`;
}

export const SEASON_CONTROL_LABEL = 'Season';

export function finishedSentence(waiting: number): string {
  return waiting > 0 ? `${String(waiting)} more you could do today.` : EVERYTHING_FOR_TODAY;
}

export function showMoreLabel(waiting: number): string {
  if (waiting === 0) return SHOW_THE_REST;
  return waiting === 1 ? 'Show 1 more' : `Show all ${String(waiting)}`;
}

const SHOW_THE_REST = 'Show the rest';

const EVERYTHING_FOR_TODAY = "That's all for today.";

const NOTHING_TODAY = 'Nothing today';

export const REST_SENTENCE = 'Nothing to do today.';

export function tasksPausedLine(names: readonly string[]): string {
  return `Tasks are paused for ${andList(names.map(spaceInSentence))}.`;
}

export const RESUME = 'Resume';

export function resumeSpaceLabel(name: string): string {
  return `Resume ${name}`;
}

export function nextTaskClause(opensOn: string): string {
  return `your next task opens on ${opensOn}`;
}

export function sowHeadline(crop: string): string {
  return `Sow ${crop}`;
}

export function getSuppliesHeadline(crop: string): string {
  return `Get what ${crop} needs`;
}

export const NOTHING_CLOSING_CLAUSE = 'nothing is due this week';

const REST_REASON_JOIN = ', and ';

export function restReasonLine(clauses: readonly string[]): string | null {
  const [first, ...rest] = clauses;
  return first === undefined ? null : restSentenceOf(first, ...rest);
}

function restSentenceOf(first: string, ...rest: readonly string[]): string {
  return `${capitalised([first, ...rest].join(REST_REASON_JOIN))}.`;
}

const ALL_DONE_FOR_TODAY = 'All done for today';

function tasksWord(count: number): string {
  return count === 1 ? 'task' : 'tasks';
}

function settledHead(total: number, allDone: boolean): string {
  if (allDone) return total === 1 ? 'Done' : `All ${String(total)} done`;
  return total === 1 ? 'Answered' : `All ${String(total)} answered`;
}

function allAnsweredLine(total: number, allDone: boolean): string {
  return allDone && total === 1 ? ALL_DONE_FOR_TODAY : settledHead(total, allDone);
}

export function dayCountLine(open: number, total: number, allDone: boolean): string {
  if (total <= 0) return NOTHING_TODAY;
  if (open <= 0) return allAnsweredLine(total, allDone);
  return open >= total
    ? `${String(total)} ${tasksWord(total)} today`
    : `${String(open)} of ${String(total)} left`;
}

const HARDENING_CHECK_IN_YES = 'Yes';

const HARDENING_CHECK_IN_NO = 'No';

export const ANSWERED_LABELS: Readonly<Record<Answer, string>> = {
  done: 'Done',
  'not-yet': 'Not yet',
  'not-today': 'Not today',
  declined: "Didn't do it",
};

export const OBSERVED_LABELS: Readonly<Record<Answer, string>> = {
  ...ANSWERED_LABELS,
  done: 'Seen',
  'not-today': ANSWERED_LABELS['not-yet'],
};

export const YES_NO_LABELS: Readonly<Record<Answer, string>> = {
  ...ANSWERED_LABELS,
  done: HARDENING_CHECK_IN_YES,
  declined: HARDENING_CHECK_IN_NO,
};

export const NEXT_LABEL = 'Next';

export function nextThingLine(day: string, headline: string): string {
  return `${day} – ${headline}`;
}

const TOMORROW = 'Tomorrow';

const ONE_DAY = 1;

export function nextDayName(date: CalendarDay, today: CalendarDay): string {
  return daysBetween(today, date) === ONE_DAY ? TOMORROW : nearDayName(date, today);
}

export const GO_TO_GARDEN = 'Go to Garden';

export const DONE = 'Done';

export const BROUGHT_IN = 'Brought in';

export const COVERED = 'Covered';

export const LAST_OF_IT = 'That was the last pick';

export const EVERY_DAY = 'I did this every day';

export const HARDENING_CHECK_IN = {
  keptGoing: HARDENING_CHECK_IN_YES,
  startAgain: HARDENING_CHECK_IN_NO,
  alreadyInTheGround: "It's already in the ground",
  alreadyOutside: "It's already outside for good",
  answeredInTheGround: 'Already planted',
  answeredOutside: 'Already outside',
} as const;

export const PUT_IT_SOMEWHERE_ELSE = 'I moved it';

export const NOT_TODAY = 'Not today';

export const TRY_AGAIN = 'Try again';

export const WHEN_DID_YOU_DO_IT = 'When did you do it?';

export const JUST_NOW = 'Just now';

export const YESTERDAY = 'Yesterday';

export const PICK_A_DAY = 'Pick a day';

export function whichDayQuestion(templateId: TemplateId): string {
  return `Which day did you ${completionWordsFor(templateId).asked}?`;
}

export const CANCEL = 'Cancel';

export const WINDOW_CLOSED = ' (last day)';

export const GAVE_YOU_THIS = ' (day you got this task)';

export function weekdayAndOrdinal(weekday: string, ordinal: string): string {
  return `${weekday} the ${ordinal}`;
}

export function backstopSentence(dayPhrase: string, boundedByTask: boolean): string {
  const stem = `You can pick any day back to ${dayPhrase}`;
  return boundedByTask ? `${stem}, when you got this task.` : `${stem}.`;
}

export function filedOnLine(filed: CalendarDay, today: CalendarDay): string {
  const day = nearDayName(filed, today);
  return daysBetween(filed, today) === ONE_DAY
    ? `Saved as done ${day}.`
    : `Saved as done on ${day}.`;
}

export const DETAILS = 'Details';

export const KNOW_IT_WORKED = "You'll know it worked when";

export const HOW_DEEP = 'How deep';

export const HOW_FAR_APART = 'How far apart';

export const THIN_TO = 'Thin to';

export const READY_IN = 'Ready in';

export const ONCE_THE_TRUE_LEAVES_OPEN = 'once the first true leaves open';

export const WHY_NOW = 'Why now?';

export function figureRange(low: string, high: string): string {
  return low === high ? low : `${low} to ${high}`;
}

export function daysRange(low: number, high: number): string {
  const days = low === high ? String(low) : `${String(low)} to ${String(high)}`;
  return `${days} days`;
}

export const FROST_FAMILY: TaskFamily = 'frost.protect';

export const FROST_WORD = 'Frost';

export const WEATHER_TAGS: Readonly<Partial<Record<TaskFamily, string>>> = {
  [FROST_FAMILY]: 'Frost coming',
  'heat.protect': 'Heat coming',
};

export function awayLine(away: Away): string {
  if (away.kind === 'season_turned') {
    return `${YOU_HAVE_BEEN_AWAY} since ${monthName(away.since)}. ${SEASON_IS_OVER}`;
  }
  const grew = away.while.grew.length > 0 ? [keptGrowing(away.while.grew)] : [];
  const lost = away.kind === 'something_ended' ? [lostToFrost(away.lost)] : [];
  const after = afterAwayLines(away.while, away.kind === 'nothing_ended');
  return [awayForDays(away.days), ...grew, ...lost, ...after].join(' ');
}

const NOTHING_NEEDS_REDOING = 'Nothing needs redoing.';

function afterAwayLines(during: AwayWhile, nothingEnded: boolean): readonly string[] {
  if (during.passed > 0) return [];
  return nothingEnded ? [NOTHING_NEEDS_REDOING] : [];
}

function keptGrowing(crops: readonly string[]): string {
  return `The ${andList(crops)} kept growing.`;
}

export function checkInLead(checkIn: AwayCheckIn): string {
  const lost = checkIn.lost === null ? [] : [lostToFrost(checkIn.lost)];
  return [sinceLastOpened(checkIn.days), ...lost].join(' ');
}

function sinceLastOpened(days: number): string {
  return `It's been ${String(days)} ${days === 1 ? 'day' : 'days'} since you last opened Trellis.`;
}

const YOU_HAVE_BEEN_AWAY = "You've been away";

function awayForDays(days: number): string {
  return `${YOU_HAVE_BEEN_AWAY} ${String(days)} ${days === 1 ? 'day' : 'days'}.`;
}

const SEASON_IS_OVER = "That season is over. It's all in your diary.";

function lostToFrost(lost: AwayLoss): string {
  if (lost.lastClearNight !== null) return endedUnseen(lost.crops, lost.lastClearNight);
  const when = lost.on === null ? '' : ` on ${dayAndMonth(lost.on)}`;
  return `The frost${when} ended the ${andList(lost.crops)}.`;
}

function endedUnseen(crops: readonly string[], lastClearNight: CalendarDay): string {
  return `I think the ${andList(crops)} ended while you were away, some time after ${dayAndMonth(lastClearNight)}. That's the last clear night I knew of.`;
}

export function staleWeatherLine(day: string): string {
  return `No weather update since ${day}. These tasks use that forecast.`;
}

export function offlineLine(day: string): string {
  return `You're offline. Showing tasks from ${day}.`;
}

export function neverKnownWeatherLine(): string {
  return "No forecast for your area yet. Today's tasks don't use the weather.";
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

export const DID_YOU_DO_THIS = 'Did you do this?';

export const CONFIRMATION_LABELS = {
  did: 'I did',
  didNot: "I didn't",
} as const;

export const OBSERVATION_LABELS = {
  seen: 'Yes',
  notYet: 'Not yet',
} as const;

export const ASSUMPTION_LABELS = {
  notUpYet: 'Not up yet',
  notYet: 'Not yet',
  setBack: "I've moved it back a stage",
} as const;

export const FROST_CHECK = {
  yes: 'Yes',
  no: 'No',
  gone: "I'll take it off your list",
} as const;

export const EXIT_ANSWERS = {
  sowAgain: 'Sow again',
  failed: 'It failed',
  keepWaiting: 'Keep waiting',
  failedSaid: "I'll take it off your list",
  keepWaitingSaid: "OK, I won't ask again",
} as const;

export const EXIT_LABELS: Readonly<Record<Answer, string>> = {
  ...OBSERVED_LABELS,
  declined: EXIT_ANSWERS.failed,
};

export const SOW_AGAIN = {
  question: 'Sow again?',
  yes: 'Yes, sow again',
  no: 'No, keep waiting',
} as const;

export const FINISHED_ANSWERS = {
  finished: "It's finished",
  moreToCome: "There's more to come",
} as const;

export const TAB_LABELS = {
  tasks: 'Tasks',
  garden: 'Garden',
  diary: 'Diary',
  you: 'You',
} as const;

export const ANSWER_SAID: Readonly<
  Record<
    | 'done'
    | 'seen'
    | 'declined'
    | 'not-today'
    | 'not-today-last-day'
    | 'not-yet'
    | 'sow-again'
    | 'started-again',
    string
  >
> = {
  done: 'Marked done',
  seen: 'Noted',
  declined: "Noted that you didn't do it",
  'not-today': "I'll ask again tomorrow",
  'not-today-last-day': 'OK, not today',
  'not-yet': "I'll ask again later",
  'sow-again': "I'll plan a new sowing",
  'started-again': "I'll start again at day 1",
};

export const countedDays = (days: number): string => `Counted ${String(days)} days`;

export const shootsTitle = (name: string): string => `Shoots are up on your ${name}.`;

export const plantedOutTitle = (name: string): string => `You planted out your ${name}.`;

export const pickedTitle = (name: string): string => `First ${name} picked.`;

export const sownOn = (date: string): string => `Sown ${date}.`;

export const upOn = (date: string): string => `Up ${date}.`;

export const plantedOutOn = (date: string): string => `Planted out ${date}.`;

export const firstPickAbout = (date: string): string => `First pick about ${date}.`;

export const daysFromSeed = (days: number): string =>
  `${String(days)} ${days === 1 ? 'day' : 'days'} from seed.`;

function startsWithAWord(headline: string): boolean {
  return /^[A-Z][a-z]/.test(headline);
}

export function nextStep(headline: string, from: string): string {
  const step = startsWithAWord(headline)
    ? `${headline.charAt(0).toLowerCase()}${headline.slice(1)}`
    : headline;
  return `Next: ${step} from ${from}.`;
}

const ORDER_SEEDS_EARLY = 'Order early if they come by mail.';

export interface BuyCardWords {
  readonly headline: string;
  readonly body: string;
}

export function seedsCardWords(names: readonly string[]): BuyCardWords {
  const listed = `Get seeds: ${names.join(', ')}`;
  if (listed.length <= HEADLINE_MAX_CHARS) return { headline: listed, body: ORDER_SEEDS_EARLY };
  return {
    headline: `Get seeds for ${String(names.length)} plants`,
    body: `${capitalised(names.join(', '))}. ${ORDER_SEEDS_EARLY}`,
  };
}

function containerWordFor(medium: string): string {
  return medium === GROWING_MEDIUM_NAMES.soilless_potting_mix ? 'planters' : 'beds';
}

export function mediumCardWords(
  medium: string,
  count: number,
  amount: string | null,
): BuyCardWords {
  return {
    headline: `Get ${medium} for ${String(count)} ${containerWordFor(medium)}`,
    body: amount === null ? '' : `About ${amount} in all.`,
  };
}
