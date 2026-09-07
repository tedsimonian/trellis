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

/**
 * The two account answers a command line run states, read at the edge.
 *
 * Both are the gardener's and never the engine's, which is why they are read
 * here beside the clock rather than decided anywhere inside a rule.
 */

/**
 * The unit settings this run states its figures in.
 *
 * The default is the one amendment A6 gives the garden's own country, so a
 * Minneapolis fixture prints what a Minneapolis gardener would be shown.
 * `--length` and `--temperature` override either half independently, which is
 * what makes the two settings visibly independent from the command line.
 *
 * @param space - The garden being simulated, which carries its country.
 * @returns The two settings.
 */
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

/**
 * The weekly time budget this run plans against, or null where none is stated.
 *
 * `--time-budget ten_minutes|thirty_minutes|one_hour|two_hours|hour_plus` is
 * onboarding step 4 on the command line, and it is the only lever that changes
 * how many jobs one gardener is handed in a week. The list is the catalogue's
 * own, low to high, and the flag is parsed by `weeklyTimeBudgetSchema`,
 * which the enumeration catalogue generates, rather than against this sentence,
 * so a band added there is accepted here on the day it lands and only these
 * words go stale.
 *
 * Absent means null rather than the lowest band. The flow's own fallback for a
 * refused question is the lowest band, but that is a rule about a gardener who
 * declined to answer; a fixture has no gardener behind it to decline, so a run
 * with no flag leaves the per-day and per-space caps to do the work exactly as
 * they always have.
 *
 * @returns The band, or null.
 */
export function timeBudgetFrom(): WeeklyTimeBudget | null {
  const given = argument('time-budget');
  return given === undefined ? null : weeklyTimeBudgetSchema.parse(given);
}
