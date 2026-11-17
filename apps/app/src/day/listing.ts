import { calendarDaySchema, type CalendarDay, type Task } from '@trellis/domain';
import { z } from 'zod';

import type { Answers } from '../model/answer-log';
import { couldNotBeWritten } from '../model/drawn';
import type { Answer } from '../model/job-answer';
import {
  boughtTogetherKey,
  dayListLength,
  isStageAssumption,
  sowingServedBy,
  templateIdOf,
  workGroupOf,
} from '@trellis/task-engine';

import { atMostOneUnwritable } from './day';
import type { StageLine } from './stage-line';

export interface ListedTask {
  readonly id: string;
  readonly headline: string;
  readonly work: string | null;
}

export interface ListedDay {
  readonly date: CalendarDay;
  readonly tasks: readonly ListedTask[];
}

export interface OpenRow {
  readonly answer: null;
  readonly task: Task;
}

export interface AnsweredRow {
  readonly answer: Answer;
  readonly id: string;
  readonly headline: string;
  readonly stage: StageLine | null;
}

export type DayRow = OpenRow | AnsweredRow;

export interface Listing {
  readonly rows: readonly DayRow[];
  readonly listed: readonly ListedTask[];
  readonly more: readonly ListedTask[];
}

const listedDaySchema = z.object({
  date: calendarDaySchema,
  tasks: z.array(
    z.object({
      id: z.string().min(1),
      headline: z.string(),
      work: z.string().nullable().default(null),
    }),
  ),
});

export function listedDayFrom(stored: unknown, today: CalendarDay): ListedDay | null {
  const parsed = listedDaySchema.safeParse(stored);
  return parsed.success && parsed.data.date === today ? parsed.data : null;
}

const WORK_SEPARATOR = '|';

function workOf(task: Task): string {
  return [task.garden_space_id, task.planting_id ?? '', workGroupOf(templateIdOf(task))].join(
    WORK_SEPARATOR,
  );
}

export function isAssumedEntry(entry: ListedTask): boolean {
  return entry.work !== null && isStageAssumption(entry.work.split(WORK_SEPARATOR).at(-1) ?? '');
}

function listedOf(task: Task): ListedTask {
  return { id: task.id, headline: task.headline, work: workOf(task) };
}

function carriedOver(
  stored: readonly ListedTask[],
  ordered: readonly Task[],
  answers: Answers,
): readonly ListedTask[] {
  const byId = new Map(ordered.map((task) => [task.id, task]));
  const taken = new Set(stored.map((entry) => entry.id));
  return stored.flatMap((entry) => {
    if (answers[entry.id] !== undefined || byId.has(entry.id)) return [entry];
    const heir = ordered.find(
      (task) =>
        entry.work !== null &&
        workOf(task) === entry.work &&
        !taken.has(task.id) &&
        answers[task.id] === undefined,
    );
    if (heir === undefined) return [];
    taken.add(heir.id);
    return [listedOf(heir)];
  });
}

function firstOpen(entries: readonly ListedTask[], answers: Answers): number {
  const first = entries.findIndex((entry) => answers[entry.id] === undefined);
  return first === -1 ? entries.length : first;
}

function withWeather(
  kept: readonly ListedTask[],
  ordered: readonly Task[],
  answers: Answers,
): readonly ListedTask[] {
  const keptIds = new Set(kept.map((entry) => entry.id));
  const arrived = ordered
    .filter(
      (task) => task.weather_dependent && !keptIds.has(task.id) && answers[task.id] === undefined,
    )
    .map(listedOf);
  const at = firstOpen(kept, answers);
  return [...kept.slice(0, at), ...arrived, ...kept.slice(at)];
}

function openBuysJoining(
  key: string | null,
  arriving: readonly Task[],
  placed: Set<string>,
): readonly ListedTask[] {
  if (key === null) return [];
  const joining = arriving.filter(
    (task) => boughtTogetherKey(task) === key && !placed.has(task.id),
  );
  for (const task of joining) placed.add(task.id);
  return joining.map(listedOf);
}

function withSplitBuys(
  kept: readonly ListedTask[],
  ordered: readonly Task[],
  answers: Answers,
): readonly ListedTask[] {
  const byId = new Map(ordered.map((task) => [task.id, task]));
  const keptIds = new Set(kept.map((entry) => entry.id));
  const arriving = ordered.filter(
    (task) => !keptIds.has(task.id) && answers[task.id] === undefined,
  );
  const placed = new Set<string>();
  return kept.flatMap((entry) => {
    const answered = answers[entry.id] === undefined ? undefined : byId.get(entry.id);
    if (answered === undefined) return [entry];
    return [entry, ...openBuysJoining(boughtTogetherKey(answered), arriving, placed)];
  });
}

function withSupplies(
  kept: readonly ListedTask[],
  ordered: readonly Task[],
  answers: Answers,
): readonly ListedTask[] {
  const keptIds = new Set(kept.map((entry) => entry.id));
  const arriving = ordered.filter(
    (task) => !keptIds.has(task.id) && answers[task.id] === undefined,
  );
  return kept.flatMap((entry) => {
    const supplies = arriving
      .filter((task) => sowingServedBy(task, ordered)?.id === entry.id)
      .map(listedOf);
    return answers[entry.id] === undefined ? [...supplies, entry] : [entry];
  });
}

function waitingAfter(
  ordered: readonly Task[],
  listed: readonly ListedTask[],
  answers: Answers,
): readonly Task[] {
  const listedIds = new Set(listed.map((entry) => entry.id));
  const unwritableListed = ordered.some(
    (task) => listedIds.has(task.id) && couldNotBeWritten(task),
  );
  const waiting = ordered.filter(
    (task) => !listedIds.has(task.id) && answers[task.id] === undefined,
  );
  const allowed = unwritableListed ? waiting.filter((task) => !couldNotBeWritten(task)) : waiting;
  return atMostOneUnwritable(allowed);
}

function headlineOf(entry: ListedTask, task: Task | undefined): string {
  return task?.headline ?? entry.headline;
}

function rowOf(
  entry: ListedTask,
  byId: ReadonlyMap<string, Task>,
  answers: Answers,
): DayRow | null {
  const answer = answers[entry.id];
  const task = byId.get(entry.id);
  if (answer !== undefined)
    return { answer, id: entry.id, headline: headlineOf(entry, task), stage: null };
  return task === undefined ? null : { answer: null, task };
}

function cutAtMaxCards(ordered: readonly Task[]): readonly Task[] {
  return ordered.slice(0, dayListLength(ordered, couldNotBeWritten));
}

export function listDay(
  ordered: readonly Task[],
  listedToday: ListedDay | null,
  answers: Answers,
): Listing {
  const stored = listedToday === null ? [] : listedToday.tasks;
  const byId = new Map(ordered.map((task) => [task.id, task]));
  const fresh = cutAtMaxCards(atMostOneUnwritable(ordered)).map(listedOf);
  const kept =
    stored.length === 0
      ? fresh
      : withSupplies(
          withSplitBuys(
            withWeather(carriedOver(stored, ordered, answers), ordered, answers),
            ordered,
            answers,
          ),
          ordered,
          answers,
        );
  const rows = kept.flatMap((entry) => rowOf(entry, byId, answers) ?? []);
  return {
    rows,
    listed: kept,
    more: waitingAfter(ordered, kept, answers).map(listedOf),
  };
}
