import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  ClimateCell,
  Forecast,
  GardenSpace,
  HeldNote,
  TaskCandidate,
  TimeInvestment,
} from '@trellis/domain';

/** A candidate as it crosses a boundary that cannot carry a Date. */
export type WireCandidate = Omit<TaskCandidate, 'window_start' | 'window_end'> & {
  readonly window_start: string;
  readonly window_end: string;
};

/** What the last rebuild of a plan moved, which is the one thing a re-plan owes the gardener. */
export interface WireReplan {
  /**
   * The day the line about this rebuild was first said, or null for never.
   *
   * It moves one way: never said, then said on this date, and never rewritten.
   * The day the rebuild happened is not recorded, because keying the line to it
   * loses the line for a gardener who adds a space in the evening and does not
   * open the day again before midnight.
   */
  readonly saidOn: CalendarDay | null;
  /** How many jobs already promised changed the day or the window they sat on. */
  readonly movedJobs: number;
  /** What the gardener added or moved, which the sentence names. */
  readonly added: WireReplanAdded;
}

/** What the gardener had just added, or the city they moved to, when the plan was rebuilt. */
export interface WireReplanAdded {
  /** Which noun the sentence takes. */
  readonly noun: 'space' | 'plant' | 'city';
  /** How many of them, counted the way the moved jobs are. */
  readonly count: number;
}

/** One day of the seeded season, and what the engine released into it. */
export interface WireSeededDay {
  readonly date: CalendarDay;
  readonly released: readonly WireCandidate[];
  /**
   * What the day decided not to ask for, filtered to the closed vocabulary.
   *
   * Never the engine's own sentence: only a value `held.ts` in `@trellis/domain`
   * closes reaches a phone. See `SeededDay` in `packages/task-engine`.
   */
  readonly held: readonly HeldNote[];
  /**
   * The jobs the weekly budget held back on this day and had not released by
   * its end, each named by its hold key. Never drawn: a rebuild reads it to
   * learn how long each job has already waited.
   */
  readonly heldByBudget: readonly string[];
  /**
   * What this day released and a later rebuild took back. Never drawn, but kept
   * because a card that went out goes on spending its slot of the gardener's
   * week. See `SeededDay` in `packages/task-engine`.
   */
  readonly withdrawn: readonly WireCandidate[];
}

/** The whole seeded season, as the generator wrote it down. */
export interface WireSeededSeason {
  /** The gardener's spaces, in the order they were added. */
  readonly spaces: readonly GardenSpace[];
  /** The curated record for every crop this garden has planted, keyed by slug. */
  readonly crops: Readonly<Record<string, CropRecord>>;
  /** The cell the season was planned against, after the terrain guard. */
  readonly climate: ClimateCell;
  /** What the terrain guard said about this place, or null where it said nothing. */
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  /** How much time the gardener said they would give, or null where nobody asked. */
  readonly timeInvestment: TimeInvestment | null;
  /** What the last rebuild moved, or null for a plan built once and left alone. */
  readonly replan: WireReplan | null;
  readonly days: readonly WireSeededDay[];
}
