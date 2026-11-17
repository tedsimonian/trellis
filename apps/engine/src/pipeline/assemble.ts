import type { TrellisEnv } from '@trellis/config';
import { climateCellKey } from '@trellis/climate/pure';
import type { GenerationContext, NeighbouringSpace } from '@trellis/task-engine';
import {
  fetchForecastWithPastDays,
  multiModelProvider,
  type ForecastWithPastDays,
} from '@trellis/weather/pure';
import {
  forecastDays,
  minutesAWeekOf,
  readForecast,
  unitPreferencesOf,
  withSensorDays,
  wholeSensorDays,
  type TimeInvestment,
} from '@trellis/domain';

import { readStageLookAnswers } from '../read/answers.js';
import { readClimateCell } from '../read/climate.js';
import { readSensorRainDays } from '../read/sensors.js';
import { readOwnedSpaceIds, readSpaceState, type SpaceState } from '../read/space.js';
import {
  countReleasedThisWeek,
  countReleasedToday,
  readCardsThisWeek,
  readHeldSince,
  readCompletedInWindow,
  readOpenTasks,
  readPlantingsToldTooLate,
  readRecentlyReleasedTasks,
  readUnansweredTasks,
} from '../read/tasks.js';
import type { EngineClient } from '../supabase.js';
import { calendarDayIn, zonedDayBounds } from '../timezone.js';
import { spaceAfterLookAnswers } from './looks.js';

export interface AssembledPass {
  readonly context: GenerationContext;
  readonly state: SpaceState;
}

function minutesAWeekFrom(state: SpaceState): number {
  const investment: TimeInvestment = {
    amount: state.profile.time_investment_amount,
    unit: state.profile.time_investment_unit,
    period: state.profile.time_investment_period,
  };
  return minutesAWeekOf(investment);
}

async function forecastFor(
  state: SpaceState,
  settings: TrellisEnv,
  at: Date,
): Promise<ForecastWithPastDays> {
  const { latitude, longitude, timezone } = state.space.location;
  return fetchForecastWithPastDays(
    {
      host: settings.TRELLIS_FORECAST_HOST,
      latitude,
      longitude,
      timezone,
      cellKey: climateCellKey(latitude, longitude),
      timeoutMs: settings.TRELLIS_REQUEST_TIMEOUT_MS,
      provider: multiModelProvider,
      apiKey: settings.TRELLIS_OPEN_METEO_API_KEY,
    },
    at,
  );
}

async function neighbouringSpaces(
  client: EngineClient,
  spaceIds: readonly string[],
): Promise<readonly NeighbouringSpace[]> {
  const states = await Promise.all(spaceIds.map((id) => readSpaceState(client, id)));
  return states.flatMap((state) =>
    state === null ? [] : [{ space: state.space, crops: state.crops }],
  );
}

/**
 * Gathers what one space's pass judges. A live forecast always carries the day it was issued for,
 * so the pass reads it as reaching today.
 */
export async function assemblePass(
  client: EngineClient,
  settings: TrellisEnv,
  spaceId: string,
  at: Date,
): Promise<AssembledPass | null> {
  const state = await readSpaceState(client, spaceId);
  if (state === null) return null;

  const { latitude, longitude, timezone } = state.space.location;
  const guarded = await readClimateCell(client, latitude, longitude);
  const { forecast, pastDays } = await forecastFor(state, settings, at);
  const day = zonedDayBounds(timezone, at);
  const today = calendarDayIn(timezone, at);
  const sensorDays = await readSensorRainDays(client, spaceId, today);
  const ownedSpaceIds = await readOwnedSpaceIds(client, state.profile.id);

  return {
    state,
    context: {
      at,
      // The date where the bed stands is not the date in UTC at five in the morning.
      today,
      units: unitPreferencesOf(state.profile.length_unit_system, state.profile.temperature_unit),
      space: spaceAfterLookAnswers(
        state.space,
        state.crops,
        await readStageLookAnswers(client, spaceId),
      ),
      otherSpaces: await neighbouringSpaces(
        client,
        ownedSpaceIds.filter((id) => id !== spaceId),
      ),
      crops: state.crops,
      climate: guarded.cell,
      forecast: withSensorDays(readForecast(forecast), sensorDays),
      sensorRainDays: wholeSensorDays(sensorDays).map((row) => row.date),
      // A live forecast always carries the day it was issued for, so it reaches today.
      forecastReach: 'reaches_today',
      weatherBefore: { days: forecastDays(pastDays), rows: 'as_measured' },
      minutesAWeek: minutesAWeekFrom(state),
      openTasks: await readOpenTasks(client, spaceId),
      completedInWindow: await readCompletedInWindow(client, spaceId, at),
      recentlyReleased: await readRecentlyReleasedTasks(client, spaceId, at),
      answered: new Set(),
      unanswered: await readUnansweredTasks(client, spaceId, at),
      toldTooLate: await readPlantingsToldTooLate(client, spaceId),
      releasedToday: await countReleasedToday(client, spaceId, day.start, day.end),
      releasedThisWeek: await countReleasedThisWeek(client, ownedSpaceIds, at),
      cardsThisWeek: await readCardsThisWeek(client, spaceId, at),
      heldSince: await readHeldSince(client, spaceId, timezone, at),
    },
  };
}
