import {
  formatIsoDate,
  type GardenSpace,
  type Planting,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { endOfTheGrowingSeason, seasonYearOf, synthesise } from '@trellis/task-engine';

import {
  crossesAYear,
  monthKey,
  monthKeyAfter,
  monthName,
  monthNameWithYear,
  shortYear,
  yearOf,
} from '../day/calendar';
import { freezingFigures } from '../day/frost';
import { candidatesById, placeOf, seasonPosition, type Season } from '../day/season';
import { chosenAnyway } from '../garden/chosen-anyway';
import { sowingClosedOn } from '../garden/sowing-closed';
import { completions, type AnswerLog, type Completion } from '../record/answers';
import {
  NOTHING_FILED,
  NOTHING_WRITTEN,
  PLANNED_IT_ANYWAY,
  STOPPED_PLANNING_A_SOWING,
  STOPPED_PLANNING_WORK,
  chapterCount,
  choseItAnyway,
  choseItAnywayNote,
  nothingCameOf,
  nothingCameOfNote,
  sowingTimeRanOut,
  sowingTimeRanOutNote,
  type ChapterPlacing,
} from './copy';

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
 * most of them.** A job the gardener said they did files one dated entry, in the
 * past tense, out of the same template the task itself was written from. Nothing
 * is generated at completion time and no figure is invented: the entry states
 * the numbers the task carried, rendered in whichever units the account is set
 * to.
 *
 * **Two entries no answer releases**, because nobody did anything and there was
 * no job to answer. Both are filed off the garden's own record instead.
 *
 * The first is a plant that came to nothing: a planting the season left `failed`
 * is a plant the first autumn frost caught short of a picking, and
 * `data/enums/planting_status.yaml` says of that status that "the diary must
 * carry why". Until 2026-08-21 nothing did, on any screen: the Garden tab called
 * the plant one plant growing and the book said nothing about it at all.
 *
 * The second is a plant whose sowing time ran out, which is the other end of the
 * same silence and the larger one. It never reaches `failed`, because it never
 * reaches `active`, so the ending above can never speak for it: a cantaloupe in
 * a Minneapolis raised bed gets one card in 245 days and a kale gets none.
 * `closingsOf` is that half and `garden/sowing-closed.ts` is the judgement
 * behind it.
 *
 * **The design system's diary draws six kinds of entry and this draws four of
 * them.** The record, the today mark and the failure entry are live; the
 * first-of-the-year badge is declared below and is dormant, with the table it is
 * waiting on named. The weather line and the photo plate are absent on purpose
 * and are not declared at all: nothing joins an observation history to this
 * lane, and there is nowhere in the product to keep a photograph.
 *
 * The whole book is a pure function of the season, the answer log and a day, so
 * every rule below is testable without a device or a renderer.
 */

/**
 * The rule the product changed after a *job* went wrong, keyed by that job.
 *
 * **Empty in this build, and that is a statement about the data rather than a
 * placeholder.** It is the half of the second voice that is still dormant, and
 * `endingsOf` below is the half that is not: a plant coming to nothing is a fact
 * about the garden, which the season carries, and a job going wrong is a fact
 * about a task, which nothing records.
 *
 * The record is what is missing. `diary_entries` in migration 0005 is where a
 * job's own failure would live: it carries `kind`, so `stage_change` and
 * `engine_assumption` are told apart from a job the gardener did, and it carries
 * `actor`, which its own comment says is there so an assumption renders "in two
 * visually distinct voices" with "a one-tap correction". The app reads no such
 * table. The answer log it reads instead holds two answers, the work happened or
 * not today, and neither is a job going wrong.
 *
 * The sentence is missing too, and for a reason that does not apply to a plant:
 * an entry about a job comes out of the template that job was written from,
 * which is what `entryFor` refuses to work around, and no template in the
 * catalogue is written in the failure voice. A plant that came to nothing has no
 * template because it was never a task, so its three lines are written in
 * `diary/copy.ts` instead.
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
  /**
   * Its year in the elided form, or null where the strip does not span more than
   * one.
   *
   * A second line under the month rather than words beside it, and the room is
   * what settles that: at the 360dp floor a strip of eight chips gives each one
   * 29dp, a three-letter month is already 27.48dp of it and `Aug '26` is
   * 49.65dp, so no inline form fits at any width the strip is drawn at. The
   * elided year is 19.29dp against the narrowest month's 24.57dp, so the year
   * line can never be what decides how wide a chip has to be. Measured through
   * `layout/text-advance.ts` on the face the visual harness pins; `book.test.ts`
   * holds both figures.
   *
   * The apostrophe carries the whole of the meaning. A bare `26` under a month
   * reads as the twenty-sixth of it, and the diary draws exactly that stack in
   * its own date margin one row below this strip.
   *
   * Null on every chip of a strip inside one year, so a book that has never
   * crossed one is drawn exactly as it was.
   */
  readonly year: string | null;
  /**
   * The month's own name in full, which is what the control is named by.
   *
   * The chip is drawn with three letters because that is what the strip has room
   * for, and three letters is not a name to read out. It carries the year
   * wherever the strip spans more than one, for the reason the chip's own second
   * line does: two chips twelve months apart are otherwise one name twice.
   */
  readonly name: string;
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
  /**
   * How many days of growing this garden still has.
   *
   * `seasonPosition`'s answer and never a second count. It was which week of the
   * season today fell in until the captain's playtest of 5 September 2026, and
   * before 25 August 2026 it was whole weeks since `season.days[0].date`, which
   * is the plan's own first day rather than the season's. It is days rather than
   * weeks because the last part-week has to be sayable, and `growingLeft` in
   * `season/copy.ts` is the one place a count of days becomes words.
   */
  readonly daysLeft: number;
}

