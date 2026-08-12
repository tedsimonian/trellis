import type { GardenSpace, TaskCandidate, UnitPreferences } from '@trellis/domain';
import { synthesise } from '@trellis/task-engine';

import { daysBetween, monthKey, monthName } from '../day/calendar';
import { freezingFigures } from '../day/frost';
import { candidatesById, spaceIn, type Season } from '../day/season';
import { completions, type AnswerLog, type Completion } from '../record/answers';
import { NOTHING_FILED, NOTHING_WRITTEN, chapterCount } from './copy';

/**
 * The diary, as a value.
 *
 * **One book for the whole garden.** Entries are filed by date and never by bed
 * or by pot, which is the one decision this screen exists to hold: a tomato that
 * moves from a kitchen sill to a porch step to a raised bed over one season
 * would break a per-place diary into three, and the gardener would lose the
 * ability to read their own year as a single story. So the place is a line under
 * the note, never the scope of the screen, and there is no filter here of any
 * kind.
 *
 * **The product writes the entries, and the gardener's answers are what release
 * them.** A job the gardener said they did files one dated entry, in the past
 * tense, out of the same template the task itself was written from. Nothing is
 * generated at completion time and no figure is invented: the entry states the
 * numbers the task carried, rendered in whichever units the account is set to.
 *
 * **The design system's diary draws six kinds of entry and this draws four of
 * them.** The record and the today mark were here already; the failure entry and
 * the first-of-the-year badge are declared below and are dormant, each with the
 * table it is waiting on named. The weather line and the photo plate are absent
 * on purpose and are not declared at all: nothing joins an observation history
 * to this lane, and there is nowhere in the product to keep a photograph.
 *
 * The whole book is a pure function of the season, the answer log and a day, so
 * every rule below is testable without a device or a renderer.
 */

/** Days in a week, for saying how far into the season the gardener is. */
const DAYS_PER_WEEK = 7;

/**
 * The rule the product changed after a job went wrong, keyed by that job.
 *
 * **Empty in this build, and that is a statement about the data rather than a
 * placeholder.** Two things have to exist before an entry can be written in this
 * voice, and neither does.
 *
 * The first is the record itself. `diary_entries` in migration 0005 is where a
 * failure would live: it carries `kind`, so `stage_change` and
 * `engine_assumption` are told apart from a job the gardener did, and it carries
 * `actor`, which its own comment says is there so an assumption renders "in two
 * visually distinct voices" with "a one-tap correction". The app reads no such
 * table. It derives the whole book from the answer log and the season, and the
 * answer log holds two answers: the work happened, or not today. Neither is a
 * failure, and neither is a rule change.
 *
 * The second is the sentence. The diary never writes a line of its own: every
 * entry comes out of the template the task was written from, which is what
 * `entryFor` refuses to work around. No template in the catalogue is written in
 * the failure voice and none carries a rule that changed, so there is nothing
 * for this to say even where a job could be shown to have gone wrong.
 *
 * The row is drawn and waiting. When those entries arrive this reads them and
 * the lane picks them up with nothing else moving.
 */
const CHANGED_RULES: ReadonlyMap<string, string> = new Map();

/**
 * The jobs whose entry is the year's first sprouting, flowering or fruiting.
 *
 * **Empty in this build, for the same reason and a second one on top.**
 *
 * `planting_stage_events` in migration 0003 is what decides a first: one row per
 * move along the spine, with `from_stage`, `to_stage` and the `evidence` behind
 * it, so the earliest row of the year naming a `to_stage` is the first of that
 * year. The app has no reader for that table and nothing local that stands in
 * for it. What the season carries is `current_stage_key` and `stage_entered_on`,
 * which say where a planting stands now and when it got there: a planting that
 * has moved on has already overwritten the day it reached the stage before, so
 * the snapshot cannot be walked backwards into the history the badge needs.
 *
 * A completion cannot stand in for one either. Sprouting is not a job, so no
 * answer the gardener gives records it, and inferring it from a sowing the
 * gardener confirmed would be the product deciding a seed came up because it was
 * planted.
 */
const FIRSTS_OF_THE_YEAR: ReadonlySet<string> = new Set();

/** One dated entry. */
export interface DiaryEntry {
  /** The identifier of the job it records, which is what makes the row stable. */
  readonly id: string;
  /** The day the work happened, in `YYYY-MM-DD` form. */
  readonly date: string;
  /** The past-tense line, as the template wrote it. */
  readonly headline: string;
  /** The sentence under it, carrying the figure the work was done to. */
  readonly note: string;
  /**
   * Every figure in that sentence which is at or below freezing, as it is
   * written there.
   *
   * A dated entry states the figures the work was done to, so it can state a
   * frost. Which of them is freezing is decided on the stored value rather than
   * on the sentence, so a change to the temperature setting re-writes the note
   * and this list together and neither can go stale against the other.
   */
  readonly freezing: readonly string[];
  /** Where it happened. A line under the note, never a way to file. */
  readonly place: string | null;
  /**
   * True where this entry is the year's first sprouting, flowering or fruiting.
   *
   * The badge the design system draws over the headline in the growth ink. It
   * is a fact about the garden rather than about the job, which is why it sits
   * on the entry rather than making a row kind of its own: an entry either
   * carries the mark or it does not, and everything else about it is unchanged.
   *
   * Always false in this build. See `FIRSTS_OF_THE_YEAR` for what decides it and
   * why the app cannot know it yet.
   */
  readonly firstOfYear: boolean;
}

