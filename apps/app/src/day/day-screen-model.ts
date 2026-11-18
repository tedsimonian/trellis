import type { CalendarDay, ForecastDay, Task, UnitPreferences } from '@trellis/domain';
import { isStageAssumption } from '@trellis/task-engine';

import {
  noticeFor,
  restAskFor,
  type Notice,
  type Reachability,
  type RestAsk,
  type RestNotice,
} from '../model/notice';
import { answersOn, type AnswerLog } from '../model/answer-log';
import type { Away } from '../model/away';
import { instantOn, type DeviceInstant } from '../model/calendar';
import { dayCountLine } from './copy';
import { buildDay, pausedSpacesIn, type DayStack, type NextThing, type PausedSpaces } from './day';
import {
  isAssumedEntry,
  listDay,
  type DayRow,
  type ListedDay,
  type ListedTask,
  type Listing,
} from './listing';
import { withBuysBundled } from './buys';
import { weatherTag } from './weather';
import { withStageLines } from './stage-rows';
import { lastForecastDateBy, weatherOf, type Season } from '../model/season';

export type Stage =
  | {
      readonly kind: 'list';
      readonly rows: readonly DayRow[];
      readonly first: Task | null;
      readonly allDone: boolean;
      readonly countedTotal: number;
      readonly waitingCount: number;
      readonly hasMore: boolean;
    }
  | { readonly kind: 'rest' };

export interface DayScreenModel {
  readonly date: CalendarDay;
  readonly at: Date;
  readonly weather: ForecastDay | null;
  readonly stage: Stage;
  readonly countLine: string;
  readonly next: NextThing | null;
  readonly restReason: string | null;
  readonly closedSowings: readonly string[];
  readonly hardeningWaits: readonly string[];
  readonly paused: PausedSpaces;
  readonly notice: Notice | null;
  readonly ask: RestAsk | null;
  readonly listed: readonly ListedTask[];
  readonly more: readonly ListedTask[];
}

export interface DayInput {
  readonly season: Season;
  readonly today: CalendarDay;
  readonly clock: DeviceInstant;
  readonly units: UnitPreferences;
  readonly log: AnswerLog;
  readonly reachability: Reachability;
  readonly saveFailed: boolean;
  readonly refusedJob: string | null;
  readonly away: Away | null;
  readonly rest: RestNotice;
  readonly listed: ListedDay | null;
}

function countedRows(listing: Listing): readonly DayRow[] {
  const assumed = new Set(listing.listed.filter(isAssumedEntry).map((entry) => entry.id));
  return listing.rows.filter((row) =>
    row.answer === null ? !isStageAssumption(row.task.template_id) : !assumed.has(row.id),
  );
}

function openCount(rows: readonly DayRow[]): number {
  return rows.filter((row) => row.answer === null).length;
}

function firstOpen(rows: readonly DayRow[]): Task | null {
  for (const row of rows) if (row.answer === null) return row.task;
  return null;
}

function stageOf(listing: Listing, counted: readonly DayRow[]): Stage {
  const { rows } = listing;
  if (rows.length === 0) return { kind: 'rest' };
  return {
    kind: 'list',
    rows,
    first: firstOpen(rows),
    allDone: counted.every((row) => row.answer === 'done'),
    countedTotal: counted.length,
    waitingCount: listing.more.filter((entry) => !isAssumedEntry(entry)).length,
    hasMore: listing.more.length > 0,
  };
}

function countLineOf(stage: Stage, counted: readonly DayRow[]): string {
  if (stage.kind === 'rest') return dayCountLine(0, 0, false);
  const total = counted.length + stage.waitingCount;
  if (total === 0) return '';
  return dayCountLine(openCount(counted) + stage.waitingCount, total, stage.allDone);
}

function emptyStack(date: CalendarDay): DayStack {
  return { date, ordered: [], next: null, restReason: null, closedSowings: [], hardeningWaits: [] };
}

function askOf(rest: RestNotice, tasks: readonly Task[]): RestAsk | null {
  const ask = restAskFor(rest);
  const weatherListed = tasks.some((task) => weatherTag(task) !== null);
  return weatherListed && ask?.kind === 'offer' ? null : ask;
}

export function dayScreenModel(input: DayInput): DayScreenModel {
  const today = input.today;
  const at = instantOn(today, input.clock);
  const answers = answersOn(input.log, today);
  const stack = buildDay(input.season, today, at, input.units, input.log) ?? emptyStack(today);
  const listed = listDay(
    withBuysBundled(stack.ordered, answers, input.listed, {
      units: input.units,
      spaces: input.season.spaces,
    }),
    input.listed,
    answers,
  );
  const listing = {
    ...listed,
    rows: withStageLines(listed.rows, input.season, input.log, input.units),
  };
  const counted = countedRows(listing);
  const stage = stageOf(listing, counted);
  return {
    date: today,
    at,
    weather: weatherOf(input.season, today),
    stage,
    countLine: countLineOf(stage, counted),
    next: stack.next,
    restReason: stage.kind === 'rest' ? stack.restReason : null,
    closedSowings: stack.closedSowings,
    hardeningWaits: stack.hardeningWaits,
    paused: pausedSpacesIn(input.season),
    notice: noticeFor({
      today: input.today,
      lastKnown: lastForecastDateBy(input.season, today),
      reachability: input.reachability,
      saveFailed: input.saveFailed,
      refusedJob: input.refusedJob,
      replan: input.season.replan,
      away: input.away,
    }),
    ask: askOf(input.rest, stack.ordered),
    listed: listing.listed,
    more: listing.more,
  };
}

export function noticeOn(screen: DayScreenModel | null): Notice | null {
  return screen === null ? null : screen.notice;
}

export function askOn(screen: DayScreenModel | null): RestAsk | null {
  return screen === null ? null : screen.ask;
}

export function resumableOn(screen: DayScreenModel): PausedSpaces['spaces'] {
  if (!screen.paused.all) return [];
  const asked = screen.ask?.kind === 'comingBack' ? screen.ask.comingBack.spaceId : null;
  return screen.paused.spaces.filter(({ id }) => id !== asked);
}