/**
 * The two lines a task files, or null for the one family that files none.
 *
 * That family is `observe.confirm`, which carries no diary pair at all.
 * Answering a question is not something that happened in the garden: it is how
 * the record of something else gets settled, and the entry it settles is the
 * missed job's own, filed on the day the gardener named. A book that also wrote
 * "checked the beetroot" beside "watered the beetroot" would be the log the
 * design system's diary card says a diary must not become.
 *
 * Lifted out of `entryFor` so the pair is narrowed once rather than tested in
 * one place and read in another, which is also what keeps that function under
 * the complexity gate.
 *
 * @param task - The synthesised task.
 * @returns Its headline and note, or null.
 */
function diaryLines(task: Task): { readonly headline: string; readonly note: string } | null {
  if (task.diary_headline === null || task.diary_note === null) return null;
  return { headline: task.diary_headline, note: task.diary_note };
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
 * The second is a family that files nothing at all, which is `diaryLines`.
 */
function entryFor(
  completion: Completion,
  candidates: ReadonlyMap<string, TaskCandidate>,
  season: Season,
  units: UnitPreferences,
): BookEntry | null {
  const candidate = candidates.get(completion.taskId);
  if (candidate === undefined) return null;
  // The instant is only ever `created_at` on the synthesised task, which the
  // diary does not read. The window's own start is the honest value to hand it:
  // it is a property of the job rather than a clock this module went looking for.
  const task = synthesise(candidate, candidate.window_start, units);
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

/**
 * What the identifier of an ending is built from.
 *
 * The planting's own identifier and this suffix. A planting comes to nothing
 * once, so the pair is stable across every rebuild of the book, and the suffix
 * is what keeps it out of the task identifiers every other entry is keyed on.
 */
const ENDING_KEY = ':came-to-nothing';

/**
 * The day the season ends for one plant, which is the day it was ended on.
 *
 * **The engine's own date and never a second one.** `endOfTheGrowingSeason` is
 * the median first autumn frost, which is the day `replaySeason` walks its plan
 * to, the day the season sheet counts its weeks to, and the day `end.ts` ends a
 * tender plant on. Reading it here rather than storing a day beside the status
 * is what stops the book and the plan disagreeing about when a season stopped.
 *
 * **The year is the plant's own and never the plan's.** It was read off
 * `season.days[0].date` until 24 August 2026, which agreed with `seasonYearOf`
 * in `packages/task-engine/src/end.ts` only while the plan kept every day it had
 * ever held. Two things move that first day into a later year: the restore path,
 * which plans from a fresh forecast, and the trim in `season/trim.ts`, which
 * keeps only the current season's plan days. Under either one a plant that died
 * in the autumn of 2027 was dated by the 2028 frost, so the book carried nothing
 * at all for the whole of 2028 and then filed an entry a year after the plant
 * died. There is one reading of it now and it is the engine's.
 *
 * @param season - The season, for the climate cell it was planned against.
 * @param planting - The plant whose ending is being dated.
 * @returns The day, as `YYYY-MM-DD`.
 */
function seasonEndsOn(season: Season, planting: Planting): string {
  return formatIsoDate(endOfTheGrowingSeason(season.climate, seasonYearOf(planting)));
}

/**
 * One plant that came to nothing, as the entry that says so.
 *
 * Null where the crop has no curated record, which is the same refusal every
 * other surface makes for the same reason: there is no name to put in the
 * sentence, and that is not a reason to drop the rest of the book. Null too
 * where the plant's own season has not ended yet, because the garden's status
 * and the app's clock are settled by two different hooks and a book that stated
 * a plant would come to nothing would be a prediction.
 *
 * @param planting - The planting the season left `failed`.
 * @param space - The space it stood in, which is the line under the note.
 * @param season - The season, for the curated record and the climate cell.
 * @param today - The day the book ends on, as `YYYY-MM-DD`.
 * @returns The entry and the rule that changed, or null.
 */
function endingOf(
  planting: Planting,
  space: GardenSpace,
  season: Season,
  today: string,
): BookEntry | null {
  const crop = season.crops.get(planting.crop_slug);
  const on = seasonEndsOn(season, planting);
  if (crop === undefined || on > today) return null;
  return {
    entry: {
      id: `${planting.id}${ENDING_KEY}`,
      date: on,
      headline: nothingCameOf(crop.common_name.toLowerCase()),
      note: nothingCameOfNote(planting.started_on ?? null),
      // No figure, so nothing to mark. The frost that ended it is a percentile
      // of a climate cell rather than a temperature anybody measured, and
      // printing one would be the book inventing the night.
      freezing: [],
      // The space's own name, which is what every other entry's place line is.
      // Never optional on a space, so there is nothing to fall back to.
      place: space.name,
      firstOfYear: false,
    },
    changed: STOPPED_PLANNING_WORK,
  };
}

/**
 * Every plant the season ended without a harvest, as entries in the second
 * voice.
 *
 * **Read off the garden rather than off the answer log**, because nobody
 * answered anything: the plant stopped and the product stopped asking. The
 * status is written on the device by `season/grown.ts` on the morning the season
 * end passes, so an entry exists only once the thing it states has happened.
 *
 * Nothing is filed ahead of today. The status and the clock are settled by two
 * different hooks, so a frame where the garden has run past the day being drawn
 * is possible, and a book that stated a plant would come to nothing would be the
 * product predicting a death.
 *
 * @param season - The season, which carries the garden and its climate cell.
 * @param today - The day the book ends on, in `YYYY-MM-DD` form.
 * @returns One entry per plant that came to nothing, in no particular order.
 */
function endingsOf(season: Season, today: string): readonly BookEntry[] {
  return season.spaces.flatMap((space) => endingsIn(space, season, today));
}

/** The endings in one space, which is where a planting finds its place line. */
function endingsIn(space: GardenSpace, season: Season, today: string): readonly BookEntry[] {
  return space.plantings
    .filter((planting) => planting.status === 'failed')
    .map((planting) => endingOf(planting, space, season, today))
    .filter((book): book is BookEntry => book !== null);
}

/**
 * What the identifier of a closed sowing is built from.
 *
 * The same shape `ENDING_KEY` has and for the same reason: a crop's sowing time
 * runs out once, so the pair is stable across every rebuild of the book, and the
 * suffix keeps it out of both the task identifiers and the endings.
 */
const CLOSED_SOWING_KEY = ':sowing-time-ran-out';

/**
 * One plant whose every way of starting ran out, as the entry that says so.
 *
 * Null on a plant that still has a window ahead of it, on a bought plant, on one
 * already in the ground, and on a crop the catalogue has no record for, which is
 * the same refusal every other surface makes for the same reason.
 *
 * @param planting - The planting.
 * @param space - The space it was going into, which is the line under the note.
 * @param season - The season, for the curated record and the climate cell.
 * @param today - The day the book ends on, in `YYYY-MM-DD` form.
 * @returns The entry and the rule that changed, or null.
 */
function closingOf(
  planting: Planting,
  space: GardenSpace,
  season: Season,
  today: string,
): BookEntry | null {
  const crop = season.crops.get(planting.crop_slug);
  const on = sowingClosedOn(planting, crop, season.climate, space.exposure, today);
  if (crop === undefined || on === null) return null;
  return {
    entry: {
      id: `${planting.id}${CLOSED_SOWING_KEY}`,
      // The day the window shut, which is the day the product decided it rather
      // than the day the book happened to be opened. `sowingOutlookFor` holds a
      // window open on its own closing date, so this day is always behind today
      // and the book never files anything ahead of itself.
      date: on,
      headline: sowingTimeRanOut(crop.common_name.toLowerCase()),
      note: sowingTimeRanOutNote(on),
      // No figure, so nothing to mark. The date is a calendar day rather than a
      // measurement, and a sowing window carries no temperature of its own.
      freezing: [],
      place: space.name,
      firstOfYear: false,
    },
    changed: STOPPED_PLANNING_A_SOWING,
  };
}

/**
 * What the identifier of a crop taken anyway is built from.
 *
 * The same shape `CLOSED_SOWING_KEY` has and for the same reason: a crop is
 * chosen once, so the pair is stable across every rebuild of the book, and the
 * suffix keeps it out of the task identifiers, the endings and the closings.
 */
const CHOSEN_ANYWAY_KEY = ':chosen-anyway';

/**
 * One plant the gardener was warned about and took, as the entry that says so.
 *
 * Null on every plant that was simply offered, which is nearly all of them, and
 * on one already in the ground; `chosen-anyway.ts` holds both refusals and the
 * reason for the second.
 *
 * @param planting - The planting.
 * @param space - The space it went into, which is the line under the note.
 * @param season - The season, for the curated record and the climate cell.
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The entry and the rule that changed, or null.
 */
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
      // The day the crop was chosen, which is the day the gardener read the
      // reason. `scenario-plant-list.html` names that day rather than leaving it
      // to the book: "files the reason in the diary on the day it was chosen".
      date: planting.stage_entered_on,
      headline: choseItAnyway(crop.common_name.toLowerCase()),
      note: choseItAnywayNote(struggle.reason),
      // The figures in the reason are counts of days, which the units layer does
      // not render, and there is no temperature in it to mark.
      freezing: [],
      place: space.name,
      firstOfYear: false,
    },
    changed: PLANNED_IT_ANYWAY,
  };
}

