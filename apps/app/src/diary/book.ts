import {
  frostRegimeOf,
  type CalendarDay,
  type MonthKey,
  formatIsoDate,
  type GardenSpace,
  type Planting,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { coveredDiary, latestSeasonEnd, seasonEndedOn } from '@trellis/task-engine';

import {
  crossesAYear,
  DEVICE_DATE_ORDER,
  monthKey,
  monthKeyAfter,
  monthName,
  monthNameWithYear,
  shortYear,
  yearOf,
} from '../model/calendar';
import { couldNotBeWritten, drawn } from '../model/drawn';
import { freezingFigures } from '../day/frost';
import { candidatesById, placeOf, seasonPosition, type Season } from '../model/season';
import { chosenAnyway } from '../garden/shortlist/chosen-anyway';
import type { Struggle } from '../garden/shortlist/shortlist';
import { sowingRouteIsShut } from '../garden/space';
import { sowingClosedOn } from '../garden/timeline/sowing-closed';
import {
  answerKey,
  changedAnswers,
  completions,
  type AnswerLog,
  type ChangedAnswer,
  type Completion,
} from '../model/answer-log';
import { revivedCard, type AnsweredCards } from '../model/answered-cards';
import {
  ANSWER_CHANGED,
  FIRST_OF_THE_YEAR,
  NOTHING_FILED,
  NOTHING_WRITTEN,
  PLANNED_IT_ANYWAY,
  SECOND_SOWING,
  STOPPED_ASKING_FOR_TASKS,
  STOPPED_PLANNING_A_SOWING,
  WILL_BUY_A_YOUNG_PLANT,
  answerChangedNote,
  addedBoughtPlant,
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
import { firstKindOf, firstsAmong, type Milestone, type Moment } from './firsts';

const CHANGED_RULES: ReadonlyMap<string, string> = new Map();

export interface DiaryEntry {
  readonly id: string;
  readonly date: CalendarDay;
  readonly headline: string;
  readonly note: string;
  readonly freezing: readonly string[];
  readonly place: string | null;
  readonly badge: string | null;
  readonly taskToChange: string | null;
}

export interface DiaryItem {
  readonly entry: DiaryEntry;
  readonly changed: string | null;
}

export type DiaryRow =
  | {
      readonly kind: 'chapter';
      readonly key: MonthKey;
      readonly name: string;
      readonly count: string;
    }
  | {
      readonly kind: 'day';
      readonly key: string;
      readonly date: CalendarDay;
      readonly showDate: boolean;
      readonly place: string | null;
      readonly items: readonly DiaryItem[];
    }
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

function coveredLines(
  task: Task,
  units: UnitPreferences,
): { readonly headline: string; readonly note: string } | null {
  if (couldNotBeWritten(task)) return diaryLines(task);
  const covered = coveredDiary(task.template_id, task.slot_values, units, DEVICE_DATE_ORDER);
  return covered ?? diaryLines(task);
}

function answeredLines(
  completion: Completion,
  task: Task,
  units: UnitPreferences,
): { readonly headline: string; readonly note: string } | null {
  return completion.covered === true ? coveredLines(task, units) : diaryLines(task);
}

interface Answered {
  readonly candidates: ReadonlyMap<string, TaskCandidate>;
  readonly season: Season;
  readonly units: UnitPreferences;
}

function entryFor(
  completion: Completion,
  { candidates, season, units }: Answered,
  taskToChange: string | null,
): BookEntry | null {
  const candidate = candidates.get(completion.taskId);
  if (candidate === undefined) return null;
  const task = drawn(candidate, candidate.window_start, units);
  const lines = answeredLines(completion, task, units);
  if (lines === null) return null;
  const moment = momentOf(completion, candidate, season);
  return {
    entry: {
      id: answerKey(completion),
      date: completion.effectiveOn,
      headline: lines.headline,
      note: lines.note,
      freezing: freezingFigures(task, units),
      place: placeOf(season, candidate),
      badge: null,
      taskToChange,
    },
    changed: CHANGED_RULES.get(completion.taskId) ?? null,
    ...(moment === null ? {} : { moment }),
  };
}

function cropOf(season: Season, plantingId: string | null): string | null {
  if (plantingId === null) return null;
  for (const space of season.spaces) {
    const planting = space.plantings.find((found) => found.id === plantingId);
    if (planting !== undefined) return planting.crop_slug;
  }
  return null;
}

function momentOf(completion: Completion, candidate: TaskCandidate, season: Season): Moment | null {
  const kind = firstKindOf(candidate);
  const crop = cropOf(season, candidate.planting_id);
  if (kind === null || crop === null) return null;
  return {
    id: answerKey(completion),
    kind,
    group: `${yearOf(completion.effectiveOn)}:${crop}`,
  };
}

const ENDING_KEY = ':came-to-nothing';

function seasonEndsOn(season: Season, space: GardenSpace, planting: Planting): CalendarDay {
  return planting.last_clear_night ?? seasonEndedOn(season.climate, frostRegimeOf(space), planting);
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
      badge: null,
      taskToChange: null,
    },
    changed: STOPPED_ASKING_FOR_TASKS,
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
      badge: null,
      taskToChange: null,
    },
    changed: planting.status === 'harvested' ? null : STOPPED_ASKING_FOR_TASKS,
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
      badge: null,
      taskToChange: null,
    },
    changed: STOPPED_PLANNING_A_SOWING,
  };
}

const CHOSEN_ANYWAY_KEY = ':chosen-anyway';

