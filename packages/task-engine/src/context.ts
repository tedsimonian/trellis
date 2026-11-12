import {
  type CalendarDay,
  type HeldReason,
  isContainerResting,
  parseIsoDate,
  type TaskFamily,
} from '@trellis/domain';
import type {
  ClimateCell,
  ForecastDays,
  ForecastReading,
  GardenSpace,
  Planting,
  Task,
  UnitPreferences,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import type { HeldSince } from './held.js';

export type ForecastReach = 'reaches_today' | 'stops_short_of_today';

export const RECENT_RELEASE_DAYS = 14;

export interface WeatherBefore {
  readonly days: ForecastDays;
  readonly rows: 'as_issued' | 'as_measured';
}

export interface NeighbouringSpace {
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
}

export interface GenerationContext {
  readonly at: Date;
  /** Hermes does not ship Intl everywhere, so the garden's own day arrives already answered. */
  readonly today: CalendarDay;
  readonly units: UnitPreferences;
  readonly space: GardenSpace;
  readonly otherSpaces?: readonly NeighbouringSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  readonly forecast: ForecastReading;
  readonly forecastReach: ForecastReach;
  /** The weather rows for the days already gone, where the caller has them. */
  readonly weatherBefore?: WeatherBefore;
  /** The days a sensor measured, already written into the forecast's recent rain. */
  readonly sensorRainDays?: readonly CalendarDay[];
  readonly minutesAWeek: number | null;
  readonly openTasks: readonly Task[];
  readonly completedInWindow?: readonly Task[];
  /** Released in the last RECENT_RELEASE_DAYS and never withdrawn or superseded, answered or not. */
  readonly recentlyReleased: readonly Task[];
  readonly answered: ReadonlySet<string>;
  readonly notYet?: ReadonlySet<string>;
  readonly unanswered: readonly Task[];
  readonly toldTooLate: ReadonlySet<string>;
  readonly releasedToday: number;
  readonly releasedThisWeek: number;
  readonly cardsThisWeek?: readonly Task[];
  readonly heldSince?: HeldSince;
}

export function passDay(context: GenerationContext): Date {
  return parseIsoDate(context.today);
}

export interface ResolvedPlanting {
  readonly planting: Planting;
  readonly crop: CropRecord;
}

export function resolvePlantings(context: GenerationContext): readonly ResolvedPlanting[] {
  const resting = new Set(
    context.space.containers.filter(isContainerResting).map((container) => container.id),
  );
  const resolved: ResolvedPlanting[] = [];
  for (const planting of context.space.plantings) {
    if (resting.has(planting.container_id)) continue;
    const crop = context.crops.get(planting.crop_slug);
    if (crop !== undefined) resolved.push({ planting, crop });
  }
  return resolved;
}

export interface HeldCandidate {
  readonly family: TaskFamily;
  readonly crop_slug: string;
  readonly planting_id: string;
  readonly reason: string;
  readonly said: string | null;
  readonly note: HeldReason | null;
  readonly about_day: string | null;
}