/**
 * Every plant the gardener took against the advice, as the entries that say so.
 *
 * @param season - The season, which carries the garden and its climate cell.
 * @param units - The gardener's two unit settings.
 * @returns One entry per plant that carried a reason when it was chosen.
 */
function chosenAnywaysOf(season: Season, units: UnitPreferences): readonly BookEntry[] {
  return season.spaces.flatMap((space) =>
    space.plantings
      .map((planting) => chosenAnywayOf(planting, space, season, units))
      .filter((book): book is BookEntry => book !== null),
  );
}

/**
 * Every plant whose sowing time ran out, as entries in the second voice.
 *
 * **Read off the garden and the calendar rather than off the answer log**, for
 * the reason the endings above are: nobody answered anything, because there was
 * never a job to answer. The engine has written the reason on every one of those
 * days and thrown it away; this is the one surface besides the chip that says it
 * out loud.
 *
 * @param season - The season, which carries the garden and its climate cell.
 * @param today - The day the book ends on, in `YYYY-MM-DD` form.
 * @returns One entry per plant the calendar shut the door on.
 */
function closingsOf(season: Season, today: string): readonly BookEntry[] {
  return season.spaces.flatMap((space) =>
    space.plantings
      .map((planting) => closingOf(planting, space, season, today))
      .filter((book): book is BookEntry => book !== null),
  );
}

