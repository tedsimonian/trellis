import { PlaceNotCoveredError } from '@trellis/climate/pure';
import type { Location as GardenLocation } from '@trellis/domain';
import * as Device from 'expo-location';

import { rememberMeasuredCell } from '../sync/measured-cell-store';
import { gardenReadSteps } from '../sync/read-garden';
import { cellAsStored } from '../sync/stored-cell';
import type { FoundPlace } from '../../model/onboarding-answers';
import {
  COULD_NOT_LOOK,
  LOCATION_FAILED,
  LOCATION_REFUSED,
  NO_FROST_HERE,
  PLACE_NOT_COVERED,
  TAP_USE_MY_LOCATION_AGAIN,
  TAP_YOUR_TOWN_AGAIN,
  TRY_AGAIN,
  TRY_A_ZIP_CODE,
} from './onboarding-copy';
import { placeFromDevice, searchPlaces, type DeviceFix } from './geocode';
import type { PlaceFailureCause, WorkingOn } from './place-phase';
import { placeKey } from './place-question';
import { climateFor } from '../../season/season-for';

export interface PlaceFinderSteps {
  readonly working: (on: WorkingOn) => void;
  readonly failed: (message: string, cause: PlaceFailureCause) => void;
  readonly found: (place: FoundPlace) => void;
  readonly matched: (places: readonly GardenLocation[], unmatched: string | null) => void;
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
  const settle = async (location: GardenLocation, on: WorkingOn, retry: string): Promise<void> => {
    steps.working(on);
    try {
      const climate = await cellAsStored(await climateFor(location, now), gardenReadSteps.readCell);
      await rememberMeasuredCell(climate);
      steps.found({ location, climate });
    } catch (error) {
      if (!(error instanceof PlaceNotCoveredError)) steps.failed(retry, 'frost-dates');
      else if (location.latitude < 0) steps.failed(PLACE_NOT_COVERED, 'southern');
      else steps.failed(NO_FROST_HERE, 'frost-free');
    }
  };

  const readDevice = async (): Promise<void> => {
    const fix = await Device.getCurrentPositionAsync({ accuracy: Device.Accuracy.Low });
    const [address] = await Device.reverseGeocodeAsync(fix.coords);
    const found = deviceFixFrom(fix.coords, address);
    if (found === null) {
      steps.failed(LOCATION_FAILED, 'other');
      return;
    }
    await settle(await placeFromDevice(found), { kind: 'location' }, TAP_USE_MY_LOCATION_AGAIN);
  };

  const takeMatches = async (found: readonly GardenLocation[]): Promise<void> => {
    const only = found.length === 1 ? found[0] : undefined;
    if (only !== undefined) {
      await settle(only, { kind: 'search' }, TRY_AGAIN);
      return;
    }
    if (found.length === 0) steps.failed(TRY_A_ZIP_CODE, 'unmatched');
    else steps.matched(found, null);
  };

  return {
    useMyLocation: async () => {
      steps.working({ kind: 'location' });
      const granted = await Device.requestForegroundPermissionsAsync();
      if (!granted.granted) {
        steps.failed(LOCATION_REFUSED, 'refused');
        return;
      }
      try {
        await readDevice();
      } catch {
        steps.failed(LOCATION_FAILED, 'other');
      }
    },
    findTown: async (town) => {
      steps.working({ kind: 'search' });
      try {
        await takeMatches(await searchPlaces(town));
      } catch {
        steps.failed(COULD_NOT_LOOK, 'other');
      }
    },
    takeMatch: (place) =>
      settle(place, { kind: 'place', key: placeKey(place) }, TAP_YOUR_TOWN_AGAIN),
    suggest: async (town, stillWanted) => {
      const found = await searchPlaces(town).catch(() => null);
      if (!stillWanted()) return;
      steps.matched(found ?? [], found?.length === 0 ? town : null);
    },
  };
}
