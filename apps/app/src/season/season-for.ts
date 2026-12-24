import {
  climateCellKey,
  climateNormalWindow,
  archiveSourceNote,
  deriveClimateCell,
  fetchArchive,
  guardFrostDates,
  refuseSouthernLatitude,
} from '@trellis/climate/pure';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { type CalendarDay, readForecast } from '@trellis/domain';
import { localAdviceAt, type LocalAdvice } from '@trellis/local-advice/pure';
import type { ClimateCell, Forecast, GardenSpace, TimeInvestment } from '@trellis/domain';
import { replaySeason, type ReplayedSeason } from '@trellis/task-engine';
import { fetchForecast, multiModelProvider } from '@trellis/weather/pure';

import { drawn } from '../model/drawn';

import { readStoredCell } from '../backend/climate-cells';

const ARCHIVE_ATTEMPT_CEILING_MS = 21_000;

const FORECAST_ATTEMPT_CEILING_MS = 5_000;

const ARCHIVE_HOST = 'https://archive-api.open-meteo.com';
const FORECAST_HOST = 'https://api.open-meteo.com';

export interface PlaceRequest {
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
}

/**
 * Reads the stored climate cell for a place, or derives one from the weather archive. A derived cell records its own hardiness zone, because the USDA and NRCan maps are published as files rather than as a service, so a phone has no official zone to pass.
 */
export async function climateFor(place: PlaceRequest, now: Date): Promise<ClimateCell> {
  refuseSouthernLatitude(place.latitude);
  const stored = await readStoredCell(climateCellKey(place.latitude, place.longitude));
  if (stored !== null) return stored;
  const window = climateNormalWindow(now);
  const request = {
    host: ARCHIVE_HOST,
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: place.timezone,
    startDate: window.startDate,
    endDate: window.endDate,
    timeoutMs: ARCHIVE_ATTEMPT_CEILING_MS,
  };
  const days = await fetchArchive(request);
  return deriveClimateCell({
    latitude: place.latitude,
    longitude: place.longitude,
    days,
    sourceNote: archiveSourceNote(request),
    computedAt: now.toISOString(),
  });
}

export async function forecastFor(place: PlaceRequest, now: Date): Promise<Forecast> {
  return fetchForecast(
    {
      host: FORECAST_HOST,
      latitude: place.latitude,
      longitude: place.longitude,
      timezone: place.timezone,
      cellKey: climateCellKey(place.latitude, place.longitude),
      timeoutMs: FORECAST_ATTEMPT_CEILING_MS,
      provider: multiModelProvider,
    },
    now,
  );
}

export interface PlannedSeason {
  readonly climate: ClimateCell;
  readonly timeInvestment: TimeInvestment;
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  readonly season: ReplayedSeason;
  readonly localAdvice: readonly LocalAdvice[];
}

export interface PlanRequest {
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly forecast: Forecast;
  readonly climate: ClimateCell;
  readonly timeInvestment: TimeInvestment;
  readonly today: CalendarDay;
}

export function plannedSeason(request: PlanRequest): PlannedSeason {
  const { cell, warning } = guardFrostDates(request.climate);
  const season = replaySeason({
    spaces: request.spaces,
    crops: request.crops,
    climate: cell,
    forecast: readForecast(request.forecast),
    from: request.today,
    timeInvestment: request.timeInvestment,
    draw: drawn,
  });
  return {
    climate: cell,
    climateWarning: warning,
    timeInvestment: request.timeInvestment,
    forecast: request.forecast,
    season,
    localAdvice: request.spaces.map((space) => localAdviceAt(space.location)),
  };
}
