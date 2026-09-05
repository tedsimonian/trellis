import type { GardenSpace, Planting, TaskCandidate } from '@trellis/domain';

import { dayAndShortMonth } from '../day/calendar';
import { jobKey } from '../day/day';
import { spaceIn, type Season } from '../day/season';
import { measured, type TableFigure } from '../figures';
import { settledTasks, type AnswerLog } from '../record/answers';

import {
  ACCOUNT_CLOSING,
  ACCOUNT_NAME,
  ASK_BY_KIND,
  BLOCK_HEADING,
  COULD_NOT,
  LAST_SPACE_ROW,
  PLACE_CLOSING,
  PLANT_CLOSING,
  ROW_NAME,
  WORDS_BY_KIND,
  stillHereSentence,
} from './copy';
import { isTheOnlySpace } from './gone';
import { typedNameFor, type TypedName } from './typed-name';

/**
 * What the screen that stands between a gardener and something going says.
 *
 * `component-confirm-destructive.html` draws one card with four callers on it,
 * and the captain settled on 24 August 2026 that every destructive option in
 * the application gets one. The frame never changes: the ask, a ruled block
 * saying what goes with it, the act, the way back. What a caller fills in is
 * the thing being named, the counted rows, the closing sentence and the two
 * labels, and nothing else on the screen is a caller's to set.
 *
 * This is the decisions half, so every count is worked out here and
 * `screens/removal-screen.tsx` draws what it is handed. The counts are read off
 * the season and the answer log rather than described, because the card is
 * explicit that this is the screen where figures matter most: *a lot of your
 * garden* is not a consequence a gardener can weigh and *9 plants* is.
 */

/** Which of the four things is about to go. */
export type RemovalKind = 'account' | 'space' | 'container' | 'planting';

/**
 * What is being taken out, as a route carries it.
 *
 * Identifiers rather than the things themselves, because the screen is pushed
 * over a tab that goes on rebuilding its own season behind it: a space handed
 * over whole would be the space as it stood when the row was pressed, and the
 * counts under the ask would then be a claim about a garden that has moved.
 */
export type Removal =
  | { readonly kind: 'account' }
  | { readonly kind: 'space'; readonly spaceId: string }
  | { readonly kind: 'container'; readonly spaceId: string; readonly containerId: string }
  | { readonly kind: 'planting'; readonly spaceId: string; readonly plantingId: string };

/** Everything the screen draws, decided. */
export interface RemovalAsk {
  /** The question at the top, at `actionTitle`. */
  readonly ask: string;
  /** The heading on the ruled block. */
  readonly heading: string;
  /** The counted rows inside it. A row that would read nought is not here. */
  readonly rows: readonly TableFigure[];
  /** The one sentence under them. */
  readonly closing: string;
  /** The upper control, which names the act. */
  readonly act: string;
  /** What that control says while the write is in the air. */
  readonly working: string;
  /** The lower control, which names what stays. */
  readonly wayBack: string;
  /**
   * What the failure card says.
   *
   * One card and one heading, because there is one thing to say about a failure
   * here: nothing was written and the thing is exactly as it was. A deletion
   * that wrote the account away and could not take the sign-in with it is not
   * this, and does not come back here at all; see `RemovalOutcome` in
   * `write.ts`.
   *
   * The sentence under it is one of two, and `failureFor` below says why.
   */
  readonly failure: RemovalCardWords;
  /**
   * The words the gardener has to type first, or null where this caller asks
   * for none.
   *
   * Only the account asks. See `typedNameFor` in `typed-name.ts` for why the
   * other three do not, and `useRemoval` for the half that makes the act
   * control inert rather than merely drawn shut.
   */
  readonly typedName: TypedName | null;
}

/** The two facts a failure card carries: what I could not do, and what is true. */
export interface RemovalCardWords {
  readonly heading: string;
  readonly sentence: string;
}

/** What the row this screen was opened from is about, for the counting below. */
interface Subject {
  /** The gardener's own name for it, or the crop's for a plant. */
  readonly name: string;
  readonly rows: readonly TableFigure[];
}

/** A counted row, or nothing at all where the count is nought. */
function countedRow(name: string, count: number): readonly TableFigure[] {
  if (count === 0) return [];
  return [{ name, answer: [measured(String(count))] }];
}

