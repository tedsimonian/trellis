import {
  calendarOf,
  type CalendarDay,
  type MonthKey,
  formatIsoDate,
  type GardenSpace,
  type Planting,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { latestSeasonEnd, seasonEndedOn } from '@trellis/task-engine';

import {
  crossesAYear,
  monthKey,
  monthKeyAfter,
  monthName,
  monthNameWithYear,
  shortYear,
  yearOf,
} from '../model/calendar';
import { drawn } from '../model/drawn';
import { freezingFigures } from '../day/frost';
import { candidatesById, placeOf, seasonPosition, type Season } from '../model/season';
import { chosenAnyway } from '../garden/chosen-anyway';
import { sowingClosedOn } from '../garden/sowing-closed';
import { completions, type AnswerLog, type Completion } from '../model/answer-log';
import { revivedCard, type AnsweredCards } from '../model/answered-cards';
import {
  NOTHING_FILED,
  NOTHING_WRITTEN,
  PLANNED_IT_ANYWAY,
  STOPPED_ASKING_FOR_TASKS,
  STOPPED_PLANNING_A_SOWING,
  STOPPED_PLANNING_WORK,
  chapterCount,
  choseItAnyway,
  choseItAnywayNote,
  endedUnseenNote,
  nothingCameOf,
  nothingCameOfNote,
  saidEndingHeadline,
  saidEndingNote,
  sowingTimeRanOut,
  sowingTimeRanOutNote,
  type ChapterPlacing,
} from './copy';

const CHANGED_RULES: ReadonlyMap<string, string> = new Map();

const FIRSTS_OF_THE_YEAR: ReadonlySet<string> = new Set();

export interface DiaryEntry {
  readonly id: string;
  readonly date: CalendarDay;
  readonly headline: string;
  readonly note: string;
  readonly freezing: readonly string[];
  readonly place: string | null;
  readonly firstOfYear: boolean;
}

export interface DiaryFailureEntry extends DiaryEntry {
  readonly changed: string;
}

export type DiaryRow =
  | {
      readonly kind: 'chapter';
      readonly key: MonthKey;
      readonly name: string;
      readonly count: string;
    }
  | { readonly kind: 'entry'; readonly entry: DiaryEntry }
  | { readonly kind: 'failure'; readonly entry: DiaryFailureEntry }
  | { readonly kind: 'today'; readonly date: CalendarDay }
  | { readonly kind: 'quiet'; readonly sentence: string };

export interface StripMonth {
  readonly key: MonthKey;
  readonly label: string;
  readonly year: string | null;
  readonly name: string;
  readonly current: boolean;
}

export interface DiaryChrome {
  readonly strip: readonly StripMonth[];
  readonly daysLeft: number;
}

function diaryLines(task: Task): { readonly headline: string; readonly note: string } | null {
  if (task.diary_headline === null) return null;
  return { headline: task.diary_headline, note: task.diary_note };
}

function entryFor(
  completion: Completion,
  candidates: ReadonlyMap<string, TaskCandidate>,
  season: Season,
  units: UnitPreferences,
): BookEntry | null {
  const candidate = candidates.get(completion.taskId);
  if (candidate === undefined) return null;
  const task = drawn(candidate, candidate.window_start, units);
  const lines = diaryLines(task);
  if (lines === null) return null;
  return {
    entry: {
      id: completion.taskId,
      date: completion.effectiveOn,
      headline: lines.headline,
      note: lines.note,
      freezing: freezingFigures(task, units),
      place: placeOf(season, candidate),
      firstOfYear: FIRSTS_OF_THE_YEAR.has(completion.taskId),
    },
    changed: CHANGED_RULES.get(completion.taskId) ?? null,
  };
}

const ENDING_KEY = ':came-to-nothing';

function seasonEndsOn(season: Season, space: GardenSpace, planting: Planting): CalendarDay {
  return planting.last_clear_night ?? seasonEndedOn(season.climate, calendarOf(space), planting);
}

function endingNote(planting: Planting): string {
  return planting.last_clear_night === undefined
    ? nothingCameOfNote(planting.started_on ?? null)
    : endedUnseenNote(planting.last_clear_night);
}

function endingOf(
  planting: Planting,
  space: GardenSpace,
  season: Season,
  today: CalendarDay,
): BookEntry | null {
  const crop = season.crops.get(planting.crop_slug);
  const on = seasonEndsOn(season, space, planting);
  if (crop === undefined || on > today) return null;
  return {
    entry: {
      id: `${planting.id}${ENDING_KEY}`,
      date: on,
      headline: nothingCameOf(crop.common_name.toLowerCase()),
      note: endingNote(planting),
      freezing: [],
      place: space.name,
      firstOfYear: false,
    },
    changed: STOPPED_PLANNING_WORK,
  };
}

function endingsOf(season: Season, today: CalendarDay): readonly BookEntry[] {
  return season.spaces.flatMap((space) => endingsIn(space, season, today));
}

function endingsIn(space: GardenSpace, season: Season, today: CalendarDay): readonly BookEntry[] {
  return space.plantings
    .filter((planting) => planting.status === 'failed' && planting.ended_said_on === undefined)
    .map((planting) => endingOf(planting, space, season, today))
    .filter((book): book is BookEntry => book !== null);
}

const SAID_ENDING_KEY = ':said-ending';

function saidEndingOf(planting: Planting, space: GardenSpace, season: Season): BookEntry | null {
  const crop = season.crops.get(planting.crop_slug);
  const on = planting.ended_said_on;
  if (crop === undefined || on === undefined) return null;
  const headline = saidEndingHeadline(planting.status, crop.common_name.toLowerCase());
  if (headline === null) return null;
  return {
    entry: {
      id: `${planting.id}${SAID_ENDING_KEY}`,
      date: on,
      headline,
      note: saidEndingNote(planting.status, space.name),
      freezing: [],
      place: space.name,
      firstOfYear: false,
    },
    changed: STOPPED_ASKING_FOR_TASKS,
  };
}

function saidEndingsOf(season: Season): readonly BookEntry[] {
  return season.spaces.flatMap((space) =>
    space.plantings
      .map((planting) => saidEndingOf(planting, space, season))
      .filter((book): book is BookEntry => book !== null),
  );
}

const CLOSED_SOWING_KEY = ':sowing-time-ran-out';

function closingOf(
  planting: Planting,
  space: GardenSpace,
  season: Season,
  today: CalendarDay,
): BookEntry | null {
  const crop = season.crops.get(planting.crop_slug);
  const on = sowingClosedOn(planting, crop, season.climate, space, space.containers, today);
  if (crop === undefined || on === null) return null;
  return {
    entry: {
      id: `${planting.id}${CLOSED_SOWING_KEY}`,
      date: on,
      headline: sowingTimeRanOut(crop.common_name.toLowerCase()),
      note: sowingTimeRanOutNote(on),
      freezing: [],
      place: space.name,
      firstOfYear: false,
    },
    changed: STOPPED_PLANNING_A_SOWING,
  };
}

const CHOSEN_ANYWAY_KEY = ':chosen-anyway';

function chosenAnywayOf(
  planting: Planting,
  space: GardenSpace,
  season: Season,
  units: UnitPreferences,
): BookEntry | null {
  const crop = season.crops.get(planting.crop_slug);
  const struggle = chosenAnyway(planting, crop, space, season.climate, units);
  if (crop === undefined || struggle === null) return null;
  return {
    entry: {
      id: `${planting.id}${CHOSEN_ANYWAY_KEY}`,
      date: planting.stage_entered_on,
      headline: choseItAnyway(crop.common_name.toLowerCase()),
      note: choseItAnywayNote(struggle.reason),
      freezing: [],
      place: space.name,
      firstOfYear: false,
    },
    changed: PLANNED_IT_ANYWAY,
  };
}

function chosenAnywaysOf(season: Season, units: UnitPreferences): readonly BookEntry[] {
  return season.spaces.flatMap((space) =>
    space.plantings
      .map((planting) => chosenAnywayOf(planting, space, season, units))
      .filter((book): book is BookEntry => book !== null),
  );
}

function closingsOf(season: Season, today: CalendarDay): readonly BookEntry[] {
  return season.spaces.flatMap((space) =>
    space.plantings
      .map((planting) => closingOf(planting, space, season, today))
      .filter((book): book is BookEntry => book !== null),
  );
}

interface BookEntry {
  readonly entry: DiaryEntry;
  readonly changed: string | null;
}

function rowFor(book: BookEntry): DiaryRow {
  const changed = book.changed;
  if (changed === null) return { kind: 'entry', entry: book.entry };
  return { kind: 'failure', entry: { ...book.entry, changed } };
}

export interface Written {
  readonly log: AnswerLog;
  readonly cards: AnsweredCards;
}

function answeredCandidates(
  season: Season,
  cards: AnsweredCards,
): ReadonlyMap<string, TaskCandidate> {
  const held = new Map(Object.entries(cards).map(([id, card]) => [id, revivedCard(card)]));
  for (const [id, candidate] of candidatesById(season)) held.set(id, candidate);
  return held;
}

function entriesOf(
  season: Season,
  { log, cards }: Written,
  today: CalendarDay,
  units: UnitPreferences,
): readonly BookEntry[] {
  const candidates = answeredCandidates(season, cards);
  const answered = completions(log)
    .map((completion) => entryFor(completion, candidates, season, units))
    .filter((book): book is BookEntry => book !== null);
  const unasked = [
    ...endingsOf(season, today),
    ...saidEndingsOf(season),
    ...closingsOf(season, today),
    ...chosenAnywaysOf(season, units),
  ];
  return [...answered, ...unasked].sort((left, right) =>
    left.entry.date.localeCompare(right.entry.date),
  );
}

function chapterKeys(
  books: readonly BookEntry[],
  today: CalendarDay,
  strip: readonly MonthKey[],
): readonly MonthKey[] {
  const keys = new Set(books.map((book) => monthKey(book.entry.date)));
  keys.add(monthKey(today));
  for (const key of strip) keys.add(key);
  return [...keys].sort((left, right) => left.localeCompare(right));
}

function inMonthOf(books: readonly BookEntry[], key: MonthKey): readonly BookEntry[] {
  return books.filter((book) => monthKey(book.entry.date) === key);
}

function placingOf(key: MonthKey, today: CalendarDay): ChapterPlacing {
  const current = monthKey(today);
  if (key === current) return 'current';
  return key < current ? 'behind' : 'ahead';
}

function chapterRow(key: MonthKey, books: readonly BookEntry[], today: CalendarDay): DiaryRow {
  const inMonth = inMonthOf(books, key);
  const first = inMonth[0]?.entry.date ?? firstOfMonth(key);
  return {
    kind: 'chapter',
    key,
    name: monthName(first),
    count: chapterCount(inMonth.length, placingOf(key, today)),
  };
}

function chapterRows(
  key: MonthKey,
  books: readonly BookEntry[],
  today: CalendarDay,
  bookEmpty: boolean,
): readonly DiaryRow[] {
  const inMonth = inMonthOf(books, key);
  const rows: DiaryRow[] = [chapterRow(key, books, today)];
  if (key !== monthKey(today)) {
    rows.push(...inMonth.map(rowFor));
    return rows;
  }
  rows.push(...inMonth.filter((book) => book.entry.date < today).map(rowFor));
  rows.push({ kind: 'today', date: today });
  const filedToday = inMonth.filter((book) => book.entry.date >= today);
  if (filedToday.length === 0) {
    rows.push({ kind: 'quiet', sentence: bookEmpty ? NOTHING_FILED : NOTHING_WRITTEN });
  }
  rows.push(...filedToday.map(rowFor));
  return rows;
}

function firstOfMonth(key: MonthKey): CalendarDay {
  return `${key}-01` as CalendarDay;
}

const STRIP_MONTHS = 7;

function lastMonthAhead(season: Season, today: CalendarDay): MonthKey {
  const current = monthKey(today);
  const year = Number(yearOf(today));
  if (Number.isNaN(year)) return current;
  const ends = monthKey(formatIsoDate(latestSeasonEnd(season.climate, season.spaces, year)));
  return ends < current ? current : ends;
}

function monthsAhead(season: Season, today: CalendarDay): readonly MonthKey[] {
  const last = lastMonthAhead(season, today);
  const keys: MonthKey[] = [];
  let key = monthKey(today);
  while (key <= last && keys.length < STRIP_MONTHS) {
    keys.push(key);
    key = monthKeyAfter(key, 1);
  }
  return keys;
}

function monthsBehind(season: Season, today: CalendarDay, room: number): readonly MonthKey[] {
  if (room <= 0) return [];
  const current = monthKey(today);
  const behind = [...new Set(season.days.map((day) => monthKey(day.date)))]
    .filter((key) => key < current)
    .sort((left, right) => left.localeCompare(right));
  return behind.slice(-room);
}

function stripOf(season: Season, today: CalendarDay): readonly StripMonth[] {
  const ahead = monthsAhead(season, today);
  const keys = [...monthsBehind(season, today, STRIP_MONTHS - ahead.length), ...ahead];
  const currentKey = monthKey(today);
  const named = crossesAYear(keys.map(firstOfMonth));
  return keys.map((key) => ({
    key,
    label: monthName(firstOfMonth(key)).slice(0, 'MAR'.length),
    year: named ? shortYear(firstOfMonth(key)) : null,
    name: named ? monthNameWithYear(firstOfMonth(key)) : monthName(firstOfMonth(key)),
    current: key === currentKey,
  }));
}

export function bookChrome(season: Season, today: CalendarDay): DiaryChrome {
  return { strip: stripOf(season, today), daysLeft: seasonPosition(season, today).daysLeft };
}

export function bookRows(
  season: Season,
  written: Written,
  today: CalendarDay,
  units: UnitPreferences,
): readonly DiaryRow[] {
  const entries = entriesOf(season, written, today, units);
  const bookEmpty = entries.length === 0;
  const strip = stripOf(season, today).map((month) => month.key);
  return chapterKeys(entries, today, strip).flatMap((key) =>
    chapterRows(key, entries, today, bookEmpty),
  );
}