/**
 * One entry on its way into the lane, with the rule that changed beside it.
 *
 * The pair rather than the entry alone, because the two things that fill the
 * second voice are found in two different places and neither of them is the
 * entry: a job's rule would come from `CHANGED_RULES` and a plant's comes from
 * the ending itself. Carrying it here means `rowFor` asks one question rather
 * than consulting a table for one kind of row and a property for the other.
 */
interface BookEntry {
  readonly entry: DiaryEntry;
  /** The rule that changed, or null on an ordinary record. */
  readonly changed: string | null;
}

/**
 * The row one entry becomes: an ordinary record, or the second voice.
 *
 * The whole of the difference is whether the product changed a rule off the back
 * of it, because that is what the design system's failure variant is: the same
 * dated entry, in the late ink, with the rule under the note.
 *
 * @param book - The entry and whatever rule it changed.
 * @returns The row it is drawn as.
 */
function rowFor(book: BookEntry): DiaryRow {
  const changed = book.changed;
  if (changed === null) return { kind: 'entry', entry: book.entry };
  return { kind: 'failure', entry: { ...book.entry, changed } };
}

/**
 * Every entry the book holds, oldest day first.
 *
 * Three sources and one lane. What the gardener answered, what the season ended
 * without being answered, and what the calendar shut the door on; all three are
 * dated facts about the same garden and the design system's diary draws them as
 * one run of entries.
 */