function chosenAnywayWords(
  planting: Planting,
  cropName: string,
  struggle: Struggle,
): { readonly headline: string; readonly note: string; readonly changed: string | null } {
  if (planting.source === 'seedling' && sowingRouteIsShut(struggle)) {
    return { headline: addedBoughtPlant(cropName), note: WILL_BUY_A_YOUNG_PLANT, changed: null };
  }
  return {
    headline: choseItAnyway(cropName),
    note: choseItAnywayNote(struggle.reason),
    changed: PLANNED_IT_ANYWAY,
  };
}

function chosenAnywayOf(
  planting: Planting,
  space: GardenSpace,
  season: Season,
  units: UnitPreferences,
): BookEntry | null {
  const crop = season.crops.get(planting.crop_slug);
  const struggle = chosenAnyway(planting, crop, space, season.climate, units);
  if (crop === undefined || struggle === null) return null;
  const { changed, ...words } = chosenAnywayWords(
    planting,
    crop.common_name.toLowerCase(),
    struggle,
  );
  return {
    entry: {
      id: `${planting.id}${CHOSEN_ANYWAY_KEY}`,
      date: planting.stage_entered_on,
      ...words,
      freezing: [],
      place: space.name,
      badge: null,
      taskToChange: null,
    },
    changed,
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
  readonly moment?: Moment;
}

const BADGES: Readonly<Record<Milestone, string>> = {
  first: FIRST_OF_THE_YEAR,
  'second-sowing': SECOND_SOWING,
};

function withFirsts(
  books: readonly BookEntry[],
  standing: ReadonlySet<string>,
): readonly BookEntry[] {
  const moments = books.flatMap(({ moment }) =>
    moment !== undefined && standing.has(moment.id) ? [moment] : [],
  );
  const firsts = firstsAmong(moments);
  return books.map((book) => {
    const milestone = book.moment === undefined ? undefined : firsts.get(book.moment.id);
    return milestone === undefined
      ? book
      : { ...book, entry: { ...book.entry, badge: BADGES[milestone] } };
  });
}

function groupsOf(books: readonly BookEntry[]): readonly DiaryRow[] {
  const dates = new Map<CalendarDay, Map<string | null, BookEntry[]>>();
  for (const book of books) {
    const places = dates.get(book.entry.date) ?? new Map<string | null, BookEntry[]>();
    places.set(book.entry.place, [...(places.get(book.entry.place) ?? []), book]);
    dates.set(book.entry.date, places);
  }
  return [...dates].flatMap(([date, places]) =>
    [...places].map(([place, group], index): DiaryRow => ({
      kind: 'day',
      key: `${date}:${place ?? ''}`,
      date,
      showDate: index === 0,
      place,
      items: group.map(({ entry, changed }) => ({ entry, changed })),
    })),
  );
}

export interface Written {
  readonly log: AnswerLog;
  readonly cards: AnsweredCards;
  readonly changeable: ReadonlySet<string>;
}

function answeredCandidates(
  season: Season,
  cards: AnsweredCards,
): ReadonlyMap<string, TaskCandidate> {
  const byId = new Map(Object.entries(cards).map(([id, card]) => [id, revivedCard(card)]));
  for (const [id, candidate] of candidatesById(season)) byId.set(id, candidate);
  return byId;
}

function changeOffered(
  completion: Completion,
  standing: ReadonlySet<string>,
  { changeable }: Written,
  today: CalendarDay,
): string | null {
  const offered =
    completion.answeredOn === today &&
    changeable.has(completion.taskId) &&
    standing.has(answerKey(completion));
  return offered ? completion.taskId : null;
}

function correctionFor(change: ChangedAnswer, answered: Answered): BookEntry | null {
  const was = entryFor(change.was, answered, null);
  if (was === null) return null;
  return {
    entry: {
      ...was.entry,
      id: answerKey(change.now),
      date: change.now.answeredOn,
      headline: ANSWER_CHANGED,
      note: answerChangedNote(was.entry.headline, change.now.answer),
      freezing: [],
      badge: null,
    },
    changed: null,
  };
}

function answeredEntriesOf(
  season: Season,
  written: Written,
  standing: ReadonlySet<string>,
  today: CalendarDay,
  units: UnitPreferences,
): readonly BookEntry[] {
  const answered = { candidates: answeredCandidates(season, written.cards), season, units };
  const changes = new Map(changedAnswers(written.log).map((change) => [change.now, change]));
  return written.log.flatMap((record) => {
    const change = changes.get(record);
    const books = [
      change === undefined ? null : correctionFor(change, answered),
      record.answer === 'done'
        ? entryFor(record, answered, changeOffered(record, standing, written, today))
        : null,
    ];
    return books.filter((book): book is BookEntry => book !== null);
  });
}

function entriesOf(
  season: Season,
  written: Written,
  today: CalendarDay,
  units: UnitPreferences,
): readonly BookEntry[] {
  const standing = new Set(completions(written.log).map(answerKey));
  const answered = answeredEntriesOf(season, written, standing, today, units);
  const unasked = [
    ...endingsOf(season, today),
    ...saidEndingsOf(season),
    ...closingsOf(season, today),
    ...chosenAnywaysOf(season, units),
  ];
  const dated = [...answered, ...unasked].sort((left, right) =>
    left.entry.date.localeCompare(right.entry.date),
  );
  return withFirsts(dated, standing);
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
    rows.push(...groupsOf(inMonth));
    return rows;
  }
  rows.push(...groupsOf(inMonth.filter((book) => book.entry.date < today)));
  rows.push({ kind: 'today', date: today });
  const filedToday = inMonth.filter((book) => book.entry.date >= today);
  if (filedToday.length === 0) {
    rows.push({ kind: 'quiet', sentence: bookEmpty ? NOTHING_FILED : NOTHING_WRITTEN });
  }
  rows.push(...groupsOf(filedToday));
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
