import {
  defaultUnitPreferences,
  temperatureUnitSchema,
  unitSystemSchema,
  weeklyTimeBudgetSchema,
  type GardenSpace,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';

export const GARDEN_FLAG_OPTIONS = {
  length: { type: 'string' },
  temperature: { type: 'string' },
  'time-budget': { type: 'string' },
} as const;

export interface UnitFlags {
  readonly length?: string | undefined;
  readonly temperature?: string | undefined;
}

export function unitPreferencesFrom(
  space: GardenSpace,
  { length, temperature }: UnitFlags = {},
): UnitPreferences {
  const fallback = defaultUnitPreferences(space.location.country);
  return {
    length: length === undefined ? fallback.length : unitSystemSchema.parse(length),
    temperature:
      temperature === undefined ? fallback.temperature : temperatureUnitSchema.parse(temperature),
  };
}

export function timeBudgetFrom(given: string | undefined): WeeklyTimeBudget | null {
  return given === undefined ? null : weeklyTimeBudgetSchema.parse(given);
}