/**
 * How many jobs the plan still holds for one thing, folded the way the sheet
 * folds them.
 *
 * Days from today forward, because *still planned* is a claim about work that
 * has not happened yet and a job the gardener was handed in March is not part of
 * what taking a bed out costs them in August. Answered jobs are out for the same
 * reason, and the fold is `jobKey` rather than the candidate identifier because
 * a watering job re-issued every morning is one job and not ninety.
 *
 * @param season - The season on the device.
 * @param log - Everything the gardener has answered.
 * @param today - Today, in `YYYY-MM-DD` form.
 * @param about - Whether a candidate is about the thing being taken out.
 * @returns The count.
 */
function jobsStillPlanned(
  season: Season,
  log: AnswerLog,
  today: string,
  about: (candidate: TaskCandidate) => boolean,
): number {
  const settled = settledTasks(log);
  const jobs = new Set<string>();
  for (const day of season.days) {
    if (day.date < today) continue;
    for (const candidate of day.released) {
      if (settled.has(candidate.id) || !about(candidate)) continue;
      jobs.add(jobKey(candidate));
    }
  }
  return jobs.size;
}

/** How many plants stand in a space, which is what each group says it holds. */
function plantsIn(plantings: readonly Planting[]): number {
  return plantings.reduce((total, planting) => total + planting.quantity, 0);
}

/** How many containers a space holds, which is what each record says it stands for. */
function containersIn(space: GardenSpace): number {
  return space.containers.reduce((total, container) => total + container.quantity, 0);
}

/** The whole account: every space, every plant and every entry in the book. */
function accountSubject(season: Season, entries: number): Subject {
  const plants = season.spaces.reduce((total, space) => total + plantsIn(space.plantings), 0);
  return {
    name: ACCOUNT_NAME,
    rows: [
      ...countedRow(ROW_NAME.spaces, season.spaces.length),
      ...countedRow(ROW_NAME.plants, plants),
      ...countedRow(ROW_NAME.entries, entries),
    ],
  };
}

/** One garden space, and everything standing in it. */
function spaceSubject(season: Season, log: AnswerLog, today: string, space: GardenSpace): Subject {
  const jobs = jobsStillPlanned(
    season,
    log,
    today,
    (candidate) => candidate.garden_space_id === space.id,
  );
  return {
    name: space.name,
    rows: [
      ...countedRow(ROW_NAME.containers, containersIn(space)),
      ...countedRow(ROW_NAME.standing, plantsIn(space.plantings)),
      ...countedRow(ROW_NAME.jobs, jobs),
    ],
  };
}

/** One container, and the plants standing in it. */
function containerSubject(
  season: Season,
  log: AnswerLog,
  today: string,
  space: GardenSpace,
  containerId: string,
): Subject | null {
  const container = space.containers.find((row) => row.id === containerId);
  if (container === undefined) return null;
  const inside = space.plantings.filter((planting) => planting.container_id === containerId);
  const ids = new Set(inside.map((planting) => planting.id));
  const jobs = jobsStillPlanned(
    season,
    log,
    today,
    (candidate) => candidate.planting_id !== null && ids.has(candidate.planting_id),
  );
  return {
    name: container.label,
    rows: [...countedRow(ROW_NAME.standing, plantsIn(inside)), ...countedRow(ROW_NAME.jobs, jobs)],
  };
}

/**
 * One planting: the day it went in, and what is still planned for it.
 *
 * The sown row is the one row on this screen that is not a count, and it is left
 * out for a plant that has not been sown, which is the same rule a count of
 * nought follows: a plant the gardener chose and has not put in has no day to
 * name, and a row reading nothing would be the screen filling a gap.
 */
function plantingSubject(
  season: Season,
  log: AnswerLog,
  today: string,
  space: GardenSpace,
  plantingId: string,
): Subject | null {
  const planting = space.plantings.find((row) => row.id === plantingId);
  if (planting === undefined) return null;
  const crop = season.crops.get(planting.crop_slug);
  if (crop === undefined) return null;
  const sown = planting.started_on;
  const jobs = jobsStillPlanned(
    season,
    log,
    today,
    (candidate) => candidate.planting_id === plantingId,
  );
  return {
    name: crop.common_name.toLowerCase(),
    rows: [...(sown === undefined ? [] : [sownRow(sown)]), ...countedRow(ROW_NAME.jobs, jobs)],
  };
}

