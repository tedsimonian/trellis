import {
  climateCellKey,
  climateNormalWindow,
  archiveSourceNote,
  deriveClimateCell,
  fetchArchive,
  guardFrostDates,
} from '@trellis/climate/pure';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { readForecast } from '@trellis/domain';
import type { ClimateCell, Forecast, GardenSpace, TimeInvestment } from '@trellis/domain';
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
 * How long one attempt at one read may take before it is a failure.
 *
 * A ceiling bounds an honest answer. It is not a budget for a gardener's
 * patience: patience is spent on the whole read, and the shared retry policy in
 * `packages/open-meteo/src/read.ts` fixes that at three attempts, so what
 * somebody actually sits through is the ceiling three times over plus 400 ms of
 * backoff. The ceiling is the only lever this file has on that wait, and it
 * moves it in threes.
 *
 * That cuts both ways, which is why neither figure below is picked.
 *
 * Above the slowest honest answer, every extra second buys nothing. A host that
 * answers has already answered, so the seconds past that point are only ever
 * spent on a host that was never going to answer, three times over.
 *
 * Below it, a host that is alive and working is cut off, and that does not save
 * the wait. The gardener is handed the ruled failure card and their one move is
 * to press the control again, so the whole wait is paid twice and a failure is
 * added to it. Too low is worse than too high, which is why each figure is
 * rounded up to the next whole second rather than to the nearest one.
 *
 * So each is the slowest that host was measured to answer, carried onto Chrome
 * DevTools' Fast 3G profile, which is the standard stand-in for a usable but
 * poor mobile connection. `docs/open-meteo-response-times.md` holds the
 * measurement, the nineteen coordinates it was taken at and the arithmetic.
 *
 * The command line is deliberately not these two. It sends one number for both
 * hosts, which is `TRELLIS_REQUEST_TIMEOUT_MS` in `packages/config/src/env.ts`
 * and twenty seconds by default, because a script has nobody watching it and
 * does not care which of the two is the slow one.
 *
 * What the gardener sees meanwhile is unchanged and is not this file's to
 * decide. `component-states.html` gives this product no spinner at all and
 * `component-controls.html` has a control mid-act draw its own working state,
 * so the control that started the read carries `FINDING_YOU` or `LOOKING` for
 * as long as the attempts run. A read that blinks three times still ends on the
 * ruled failure card with every answer behind it kept.
 */

/**
 * The archive read, which is the place question.
 *
 * The archive is a computation rather than a lookup: thirty years of two daily
 * variables, computed per request, and a gardener's own coordinate is a cold
 * one by construction because the vendor caches on the URL. The slowest of
 * nineteen cold coordinates spent 15.52 s on its own work and returned 248 kB,
 * and seven of the nineteen landed within 2.5 s of it with none past it, so the
 * slow end is a shoulder rather than an open tail.
 * On Fast 3G that is 4.05 s of setup and request, 15.52 s of the host's own
 * work, and 1.24 s of body, which is 20.81 s.
 *
 * Thirty seconds was 1.8 times that, so most of the ninety second wait it
 * produced was never slack. It is the read that cannot be brought
 * inside anybody's attention span, because its own work is already past ten
 * seconds before a phone has been reached.
 */
const ARCHIVE_ATTEMPT_CEILING_MS = 21_000;

/**
 * The forecast read, which is the finish.
 *
 * The forecast is a lookup. Sixteen reads at eight coordinates landed inside a
 * 40 ms band around 1.13 s, of which 0.98 s was DNS, the connection, TLS and one
 * round trip, so the host's own share is 0.18 s and the 1.2 kB body is under one
 * packet. On Fast 3G that is 4.05 s of setup and request plus 0.18 s, which is
 * 4.23 s.
 *
 * Ten seconds was 8.6 times the measured worst, which is where the slack in
 * onboarding's wait actually was. Five puts the whole read inside the ten
 * seconds Miller 1968 and Nielsen 1993 give as the limit for holding somebody's
 * attention on what they are doing: the common case reads in 1.16 s and one
 * blink still clears in 2.3 s, and only a host that has gone dark takes it past.
 */
const FORECAST_ATTEMPT_CEILING_MS = 5_000;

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
      timeoutMs: FORECAST_ATTEMPT_CEILING_MS,
      provider: multiModelProvider,
    },
    now,
  );
}

/** Everything the Tasks screen needs, for a garden that was just planned. */
export interface PlannedSeason {
  readonly climate: ClimateCell;
  /** What the plan was built against, carried through so the wire records it. */
  readonly timeInvestment: TimeInvestment;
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
  /** How much time the gardener said they would give. */
  readonly timeInvestment: TimeInvestment;
  /**
   * The day the plan opens on, as `YYYY-MM-DD`, read off the phone's own clock.
   *
   * The day being planned rather than the first row of the weather, because the
   * two can part: the edge drops a day the source gave an incomplete reading
   * for, so a forecast fetched this morning may open on tomorrow. Planned off the forecast
   * instead, the first season would start tomorrow and the gardener would finish
   * setting up on an empty Tasks screen with no sentence saying why, because the
   * day reads only the days at or before today.
   */
  readonly today: string;
}

/**
 * A gardener's plan, run through the same engine as the seeded season.
 *
 * `replaySeason` is the function `tools/season-seed` calls at build time. It is
 * in `@trellis/task-engine` rather than in the tool precisely so that this
 * caller exists: the phone replays a live forecast over real spaces and gets
 * the same tasks the printed season would have.
 *
 * @param request - The spaces, the crops, the weather, the cell and the week.
 * @returns The season, and the guarded cell it was planned against.
 */
export function plannedSeason(request: PlanRequest): PlannedSeason {
  const { cell, warning } = guardFrostDates(request.climate);
  const season = replaySeason({
    spaces: request.spaces,
    crops: request.crops,
    climate: cell,
    // The one crossing from the recording the weather host answered with to the
    // series the rules read; see `readForecast` in `@trellis/domain`.
    forecast: readForecast(request.forecast),
    from: request.today,
    // What the gardener said, part for part. The crossing to minutes a week is
    // made once on the way into the pass, in `@trellis/task-engine`, so no
    // caller anywhere holds a second reading of the same answer.
    timeInvestment: request.timeInvestment,
  });
  return {
    climate: cell,
    climateWarning: warning,
    timeInvestment: request.timeInvestment,
    forecast: request.forecast,
    season,
  };
}