function entriesOf(
  season: Season,
  log: AnswerLog,
  today: string,
  units: UnitPreferences,
): readonly BookEntry[] {
  const candidates = candidatesById(season);
  const answered = completions(log)
    .map((completion) => entryFor(completion, candidates, season, units))
    .filter((book): book is BookEntry => book !== null);
  const unasked = [
    ...endingsOf(season, today),
    ...closingsOf(season, today),
    ...chosenAnywaysOf(season, units),
  ];
  return [...answered, ...unasked].sort((left, right) =>
    left.entry.date.localeCompare(right.entry.date),
  );
}

/**
 * The month keys the book has chapters for, in order.
 *
 * Every month the strip draws a chip for is one of them, because a chip is a
 * control now and a control has to land somewhere. A month the book holds
 * nothing for still gets its chapter, and the heading is what says so: the
 * gardener asked a question and an empty answer is still an answer.
 */
function chapterKeys(
  books: readonly BookEntry[],
  today: string,
  strip: readonly string[],
): readonly string[] {
  const keys = new Set(books.map((book) => monthKey(book.entry.date)));
  keys.add(monthKey(today));
  for (const key of strip) keys.add(key);
  return [...keys].sort((left, right) => left.localeCompare(right));
}

/** The entries one chapter holds, which three of the rules below each need. */
function inMonthOf(books: readonly BookEntry[], key: string): readonly BookEntry[] {
  return books.filter((book) => monthKey(book.entry.date) === key);
}

/** Where one chapter sits against the day the gardener is standing in. */
function placingOf(key: string, today: string): ChapterPlacing {
  const current = monthKey(today);
  if (key === current) return 'current';
  return key < current ? 'behind' : 'ahead';
}

/** What a chapter's heading says, given everything the month holds. */
function chapterRow(key: string, books: readonly BookEntry[], today: string): DiaryRow {
  const inMonth = inMonthOf(books, key);
  // A month ahead of today holds nothing at all, so there is no entry to read a
  // name off and the key's own first day is what names it.
  const first = inMonth[0]?.entry.date ?? firstOfMonth(key);
  return {
    kind: 'chapter',
    key,
    name: monthName(first),
    count: chapterCount(inMonth.length, placingOf(key, today)),
  };
}

/** The rows one chapter contributes, with the today mark inside the current one. */
function chapterRows(
  key: string,
  books: readonly BookEntry[],
  today: string,
  bookEmpty: boolean,
): readonly DiaryRow[] {
  const inMonth = inMonthOf(books, key);
  const rows: DiaryRow[] = [chapterRow(key, books, today)];
  if (key !== monthKey(today)) {
    rows.push(...inMonth.map(rowFor));
    return rows;
  }
  // The current chapter carries the mark that separates what happened from the
  // day the gardener is standing in, and today's own entries sit under it.
  rows.push(...inMonth.filter((book) => book.entry.date < today).map(rowFor));
  rows.push({ kind: 'today', date: today });
  const filedToday = inMonth.filter((book) => book.entry.date >= today);
  if (filedToday.length === 0) {
    rows.push({ kind: 'quiet', sentence: bookEmpty ? NOTHING_FILED : NOTHING_WRITTEN });
  }
  rows.push(...filedToday.map(rowFor));
  return rows;
}

/** The first day of a month, which is what every form of its name is read off. */
function firstOfMonth(key: string): string {
  return `${key}-01`;
}

