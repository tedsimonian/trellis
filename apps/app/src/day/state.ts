import type { CalendarDay, ForecastDay, Task, UnitPreferences } from '@trellis/domain';

import { comingBackQuestion } from '../garden/coming-back';
import { gardenRestOffer } from '../garden/offer-to-rest';
import { noticeFor, type Notice, type Reachability } from '../notice';
import { answersOn, type AnswerLog, type Answers } from '../record/answers';
import type { Away } from './away';
import { instantOn } from '../model/calendar';
import { statusRole, type StatusRole } from './card';
import { THIS_MONTH, afterLine, dayCountLine } from './copy';
import { buildDay, type DayStack, type NextThing } from './day';
import { lastForecastDateBy, weatherOf, type Season } from '../model/season';

export type ProgressSegment =
  | { readonly kind: 'answered' }
  | { readonly kind: 'current'; readonly status: StatusRole }
  | { readonly kind: 'waiting' };

export type Stage =
  | { readonly kind: 'working'; readonly task: Task; readonly interrupt: boolean }
  | { readonly kind: 'finished'; readonly done: number; readonly heldBack: number }
  | { readonly kind: 'rest' };

export interface DayScreen {
  readonly date: CalendarDay;
  readonly at: Date;
  readonly weather: ForecastDay | null;
  readonly stage: Stage;
  readonly progress: readonly ProgressSegment[];
  readonly countLine: string;
  readonly afterLine: string | null;
  readonly heldBack: number;
  readonly heldBackHorizon: string;
  readonly next: NextThing | null;
  readonly restReason: string | null;
  readonly notice: Notice | null;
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
}

function segmentFor(task: Task, current: Task | null, answers: Answers, at: Date): ProgressSegment {
  if (answers[task.id] !== undefined) return { kind: 'answered' };
  if (task === current) return { kind: 'current', status: statusRole(task, at) };
  return { kind: 'waiting' };
}

function progressOf(stack: DayStack, answers: Answers, at: Date): readonly ProgressSegment[] {
  const current = currentTask(stack, answers);
  return stack.tasks.map((task) => segmentFor(task, current, answers, at));
}

function currentTask(stack: DayStack, answers: Answers): Task | null {
  return stack.tasks.find((task) => answers[task.id] === undefined) ?? null;
}

function positionIn(stack: DayStack, answers: Answers): number {
  const index = stack.tasks.findIndex((task) => answers[task.id] === undefined);
  return index === -1 ? stack.tasks.length : index;
}

function doneCount(stack: DayStack, answers: Answers): number {
  return stack.tasks.filter((task) => answers[task.id] === 'done').length;
}

function stageOf(stack: DayStack, answers: Answers): Stage {
  if (stack.tasks.length === 0) return { kind: 'rest' };
  const task = currentTask(stack, answers);
  if (task === null) {
    return { kind: 'finished', done: doneCount(stack, answers), heldBack: stack.heldBack };
  }
  return { kind: 'working', task, interrupt: task.weather_dependent };
}

function emptyStack(date: CalendarDay): DayStack {
  return {
    date,
    tasks: [],
    heldBack: 0,
    heldBackHorizon: THIS_MONTH,
    next: null,
    restReason: null,
  };
}

export function dayScreen(input: DayInput): DayScreen {
  const today = input.today;
  const at = instantOn(today, input.clock);
  const answers = answersOn(input.log, today);
  const stack = buildDay(input.season, today, at, input.units, input.log) ?? emptyStack(today);
  const stage = stageOf(stack, answers);
  const position = positionIn(stack, answers);
  return {
    date: today,
    at,
    weather: weatherOf(input.season, today),
    stage,
    progress: progressOf(stack, answers, at),
    countLine: dayCountLine(position, stack.tasks.length),
    afterLine: stage.kind === 'working' ? afterLine(stack.tasks.length - position - 1) : null,
    heldBack: stack.heldBack,
    heldBackHorizon: stack.heldBackHorizon,
    next: stack.next,
    restReason: stage.kind === 'rest' ? stack.restReason : null,
    notice: noticeFor({
      today: input.today,
      lastKnown: lastForecastDateBy(input.season, today),
      reachability: input.reachability,
      saveFailed: input.saveFailed,
      refusedJob: input.refusedJob,
      replan: input.season.replan,
      away: input.away,
      offer: gardenRestOffer({
        spaces: input.season.spaces,
        days: input.season.days,
        log: input.log,
        today,
      }),
      comingBack: comingBackQuestion(input.season.spaces),
    }),
  };
}