/**
 * An entry that records something going wrong, and what the product did about it.
 *
 * The design system's `failure` variant: the headline in the late ink, and under
 * the note the rule that changed. Its own card is explicit that the third part
 * is what earns the surface its name: "What happened, why, and what we changed.
 * The third line is what makes it a diary rather than a log."
 */
export interface DiaryFailureEntry extends DiaryEntry {
  /** The rule that changed as a result, stated as a rule and never as an apology. */
  readonly changed: string;
}

/** One row of the lane, in the order it is drawn. */
export type DiaryRow =
  | {
      readonly kind: 'chapter';
      readonly key: string;
      readonly name: string;
      /** How many entries the chapter holds, as its own heading states it. */
      readonly count: string;
    }
  | { readonly kind: 'entry'; readonly entry: DiaryEntry }
  /**
   * A dated entry in the product's second voice, which is what the failure
   * variant is. See `CHANGED_RULES` for what fills it.
   */
  | { readonly kind: 'failure'; readonly entry: DiaryFailureEntry }
  | { readonly kind: 'today'; readonly date: string }
  /** What the book says where there is nothing to draw. Never an apology. */
  | { readonly kind: 'quiet'; readonly sentence: string };

/** One month of the strip across the top, which says where in the season this is. */
export interface StripMonth {
  readonly key: string;
  readonly label: string;
  readonly current: boolean;
}

/**
 * Everything the screen knows before the answer log has been read.
 *
 * It is separate from the rows because the design system draws it immediately:
 * the title, the line under it and the month strip come from the season, which
 * is a bundled module, and only the entries have to wait on device storage.
 */
export interface DiaryChrome {
  readonly strip: readonly StripMonth[];
  /** Whole weeks since the season's first day, counting from one. */
  readonly weeksIn: number;
}

/**
 * Where a job happened, in the gardener's own words for the place.
 *
 * The container the planting sits in, because that is the thing a person walks
 * up to. A job that belongs to the whole space rather than to one planting says
 * the space instead, and a job whose planting has since gone says nothing rather
 * than guessing.
 */
function placeOf(candidate: TaskCandidate, season: Season): string | null {
  const space = spaceIn(season, candidate.garden_space_id);
  return space === null ? null : placeInSpace(candidate, space);
}

/**
 * The same, once the space the job belongs to has been found.
 *
 * Split off so neither half carries five branches, which is where the
 * complexity gate bites an unexported helper. See the gate policy in
 * `CLAUDE.md`.
 */
function placeInSpace(candidate: TaskCandidate, space: GardenSpace): string | null {
  if (candidate.planting_id === null) return space.name;
  const planting = space.plantings.find((each) => each.id === candidate.planting_id);
  if (planting === undefined) return null;
  return space.containers.find((each) => each.id === planting.container_id)?.label ?? space.name;
}

/**
 * One entry, or null when the job it records files none.
 *
 * Two reasons for null and they are different facts. A log written against an
 * older season can name a job this build has never heard of, and the product has
 * no words for a task it cannot find; dropping the row is the honest answer,
 * because inventing a sentence for it would be exactly the thing the template
 * catalogue exists to prevent.
 *
 * The second is `observe.confirm`, which carries no diary pair at all. Answering
 * a question is not something that happened in the garden: it is how the record
 * of something else gets settled, and the entry it settles is the missed job's
 * own, filed on the day the gardener named. A book that also wrote "checked the
 * beetroot" beside "watered the beetroot" would be the log the design system's
 * diary card says a diary must not become.
 */
function entryFor(
  completion: Completion,
  candidates: ReadonlyMap<string, TaskCandidate>,
  season: Season,
  units: UnitPreferences,
): DiaryEntry | null {
  const candidate = candidates.get(completion.taskId);
  if (candidate === undefined) return null;
  // The instant is only ever `created_at` on the synthesised task, which the
  // diary does not read. The window's own start is the honest value to hand it:
  // it is a property of the job rather than a clock this module went looking for.
  const task = synthesise(candidate, candidate.window_start, units);
  if (task.diary_headline === null || task.diary_note === null) return null;
  return {
    id: completion.taskId,
    date: completion.effectiveOn,
    headline: task.diary_headline,
    note: task.diary_note,
    freezing: freezingFigures(task, units),
    place: placeOf(candidate, season),
    firstOfYear: FIRSTS_OF_THE_YEAR.has(completion.taskId),
  };
}