/**
 * How many months the strip has room for.
 *
 * Measured rather than chosen. At the 360dp floor the block's own track is
 * `layout.containerMin` 300 less a `layout.screenGutter` 20 each side, which is
 * 260dp, and the chips sit in a row with a `space['2xs']` 4dp gap between them.
 * Seven chips are 33.71dp each and the widest three-letter month, `Mar` at
 * 29.40dp, fits inside that; an eighth takes each chip to 29.00dp, which `Mar`
 * and `May` at 29.21dp both overflow. Measured through
 * `layout/text-advance.ts` on the face the visual harness pins, which is the
 * same reading `StripMonth.year`'s own figures were taken with.
 *
 * A cap is needed rather than hedged: the Seville cell states a 325 day growing
 * season, so a strip reaching the whole of one there would carry twelve months.
 */
export const STRIP_MONTHS = 7;

/** The month the growing season ends in, which is how far ahead the strip reaches. */
function lastMonthAhead(season: Season, today: string): string {
  const current = monthKey(today);
  const year = Number(yearOf(today));
  if (Number.isNaN(year)) return current;
  // The same figure `seasonPosition` counts the growing left against, which is
  // the median first autumn frost. Past it there is no growing and the plan
  // holds nothing, so it is the honest far end of the question the chips ask.
  const ends = monthKey(formatIsoDate(endOfTheGrowingSeason(season.climate, year)));
  return ends < current ? current : ends;
}

/** Today's month and every month ahead of it, up to the end of the growing season. */
function monthsAhead(season: Season, today: string): readonly string[] {
  const last = lastMonthAhead(season, today);
  const keys: string[] = [];
  let key = monthKey(today);
  while (key <= last && keys.length < STRIP_MONTHS) {
    keys.push(key);
    key = monthKeyAfter(key, 1);
  }
  return keys;
}

/** Whatever room is left over, filled backward with the months the plan holds. */
function monthsBehind(season: Season, today: string, room: number): readonly string[] {
  if (room <= 0) return [];
  const current = monthKey(today);
  const behind = [...new Set(season.days.map((day) => monthKey(day.date)))]
    .filter((key) => key < current)
    .sort((left, right) => left.localeCompare(right));
  return behind.slice(-room);
}

/**
 * The months the strip states, which every one of which opens its own chapter.
 *
 * **It reaches forward from today first**, because that is the question a
 * gardener asks of a strip: what is coming, and is there anything in it. It
 * stops at the end of the growing season rather than at the end of the plan,
 * and whatever room is left over is filled backward with the months the plan
 * already holds. A plain last seven months was refused: in a twelve-month
 * growing season read in January eleven of them are ahead, so today's own month
 * would fall off the strip it is meant to mark.
 *
 * A month the strip has no room for is still reachable, because the lane holds
 * every chapter the book has and the strip is an indicator rather than a filter.
 *
 * **A chip names its own year wherever the strip spans more than one.** The plan
 * keeps the days behind the season the gardener is standing in, so a book opened
 * a year on drew `May Jun Apr May` with two chips twelve months apart and
 * nothing to tell them apart.
 */
function stripOf(season: Season, today: string): readonly StripMonth[] {
  const ahead = monthsAhead(season, today);
  const keys = [...monthsBehind(season, today, STRIP_MONTHS - ahead.length), ...ahead];
  const currentKey = monthKey(today);
  const named = crossesAYear(keys.map(firstOfMonth));
  return keys.map((key) => ({
    key,
    // Three letters, which is what the strip has room for. The step's own case
    // transform does the rest, so the label is never shouted here.
    label: monthName(firstOfMonth(key)).slice(0, 'MAR'.length),
    year: named ? shortYear(firstOfMonth(key)) : null,
    name: named ? monthNameWithYear(firstOfMonth(key)) : monthName(firstOfMonth(key)),
    current: key === currentKey,
  }));
}

/**
 * What the screen draws before it has read anything off the device.
 *
 * @param season - The seeded season.
 * @param today - The day the book ends on, in `YYYY-MM-DD` form.
 * @returns The strip and how much growing the garden has left.
 */
export function bookChrome(season: Season, today: string): DiaryChrome {
  return { strip: stripOf(season, today), daysLeft: seasonPosition(season, today).daysLeft };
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
  const entries = entriesOf(season, log, today, units);
  const bookEmpty = entries.length === 0;
  const strip = stripOf(season, today).map((month) => month.key);
  return chapterKeys(entries, today, strip).flatMap((key) =>
    chapterRows(key, entries, today, bookEmpty),
  );
}
