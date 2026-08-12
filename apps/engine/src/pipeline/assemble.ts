import { loadEnv } from '@trellis/config';
import { climateCellKey } from '@trellis/climate/pure';
import type { GenerationContext } from '@trellis/task-engine';
import { frostProviderFor, fetchForecast } from '@trellis/weather/pure';
import type { Forecast, UnitPreferences } from '@trellis/domain';

import { readClimateCell } from '../read/climate.js';
import { readSpaceState, type SpaceState } from '../read/space.js';
import {
  countReleasedThisWeek,
  countReleasedToday,
  readOpenTasks,
  readUnansweredTasks,
} from '../read/tasks.js';
import { readRows, type EngineClient } from '../supabase.js';
import { zonedDayBounds } from '../timezone.js';
import { spaceRowSchema } from '../rows.js';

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

/** The gardener's own units, from the two independent settings their profile holds. */
function unitsFrom(state: SpaceState): UnitPreferences {
  return { length: state.profile.length_unit_system, temperature: state.profile.temperature_unit };
}

/** Every live space this gardener owns, which is the scope the weekly budget has. */
async function readOwnedSpaceIds(
  client: EngineClient,
  profileId: string,
): Promise<readonly string[]> {
  const rows = await readRows(
    'garden_spaces',
    () =>
      client.from('garden_spaces').select('id').eq('profile_id', profileId).is('archived_at', null),
    spaceRowSchema.pick({ id: true }),
  );
  return rows.map((row) => row.id);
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
      units: unitsFrom(state),
      space: state.space,
      crops: state.crops,
      climate: guarded.cell,
      forecast,
      timeBudget: state.profile.weekly_time_budget,
      openTasks: await readOpenTasks(client, spaceId),
      unanswered: await readUnansweredTasks(client, spaceId, at),
      releasedToday: await countReleasedToday(client, spaceId, day.start, day.end),
      releasedThisWeek: await countReleasedThisWeek(client, ownedSpaceIds, at),
    },
  };
}
