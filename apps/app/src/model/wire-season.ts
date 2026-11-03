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
  /** The day the line was first said, or null for never. Set once, never rewritten. */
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
  /** What the day decided not to ask for, as the closed vocabulary in `held.ts` of `@trellis/domain`. */
  readonly held: readonly HeldNote[];
  /** Hold keys of the jobs the weekly budget held back all day. Never drawn. */
  readonly heldByBudget: readonly string[];
  /** What this day released and a later rebuild took back. Never drawn. */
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
