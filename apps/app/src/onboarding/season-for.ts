import {
  climateCellKey,
  climateNormalWindow,
  archiveSourceNote,
  deriveClimateCell,
  fetchArchive,
  guardFrostDates,
} from '@trellis/climate/pure';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, Forecast, GardenSpace, WeeklyTimeBudget } from '@trellis/domain';
import { replaySeason, type ReplayedSeason } from '@trellis/task-engine';
import { fetchForecast, multiModelProvider } from '@trellis/weather/pure';

/**
 * The real climate and the real weather for the place a gardener just named.
 *
 * The seeded season the app opens on is one committed recording of one
 * Minneapolis garden, replayed at build time by `tools/season-seed`. Onboarding
 * cannot use it: the whole point of asking where somebody lives is that the
 * answer changes the frost dates, and a gardener in Seville shown Minneapolis
 * frost dates has been lied to on the first screen.
 *
 * So this reads the same two sources the repository's own tools read.
 * `pnpm climate:derive` fetches an ERA5-Land archive and derives a cell from
 * it; `pnpm weather:record` fetches a forecast from Open-Meteo. Both of those
 * are `packages/climate` and `packages/weather`, and both now expose a `/pure`
 * subpath holding everything that does not touch `node:fs`, so the phone runs
 * the same tested functions rather than a second implementation of them.
 *
 * Deriving is what makes it honest. Nothing here averages two sources, nothing
 * substitutes a constant, and the cell a phone derives for a coordinate is the
 * same cell `data/climate` would hold for it, computed from the same archive by
 * the same code.
 *
 * Everything in this file does I/O, which is why it is at the edge and why
 * `replaySeason` takes the results rather than fetching them.
 */

/**
 * How long a request may take before it is a failure.
 *
 * Thirty seconds for the archive, because it is thirty years of daily rows and
 * the service computes it per request; ten for the forecast, which is a
 * fortnight. Both are the numbers `packages/config` defaults the same two
 * requests to for the command line tools.
 */
const ARCHIVE_TIMEOUT_MS = 30_000;
const FORECAST_TIMEOUT_MS = 10_000;

/** The free hosts, which is what the tools read and what needs no key. */
const ARCHIVE_HOST = 'https://archive-api.open-meteo.com';
const FORECAST_HOST = 'https://api.open-meteo.com';

/** Where a garden is, in the two numbers and the timezone every request needs. */
export interface PlaceRequest {
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
}

/**
 * The climate cell for a coordinate, derived from the archive.
 *
 * The zone is the derived one. `deriveClimateCell` takes an official zone where
 * the caller has one, and the phone has none: the USDA and NRCan maps are files
 * `data/climate` is built against, not a service. The derived zone is computed
 * from the same thirty years of minima either way, and the cell records which
 * it is.
 *
 * @param place - Where the garden is.
 * @param now - The moment the caller considers now, injected rather than read.
 * @returns The cell, before the terrain guard.
 * @throws {Error} On a transport failure, a timeout, or a response the schema rejects.
 */
export async function climateFor(place: PlaceRequest, now: Date): Promise<ClimateCell> {
  const window = climateNormalWindow(now);
  const request = {
    host: ARCHIVE_HOST,
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: place.timezone,
    startDate: window.startDate,
    endDate: window.endDate,
    timeoutMs: ARCHIVE_TIMEOUT_MS,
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

/**
 * The forecast for a coordinate.
 *
 * The free multi-model provider, which is the one `docs/licensing.md` covers
 * and the one that needs no key. The paid ensemble exists in the same package
 * and switching to it is a provider swap here.
 *
 * @param place - Where the garden is.
 * @param now - When the forecast was retrieved, injected rather than read.
 * @returns The forecast, truncated to its trustworthy horizon.
 * @throws {Error} On a transport failure, a timeout, or a response the schema rejects.
 */
export async function forecastFor(place: PlaceRequest, now: Date): Promise<Forecast> {
  return fetchForecast(
    {
      host: FORECAST_HOST,
      latitude: place.latitude,
      longitude: place.longitude,
      timezone: place.timezone,
      cellKey: climateCellKey(place.latitude, place.longitude),
      timeoutMs: FORECAST_TIMEOUT_MS,
      provider: multiModelProvider,
    },
    now,
  );
}

/** Everything the Tasks screen needs, for a garden that did not exist a minute ago. */
export interface FirstSeason {
  readonly climate: ClimateCell;
  /** What the terrain guard said about this place, or null where it said nothing. */
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  readonly season: ReplayedSeason;
}

/**
 * The gardener's own first season, run through the same engine as the seeded one.
 *
 * `replaySeason` is the function `tools/season-seed` calls at build time. It is
 * in `@trellis/task-engine` rather than in the tool precisely so that this
 * caller exists: the phone replays a live forecast over a real space and gets
 * the same tasks the printed season would have.
 *
 * @param space - The space onboarding just built.
 * @param crops - The curated record for every crop it planted, keyed by slug.
 * @param forecast - The forecast to plan against.
 * @param climate - The cell for the place, before the terrain guard.
 * @param timeBudget - What the gardener said their week holds.
 * @returns The season, and the guarded cell it was planned against.
 */
export function firstSeason(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  forecast: Forecast,
  climate: ClimateCell,
  timeBudget: WeeklyTimeBudget,
): FirstSeason {
  const { cell, warning } = guardFrostDates(climate);
  const season = replaySeason({ space, crops, climate: cell, forecast, timeBudget });
  return { climate: cell, climateWarning: warning, forecast, season };
}
