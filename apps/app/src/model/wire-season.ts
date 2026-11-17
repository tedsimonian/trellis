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

export type WireCandidate = Omit<TaskCandidate, 'window_start' | 'window_end'> & {
  readonly window_start: string;
  readonly window_end: string;
};

export interface WireReplan {
  readonly saidOn: CalendarDay | null;
  readonly movedJobs: number;
  readonly added: WireReplanAdded;
}

export interface WireReplanAdded {
  readonly noun: 'space' | 'plant' | 'city';
  readonly count: number;
}

export interface WireSeededDay {
  readonly date: CalendarDay;
  readonly released: readonly WireCandidate[];
  readonly held: readonly HeldNote[];
  readonly heldByBudget: readonly string[];
  readonly withdrawn: readonly WireCandidate[];
}

export interface WireSeededSeason {
  readonly spaces: readonly GardenSpace[];
  readonly crops: Readonly<Record<string, CropRecord>>;
  readonly climate: ClimateCell;
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  readonly timeInvestment: TimeInvestment | null;
  readonly replan: WireReplan | null;
  readonly days: readonly WireSeededDay[];
}
