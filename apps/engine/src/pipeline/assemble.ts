import { loadEnv } from '@trellis/config';
import { climateCellKey } from '@trellis/climate/pure';
import type { GenerationContext } from '@trellis/task-engine';
import { frostProviderFor, fetchForecast } from '@trellis/weather/pure';
import {
  minutesAWeekOf,
  readForecast,
  unitPreferencesOf,
  type Forecast,
  type TimeInvestment,
  type UnitPreferences,
} from '@trellis/domain';

import { readClimateCell } from '../read/climate.js';
import { readOwnedSpaceIds, readSpaceState, type SpaceState } from '../read/space.js';
import {
  countReleasedThisWeek,
  countReleasedToday,
  readOpenTasks,
  readUnansweredTasks,
} from '../read/tasks.js';
import type { EngineClient } from '../supabase.js';
import { calendarDayIn, zonedDayBounds } from '../timezone.js';

/**
 * Context assembly: the pure read that everything downstream is a function of.
 *
 * Section 5.1's first box. The generator, the validator and synthesis all take
 * what this produces and nothing else, so a pass is reproducible from it and the
 * same three steps run behind the cron and behind the forecast event.
 */

/** Everything one pass needs, and the two facts worth reporting beside it. */
export interface AssembledPass {
  readonly context: GenerationContext;
  readonly state: SpaceState;
  /** What the terrain guard said about the climate cell, or null where it was silent. */
  readonly climateWarning: string | null;
  /** Where the weather came from, in a form a person can check. */
  readonly forecast: Forecast;
}

/**
 * The gardener's own units, from the two independent settings their profile holds.
 *
 * Either half is null on an account nobody has answered for, which migration
 * 0035 made the row able to say, and `unitPreferencesOf` fills it with the unit
 * the figure is stored in. Every sentence `promote.ts` writes onto a task is
 * rendered from this, and so is the frost interrupt, so this is where the
 * gardener's choice arrives on every surface the server writes.
 *
 * Exported because that makes it provable: `notify/the-units-a-gardener-chose.test.ts`
 * drives real gardeners through `readSpaceState` and this, so the mapping is
 * held up by the sentence that comes out rather than by the compiler alone.
 *
 * @param state - The garden the pass is for, as the engine read it.
 * @returns The two units every figure the pass writes is rendered in.
 */
export function unitsFrom(state: SpaceState): UnitPreferences {
  return unitPreferencesOf(state.profile.length_unit_system, state.profile.temperature_unit);
}

/**
 * The week the gardener said they would give, out of the three columns it is.
 *
 * The profile row holds an amount, a unit and a period, and the planner reasons
 * in minutes a week, so this is where the pass crosses between them. It is
 * `minutesAWeekOf` and nothing else, said here so the read and the crossing sit
 * beside the units they arrive with rather than inline in the context.
 *
 * Never null on this road, unlike every other caller of the engine: the three
 * columns are `NOT NULL`, so a scheduled pass always runs for somebody who has
 * been asked. Null is for the season simulator and the seeded season, which run
 * with no profile behind them at all.
 *
 * @param state - The garden the pass is for, as the engine read it.
 * @returns Minutes a week, which may be a fraction.
 */
export function minutesAWeekFrom(state: SpaceState): number {
  const investment: TimeInvestment = {
    amount: state.profile.time_investment_amount,
    unit: state.profile.time_investment_unit,
    period: state.profile.time_investment_period,
  };
  return minutesAWeekOf(investment);
}

/**
 * Fetches the forecast for a garden's own cell.
 *
 * Live, and only live. The committed recordings exist so a simulator run is
 * reproducible; a scheduled pass is about the next few real days and has no
 * business replaying a fixture.
 */
async function forecastFor(state: SpaceState, at: Date): Promise<Forecast> {
  const env = loadEnv();
  const { latitude, longitude, timezone } = state.space.location;
  return fetchForecast(
    {
      host: env.TRELLIS_FORECAST_HOST,
      latitude,
      longitude,
      timezone,
      cellKey: climateCellKey(latitude, longitude),
      timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
      provider: frostProviderFor(env.TRELLIS_FROST_PROVIDER),
      apiKey: env.TRELLIS_OPEN_METEO_API_KEY,
    },
    at,
  );
}

/**
 * Assembles everything one garden space's pass is a function of.
 *
 * @param client - The database client.
 * @param spaceId - The space to run for.
 * @param at - The instant the pass runs at, injected at the edge and never read here.
 * @returns The assembled pass, or null where the id names no live space.
 * @throws {Error} When the garden has no climate cell, or the forecast cannot be
 *   fetched. Both stop the pass rather than letting it plan against nothing.
 */
export async function assemblePass(
  client: EngineClient,
  spaceId: string,
  at: Date,
): Promise<AssembledPass | null> {
  const state = await readSpaceState(client, spaceId);
  if (state === null) return null;

  const { latitude, longitude, timezone } = state.space.location;
  const guarded = await readClimateCell(client, latitude, longitude);
  const forecast = await forecastFor(state, at);
  const day = zonedDayBounds(timezone, at);
  const ownedSpaceIds = await readOwnedSpaceIds(client, state.profile.id);

  return {
    state,
    climateWarning: guarded.warning,
    forecast,
    context: {
      at,
      // The garden's own calendar day, not the engine's. A pass runs in a data
      // centre and the day a forecast row is keyed on is the day where the bed
      // is standing, so the two are different dates for half the world at five
      // in the morning.
      today: calendarDayIn(timezone, at),
      units: unitsFrom(state),
      space: state.space,
      crops: state.crops,
      climate: guarded.cell,
      // The one crossing from the recording the weather client answered with to
      // the series every rule reads. See `readForecast` in `@trellis/domain`.
      forecast: readForecast(forecast),
      // A live forecast is issued for the day the pass is standing on, so it
      // reaches today whether or not it carries a row for it, and this pass
      // plans that one day and no other. So a forecast that came back with no
      // row for today, an empty one included, is the source having answered
      // short about today rather than a plan that has walked out past the
      // weather, and every rule that reads a figure off today's row says so.
      forecastReach: 'reaches_today',
      minutesAWeek: minutesAWeekFrom(state),
      openTasks: await readOpenTasks(client, spaceId),
      unanswered: await readUnansweredTasks(client, spaceId, at),
      releasedToday: await countReleasedToday(client, spaceId, day.start, day.end),
      releasedThisWeek: await countReleasedThisWeek(client, ownedSpaceIds, at),
    },
  };
}