/**
 * The row one entry becomes: an ordinary record, or the second voice.
 *
 * The whole of the difference is whether the product changed a rule off the back
 * of it, because that is what the design system's failure variant is: the same
 * dated entry, in the late ink, with the rule under the note.
 *
 * @param entry - The entry.
 * @returns The row it is drawn as.
 */
function rowFor(entry: DiaryEntry): DiaryRow {
  const changed = CHANGED_RULES.get(entry.id);
  if (changed === undefined) return { kind: 'entry', entry };
  return { kind: 'failure', entry: { ...entry, changed } };
}

/** Every entry the log releases, oldest day first. */
function entriesOf(season: Season, log: AnswerLog, units: UnitPreferences): readonly DiaryEntry[] {
  const candidates = candidatesById(season);
  return completions(log)
    .map((completion) => entryFor(completion, candidates, season, units))
    .filter((entry): entry is DiaryEntry => entry !== null)
    .sort((left, right) => left.date.localeCompare(right.date));
}

/** The month keys the book has chapters for, in order, always including today's. */
function chapterKeys(entries: readonly DiaryEntry[], today: string): readonly string[] {
  const keys = new Set(entries.map((entry) => monthKey(entry.date)));
  keys.add(monthKey(today));
  return [...keys].sort((left, right) => left.localeCompare(right));
}

/** What a chapter's heading says, given everything the month holds. */
function chapterRow(key: string, entries: readonly DiaryEntry[], today: string): DiaryRow {
  const inMonth = entries.filter((entry) => monthKey(entry.date) === key);
  const first = inMonth[0]?.date ?? today;
  return {
    kind: 'chapter',
    key,
    name: monthName(first),
    count: chapterCount(inMonth.length, key === monthKey(today)),
  };
}

/** The rows one chapter contributes, with the today mark inside the current one. */
function chapterRows(
  key: string,
  entries: readonly DiaryEntry[],
  today: string,
  bookEmpty: boolean,
): readonly DiaryRow[] {
  const inMonth = entries.filter((entry) => monthKey(entry.date) === key);
  const rows: DiaryRow[] = [chapterRow(key, entries, today)];
  if (key !== monthKey(today)) {
    rows.push(...inMonth.map(rowFor));
    return rows;
  }
  // The current chapter carries the mark that separates what happened from the
  // day the gardener is standing in, and today's own entries sit under it.
  rows.push(...inMonth.filter((entry) => entry.date < today).map(rowFor));
  rows.push({ kind: 'today', date: today });
  const filedToday = inMonth.filter((entry) => entry.date >= today);
  if (filedToday.length === 0) {
    rows.push({ kind: 'quiet', sentence: bookEmpty ? NOTHING_FILED : NOTHING_WRITTEN });
  }
  rows.push(...filedToday.map(rowFor));
  return rows;
}

/** The months the season spans, which is what the strip across the top states. */
function stripOf(season: Season, today: string): readonly StripMonth[] {
  const dates = season.days.map((day) => day.date);
  const spanned = new Set([...dates.map(monthKey), monthKey(today)]);
  const currentKey = monthKey(today);
  return [...spanned]
    .sort((left, right) => left.localeCompare(right))
    .map((key) => ({
      key,
      // Three letters, which is what the strip has room for. The step's own case
      // transform does the rest, so the label is never shouted here.
      label: monthName(`${key}-01`).slice(0, 'MAR'.length),
      current: key === currentKey,
    }));
}

/** Whole weeks since the season's first day, counting the current one from one. */
function weeksInto(season: Season, today: string): number {
  const first = season.days[0]?.date;
  if (first === undefined) return 1;
  const days = daysBetween(first, today) ?? 0;
  return Math.floor(Math.max(0, days) / DAYS_PER_WEEK) + 1;
}

/**
 * What the screen draws before it has read anything off the device.
 *
 * @param season - The seeded season.
 * @param today - The day the book ends on, in `YYYY-MM-DD` form.
 * @returns The strip and how far into the season this is.
 */
export function bookChrome(season: Season, today: string): DiaryChrome {
  return { strip: stripOf(season, today), weeksIn: weeksInto(season, today) };
}

/**
 * The lane itself: every chapter, every entry and the mark for today.
 *
 * @param season - The seeded season, which is where the jobs come from.
 * @param log - Everything the gardener has answered.
 * @param today - The day the book ends on, in `YYYY-MM-DD` form.
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The rows, in the order they are drawn.
 */
export function bookRows(
  season: Season,
  log: AnswerLog,
  today: string,
  units: UnitPreferences,
): readonly DiaryRow[] {
  const entries = entriesOf(season, log, units);
  const bookEmpty = entries.length === 0;
  return chapterKeys(entries, today).flatMap((key) => chapterRows(key, entries, today, bookEmpty));
}
