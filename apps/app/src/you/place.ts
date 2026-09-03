import type { AccountCity } from './city';
import { zoneLine } from './copy';

/**
 * What the city screen states, read off the climate cell and nothing else.
 *
 * The same seam `day/detail.ts` is for one job: the screen takes this and draws
 * it, and every decision about what a gardener is told lives here where it can
 * be tested without a phone.
 *
 * **Two facts and no third**, since the captain's playtest of 3 September 2026.
 * The screen used to state what a city is for, which map named the zone, the
 * whole of both frost bands, the terrain guard's own caution and a disclosure
 * naming the archive the figures were read from, and the captain called all of
 * it unnecessary: what a gardener opens this screen for is the city they are
 * planned against, the zone that city is in, and the way to change it.
 */

/** Everything the city screen draws. */
export interface PlaceDetail {
  /** The city, as the place the gardener chose names it. */
  readonly where: string;
  /** The zone, as the You tab already states it. */
  readonly zone: string;
}

/**
 * What the city screen says.
 *
 * **It reads the city and never the garden.** The city a new bed is planned
 * against is the account's own answer, and `you/city.ts` is where it comes
 * from: before a gardener has ever changed it that is the place their garden is
 * in, and afterwards it is the place they chose. Reading the first space
 * instead would have the screen state a city the gardener had already replaced.
 *
 * It reads no clock, because neither figure is a day of the year any more.
 *
 * @param city - The city a new bed is planned against.
 * @returns Everything the screen draws.
 */
export function placeDetail(city: AccountCity): PlaceDetail {
  return {
    where: city.location.label,
    zone: zoneLine(city.climate.hardiness_zone),
  };
}
