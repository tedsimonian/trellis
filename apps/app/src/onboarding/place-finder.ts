import type { Location as GardenLocation } from '@trellis/domain';
import * as Device from 'expo-location';

import { rememberMeasuredCell } from '../garden/measured-cell-store';
import type { FoundPlace } from './answers';
import { COULD_NOT_LOOK, LOCATION_FAILED, LOCATION_REFUSED, NO_SUCH_PLACE } from './copy';
import { placeFromDevice, searchPlaces, type DeviceFix } from './geocode';
import { climateFor } from './season-for';

/**
 * Finding a city, in the one place the product does it.
 *
 * Two flows ask this question and they ask it identically: setting up's step
 * one, and the gardener changing the city a new bed is planned against.
 * `screens-your-city.html` states the rule outright, that changing a city is
 * "the location question this product already asks" and that "nothing about
 * finding a city is drawn twice". The screens were already one drawing; this is
 * the half behind them, so the two flows cannot come to disagree about what the
 * permission asks, what a typed name matches, or which thirty years a cell is
 * derived from.
 *
 * It is a factory rather than a hook and it holds no state. Each caller keeps
 * its own, because the two flows go somewhere different afterwards: setting up
 * steps to the next question, and changing a city stops on the give-back with
 * something still to decide. What is shared is the four acts that reach outside
 * the app, and all four are the same kind of thing: the device's own fix, a
 * geocoder, the climate archive, and the cell the archive is derived into.
 *
 * `getCurrentPositionAsync` is called exactly once, from here, which is the
 * promise step one makes and the reason this stayed one function when it moved.
 */

/** Where a finder puts what it found, which is the caller's own state. */
export interface PlaceFinderSteps {
  /** Something outside the app is being waited on. */
  readonly working: () => void;
  /** It did not answer, said in the gardener's terms. */
  readonly failed: (message: string) => void;
  /** One place, with the cell derived for it. */
  readonly found: (place: FoundPlace) => void;
  /** A typed name matched several places, and the gardener picks. */
  readonly matched: (places: readonly GardenLocation[]) => void;
}

/** The three acts a screen of the location question can start. */
export interface PlaceFinder {
  /** Asks the phone where it is, once, and derives the cell for what it says. */
  readonly useMyLocation: () => Promise<void>;
  /** Looks a typed name up, and derives the cell where exactly one place matched. */
  readonly findTown: (town: string) => Promise<void>;
  /** Derives the cell for one of the places a typed name matched. */
  readonly takeMatch: (place: GardenLocation) => Promise<void>;
}

/**
 * The place a device fix and its reverse-geocoded address make, or nothing.
 *
 * The town is the one field with no fallback. `expo-location` gives `city` on
 * most devices and `subregion` on the ones that call it a county, and offline
 * it gives neither, which is not a place: `geocode.ts` says so and the screen
 * routes to the town question instead.
 *
 * @param coords - What the device measured.
 * @param address - What its own reverse geocoder made of that, where it ran.
 * @returns The fix, or null where there is no town in it.
 */
function deviceFixFrom(
  coords: { readonly latitude: number; readonly longitude: number },
  address: Device.LocationGeocodedAddress | undefined,
): DeviceFix | null {
  if (address === undefined) return null;
  const city = address.city ?? address.subregion;
  if (city === null) return null;
  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    city,
    region: address.region,
    country: address.isoCountryCode,
  };
}

/**
 * The three acts, wired to one caller's state.
 *
 * @param steps - Where what it finds goes.
 * @param now - The moment the caller considers now, injected rather than read,
 *        because it decides which thirty years the cell is derived from.
 * @returns The acts.
 */
export function placeFinder(steps: PlaceFinderSteps, now: Date): PlaceFinder {
  /** Derives the climate for a place and hands it back. */
  const settle = async (location: GardenLocation): Promise<void> => {
    steps.working();
    try {
      const climate = await climateFor(location, now);
      // Written down where it is measured, because nothing can state it again:
      // a season keeps the guarded reading, and a fresh derivation months later
      // reads a different thirty years. It is what a garden that never reached
      // the account is handed over with. See `garden/measured-cells.ts`.
      await rememberMeasuredCell(climate);
      steps.found({ location, climate });
    } catch {
      steps.failed(COULD_NOT_LOOK);
    }
  };

  /** Reads the device's own fix, once, and turns it into a place. */
  const readDevice = async (): Promise<void> => {
    // The lowest accuracy the platform offers, because a climate cell is
    // rounded to a tenth of a degree and a metre of precision would cost
    // battery to be thrown away.
    const fix = await Device.getCurrentPositionAsync({ accuracy: Device.Accuracy.Low });
    const [address] = await Device.reverseGeocodeAsync(fix.coords);
    const found = deviceFixFrom(fix.coords, address);
    if (found === null) {
      steps.failed(LOCATION_FAILED);
      return;
    }
    await settle(await placeFromDevice(found));
  };

  /**
   * What a town search turns into: nowhere, several places, or one place.
   *
   * One match settles straight away rather than offering a list of one, which
   * would make the gardener confirm what they already typed.
   */
  const takeMatches = async (found: readonly GardenLocation[]): Promise<void> => {
    const only = found.length === 1 ? found[0] : undefined;
    if (only !== undefined) {
      await settle(only);
      return;
    }
    if (found.length === 0) steps.failed(NO_SUCH_PLACE);
    else steps.matched(found);
  };

  return {
    useMyLocation: async () => {
      steps.working();
      const granted = await Device.requestForegroundPermissionsAsync();
      if (!granted.granted) {
        steps.failed(LOCATION_REFUSED);
        return;
      }
      try {
        await readDevice();
      } catch {
        steps.failed(LOCATION_FAILED);
      }
    },
    findTown: async (town) => {
      steps.working();
      try {
        await takeMatches(await searchPlaces(town));
      } catch {
        steps.failed(COULD_NOT_LOOK);
      }
    },
    takeMatch: settle,
  };
}
