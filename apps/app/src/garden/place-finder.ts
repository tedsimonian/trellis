import { PlaceNotCoveredError } from '@trellis/climate/pure';
import type { Location as GardenLocation } from '@trellis/domain';
import * as Device from 'expo-location';

import { rememberMeasuredCell } from './measured-cell-store';
import type { FoundPlace } from '../model/answers';
import {
  COULD_NOT_LOOK,
  LOCATION_FAILED,
  LOCATION_REFUSED,
  NO_SUCH_PLACE,
  PLACE_NOT_COVERED,
} from './onboarding-copy';
import { placeFromDevice, searchPlaces, type DeviceFix } from './geocode';
import { climateFor } from '../season/season-for';

export interface PlaceFinderSteps {
  readonly working: () => void;
  readonly failed: (message: string) => void;
  readonly found: (place: FoundPlace) => void;
  readonly matched: (places: readonly GardenLocation[]) => void;
}

export interface PlaceFinder {
  readonly useMyLocation: () => Promise<void>;
  readonly findTown: (town: string) => Promise<void>;
  readonly takeMatch: (place: GardenLocation) => Promise<void>;
  readonly suggest: (town: string, stillWanted: () => boolean) => Promise<void>;
}

// `expo-location` reports the town as `city` on most devices and as `subregion` on the ones that
// call it a county, and offline it reports neither. https://docs.expo.dev/versions/latest/sdk/location/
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

export function placeFinder(steps: PlaceFinderSteps, now: Date): PlaceFinder {
  const settle = async (location: GardenLocation): Promise<void> => {
    steps.working();
    try {
      const climate = await climateFor(location, now);
      await rememberMeasuredCell(climate);
      steps.found({ location, climate });
    } catch (error) {
      steps.failed(error instanceof PlaceNotCoveredError ? PLACE_NOT_COVERED : COULD_NOT_LOOK);
    }
  };

  const readDevice = async (): Promise<void> => {
    const fix = await Device.getCurrentPositionAsync({ accuracy: Device.Accuracy.Low });
    const [address] = await Device.reverseGeocodeAsync(fix.coords);
    const found = deviceFixFrom(fix.coords, address);
    if (found === null) {
      steps.failed(LOCATION_FAILED);
      return;
    }
    await settle(await placeFromDevice(found));
  };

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
    suggest: async (town, stillWanted) => {
      const found = await searchPlaces(town).catch(() => null);
      if (!stillWanted()) return;
      if (found === null) steps.failed(COULD_NOT_LOOK);
      else if (found.length === 0) steps.failed(NO_SUCH_PLACE);
      else steps.matched(found);
    },
  };
}
