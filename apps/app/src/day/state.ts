import type { CalendarDay, ForecastDay, Task, UnitPreferences } from '@trellis/domain';

import {
  noticeFor,
  restAskFor,
  type Notice,
  type Reachability,
  type RestAsk,
  type RestNotice,
} from '../model/notice';
import { answersOn, type AnswerLog, type Answers } from '../model/answer-log';
import type { Away } from '../model/away';
import type { Answer } from '../model/job-answer';
import { instantOn } from '../model/calendar';
import { dayCountLine } from './copy';
import { buildDay, type DayStack, type NextThing } from './day';
import { lastForecastDateBy, weatherOf, type Season } from '../model/season';

export interface DayRow {
  readonly task: Task;
  readonly answer: Answer | null;
}

export type Stage =
  | { readonly kind: 'working'; readonly rows: readonly DayRow[]; readonly first: Task }
  | { readonly kind: 'finished'; readonly done: number; readonly heldBack: number }
  | { readonly kind: 'rest' };

export interface DayScreen {
  readonly date: CalendarDay;
  readonly at: Date;
  readonly weather: ForecastDay | null;
  readonly stage: Stage;
  readonly countLine: string;
  readonly next: NextThing | null;
  readonly restReason: string | null;
  readonly closedSowings: string | null;
  readonly notice: Notice | null;
  readonly ask: RestAsk | null;
}

export interface DayInput {
  readonly season: Season;
  readonly today: CalendarDay;
  readonly clock: Date;
  readonly units: UnitPreferences;
  readonly log: AnswerLog;
  readonly reachability: Reachability;
  readonly saveFailed: boolean;
  readonly refusedJob: string | null;
  readonly away: Away | null;
  readonly rest: RestNotice;
}

function firstOpen(stack: DayStack, answers: Answers): Task | null {
  return stack.tasks.find((task) => answers[task.id] === undefined) ?? null;
}

function openCount(stack: DayStack, answers: Answers): number {
  return stack.tasks.filter((task) => answers[task.id] === undefined).length;
}

function rowsOf(stack: DayStack, answers: Answers): readonly DayRow[] {
  return stack.tasks.map((task) => ({ task, answer: answers[task.id] ?? null }));
}

function doneCount(stack: DayStack, answers: Answers): number {
  return stack.tasks.filter((task) => answers[task.id] === 'done').length;
}

function stageOf(stack: DayStack, answers: Answers): Stage {
  if (stack.tasks.length === 0) return { kind: 'rest' };
  const first = firstOpen(stack, answers);
  if (first === null) {
    return { kind: 'finished', done: doneCount(stack, answers), heldBack: stack.heldBack };
  }
  return { kind: 'working', rows: rowsOf(stack, answers), first };
}

function emptyStack(date: CalendarDay): DayStack {
  return {
    date,
    tasks: [],
    heldBack: 0,
    next: null,
    restReason: null,
    closedSowings: null,
  };
}

export function dayScreen(input: DayInput): DayScreen {
  const today = input.today;
  const at = instantOn(today, input.clock);
  const answers = answersOn(input.log, today);
  const stack = buildDay(input.season, today, at, input.units, input.log) ?? emptyStack(today);
  const stage = stageOf(stack, answers);
  return {
    date: today,
    at,
    weather: weatherOf(input.season, today),
    stage,
    countLine: dayCountLine(openCount(stack, answers), stack.tasks.length),
    next: stack.next,
    restReason: stage.kind === 'rest' ? stack.restReason : null,
    closedSowings: stack.closedSowings,
    notice: noticeFor({
      today: input.today,
      lastKnown: lastForecastDateBy(input.season, today),
      reachability: input.reachability,
      saveFailed: input.saveFailed,
      refusedJob: input.refusedJob,
      replan: input.season.replan,
      away: input.away,
    }),
    ask: restAskFor(input.rest),
  };
}

export function noticeOn(screen: DayScreen | null): Notice | null {
  return screen === null ? null : screen.notice;
}

export function askOn(screen: DayScreen | null): RestAsk | null {
  return screen === null ? null : screen.ask;
}
