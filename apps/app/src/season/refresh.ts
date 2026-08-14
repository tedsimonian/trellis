/**
 * When the forecast a season is carrying is old enough to be worth fetching
 * again.
 *
 * The forecast used to be fetched exactly once, at the end of setting up, and
 * never again. It reaches seven days, `FORECAST_HORIZON_DAYS`, and the plan
 * built on it reaches the median first autumn frost, so after a week the
 * weather line on the day silently emptied and the plan went on being drawn for
 * another two months against weather nobody had checked. The captain settled it
 * on 14 August 2026: refetch and rebuild when the day turns over and when the
 * app comes back to the gardener's hand.
 *
 * Those two events are the only moments this question is asked, because they are
 * the only two the app's one clock reads again on. See `clock.ts`. This module
 * decides whether the request is worth making at all once it has been asked.
 *
 * Pure, and no React in it, for the reason every rule in this app is: the
 * failure that matters happens on a phone that has been in a drawer for a week.
 */

/**
 * How old the stored forecast has to be before it is fetched again, in
 * milliseconds.
 *
 * One hour. The app reads four models and the fastest of them, GFS, publishes a
 * new run every hour; ICON runs every three and IFS every six, per Open-Meteo's
 * own model table at https://open-meteo.com/en/docs. So a second request inside
 * the hour cannot come back with a figure any of the four has changed, and the
 * free service carries a non-commercial allowance this product must not spend on
 * an answer it already holds. A gardener who leaves the app and comes back three
 * times in a morning therefore costs one request rather than three.
 */
export const FORECAST_REFRESH_INTERVAL_MS = 60 * 60 * 1000;

/** The stored forecast's own account of itself, against the instant now. */
export interface ForecastAge {
  /** When the stored forecast was retrieved, as the forecast records it. */
  readonly issuedAt: string;
  /** The instant the app's one clock is holding. */
  readonly at: Date;
}

/**
 * Whether the forecast is old enough to be worth a request.
 *
 * A forecast whose issue date cannot be read is worth fetching: a stored value
 * that cannot say when it was retrieved cannot be argued to be fresh, and the
 * cost of being wrong that way is one request rather than a plan built on
 * weather of unknown age.
 *
 * @param age - What the stored forecast says about itself, and the instant now.
 * @returns True when a fresh forecast should be fetched.
 */
export function forecastIsWorthFetching(age: ForecastAge): boolean {
  const issued = Date.parse(age.issuedAt);
  if (Number.isNaN(issued)) return true;
  return age.at.getTime() - issued >= FORECAST_REFRESH_INTERVAL_MS;
}
