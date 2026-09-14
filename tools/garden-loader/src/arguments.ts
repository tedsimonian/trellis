import { argument } from '@trellis/config';
import {
  defaultUnitPreferences,
  temperatureUnitSchema,
  unitSystemSchema,
  weeklyTimeBudgetSchema,
  type GardenSpace,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';

export function unitPreferencesFrom(space: GardenSpace): UnitPreferences {
  const fallback = defaultUnitPreferences(space.location.country);
  const length = argument('length');
  const temperature = argument('temperature');
  return {
    length: length === undefined ? fallback.length : unitSystemSchema.parse(length),
    temperature:
      temperature === undefined ? fallback.temperature : temperatureUnitSchema.parse(temperature),
  };
}

export function timeBudgetFrom(): WeeklyTimeBudget | null {
  const given = argument('time-budget');
  return given === undefined ? null : weeklyTimeBudgetSchema.parse(given);
}