/** The day a plant went in, written the way every date past this week is. */
function sownRow(sown: string): TableFigure {
  return { name: ROW_NAME.sown, answer: [measured(dayAndShortMonth(sown))] };
}

/**
 * What the card says where the act stopped, which is one of two sentences.
 *
 * Almost always the one about signal, because almost always that is true: the
 * write is the only thing that can refuse, a garden is a place with no signal in
 * it, and the failure really does clear when the gardener is back in range.
 *
 * **A gardener's only garden space is the one act that refuses for a reason no
 * signal clears**, so it says the reason and the way out instead. That sentence
 * is `LAST_SPACE_ROW.under` read back rather than a second copy of the same
 * words: it is what the row that opened this screen already says, so the two
 * cannot come apart, and offering a retry against it would be the failure that
 * `garden/read-failure.ts` was corrected for one screen along, which is a dead
 * end drawn as something to press again.
 *
 * The refusal itself is `theLastBedStays` in `write.ts` and never this. This
 * decides a sentence, and a sentence is not a guarantee; both read
 * `isTheOnlySpace` rather than counting the garden of their own.
 *
 * @param season - The season on the device.
 * @param removal - What is being taken out.
 * @param name - What the thing is called.
 * @returns The two lines of the card.
 */
function failureFor(season: Season, removal: Removal, name: string): RemovalCardWords {
  if (removal.kind === 'space' && isTheOnlySpace(season.spaces)) {
    return { heading: COULD_NOT, sentence: LAST_SPACE_ROW.under };
  }
  return { heading: COULD_NOT, sentence: stillHereSentence(name) };
}

/** The closing sentence, which is the one structural difference between the callers. */
function closingFor(kind: RemovalKind): string {
  if (kind === 'account') return ACCOUNT_CLOSING;
  return kind === 'planting' ? PLANT_CLOSING : PLACE_CLOSING;
}

/** The thing being taken out, counted, or null where the season no longer holds it. */
function subjectOf(
  season: Season,
  log: AnswerLog,
  today: string,
  removal: Removal,
  entries: number,
): Subject | null {
  if (removal.kind === 'account') return accountSubject(season, entries);
  const space = spaceIn(season, removal.spaceId);
  if (space === null) return null;
  if (removal.kind === 'space') return spaceSubject(season, log, today, space);
  if (removal.kind === 'container') {
    return containerSubject(season, log, today, space, removal.containerId);
  }
  return plantingSubject(season, log, today, space, removal.plantingId);
}

/** Everything one reading of this screen is built from. */
export interface RemovalAskInput {
  readonly season: Season;
  readonly log: AnswerLog;
  /** Today, in the garden's own calendar, as `YYYY-MM-DD`. */
  readonly today: string;
  readonly removal: Removal;
  /**
   * How many entries the gardener's book holds.
   *
   * Passed in rather than counted here, because the book is built from the
   * season and the log by `diary/book.ts` and a second count of it would be a
   * second answer to what an entry is. It is read only by the account, which is
   * the one caller whose diary really does go.
   */
  readonly diaryEntries: number;
}

/**
 * What this screen says about what is about to go.
 *
 * @param input - The season, the answer log, today and what is being removed.
 * @returns The screen, or null where the season no longer holds the thing.
 */
export function removalAsk(input: RemovalAskInput): RemovalAsk | null {
  const { removal } = input;
  const subject = subjectOf(input.season, input.log, input.today, removal, input.diaryEntries);
  if (subject === null) return null;
  const words = WORDS_BY_KIND[removal.kind];
  return {
    ask: ASK_BY_KIND[removal.kind](subject.name),
    heading: BLOCK_HEADING,
    rows: subject.rows,
    closing: closingFor(removal.kind),
    act: words.act,
    working: words.working,
    wayBack: words.wayBack,
    failure: failureFor(input.season, removal, subject.name),
    typedName: typedNameFor(removal.kind),
  };
}
