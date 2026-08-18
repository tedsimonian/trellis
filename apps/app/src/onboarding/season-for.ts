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
 * How long one request may take before it is a failure.
 *
 * Thirty seconds for the archive, because it is thirty years of daily rows and
 * the service computes it per request; ten for the forecast, which is a
 * fortnight. The command line sends one number for both, which is
 * `TRELLIS_REQUEST_TIMEOUT_MS` in `packages/config/src/env.ts` and twenty
 * seconds by default; these two are the app's own, and the split is the size of
 * what is being asked for.
 *
 * The archive figure is a ceiling on one attempt rather than on the whole read.
 * `fetchArchive` asks up to three times, because the walkthrough of 17 August
 * 2026 watched the host accept connections and answer nothing for two minutes,
 * and a gardener setting up inside a window like that saw the flow fail. The
 * policy and where every figure in it came from are in
 * `packages/climate/src/archive.ts`.
 *
 * The gardener sees a pause and not a spinner. `component-states.html` gives
 * this product no spinner at all, and `component-controls.html` has a control
 * mid-act draw its working state, so the control that started the read carries
 * `FINDING_YOU` or `LOOKING` for as long as the retries run and the flow says
 * nothing new. A read that blinks three times still ends on the ruled card, with
 * every answer behind it kept.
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

/** Everything the Tasks screen needs, for a garden that was just planned. */
export interface PlannedSeason {
  readonly climate: ClimateCell;
  /** The band the plan was built against, carried through so the wire records it. */
  readonly timeBudget: WeeklyTimeBudget;
  /** What the terrain guard said about this place, or null where it said nothing. */
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  readonly season: ReplayedSeason;
}

/**
 * Everything a first plan is built from.
 *
 * A later plan is not built here. Adding a space rebuilds from today against
 * the cell the season already holds, which the terrain guard has had its say
 * about, and guarding it twice would pull the planting window in twice. See
 * `season/replan.ts`.
 */
export interface PlanRequest {
  /**
   * Every space the plan covers, in the order the gardener added them.
   *
   * All of them, always. A gardener has one hour a week and not one hour per
   * space, so planning a new space on its own would let two plans together
   * exceed the promise the product printed. See the captain's decision of
   * 12 August 2026.
   */
  readonly spaces: readonly GardenSpace[];
  /** The curated record behind every crop any of them plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly forecast: Forecast;
  /** The cell for the place, before the terrain guard. */
  readonly climate: ClimateCell;
  /** What the gardener said their week holds. */
  readonly timeBudget: WeeklyTimeBudget;
}

/**
 * A gardener's plan, run through the same engine as the seeded season.
 *
 * `replaySeason` is the function `tools/season-seed` calls at build time. It is
 * in `@trellis/task-engine` rather than in the tool precisely so that this
 * caller exists: the phone replays a live forecast over real spaces and gets
 * the same tasks the printed season would have.
 *
 * @param request - The spaces, the crops, the weather, the cell and the band.
 * @returns The season, and the guarded cell it was planned against.
 */
export function plannedSeason(request: PlanRequest): PlannedSeason {
  const { cell, warning } = guardFrostDates(request.climate);
  const season = replaySeason({
    spaces: request.spaces,
    crops: request.crops,
    climate: cell,
    forecast: request.forecast,
    timeBudget: request.timeBudget,
  });
  return {
    climate: cell,
    climateWarning: warning,
    timeBudget: request.timeBudget,
    forecast: request.forecast,
    season,
  };
}
