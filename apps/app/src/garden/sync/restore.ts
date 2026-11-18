import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, Forecast } from '@trellis/domain';

import { deviceDateOf, type DeviceInstant } from '../../model/calendar';
import type { WireSeededSeason } from '../../model/wire-season';
import {
  faultOf,
  GardenReadFailed,
  readStoredGarden,
  type GardenReadFault,
  type GardenRowReads,
  type RestoredAccountIds,
  type StoredGarden,
} from '../../backend/stored-garden';
import { plannedSeason, type PlaceRequest } from '../../season/season-for';
import { wireOf } from '../../season/wire';

export interface GardenReadSteps extends GardenRowReads {
  readonly readForecast: (place: PlaceRequest, now: Date) => PromiseLike<Forecast>;
}

export type GardenRestoreOutcome =
  | {
      readonly kind: 'restored';
      readonly wire: WireSeededSeason;
      readonly accountIds: readonly RestoredAccountIds[];
      readonly measured: ClimateCell;
    }
  | { readonly kind: 'no-garden' }
  | {
      readonly kind: 'out-of-reach';
      readonly fault: GardenReadFault;
      readonly reason: string;
    };

export interface GardenRestoreRequest {
  readonly now: DeviceInstant;
  readonly catalogue: Readonly<Record<string, CropRecord>>;
}

async function forecastOf(
  garden: StoredGarden,
  request: GardenRestoreRequest,
  steps: GardenReadSteps,
): Promise<Forecast> {
  try {
    return await steps.readForecast(garden.place, request.now);
  } catch (thrown) {
    throw new GardenReadFailed('no_forecast', faultOf(thrown).reason);
  }
}

async function plannedFrom(
  garden: StoredGarden,
  request: GardenRestoreRequest,
  steps: GardenReadSteps,
): Promise<GardenRestoreOutcome> {
  const forecast = await forecastOf(garden, request, steps);
  const planned = plannedSeason({
    spaces: garden.spaces,
    crops: garden.crops,
    forecast,
    climate: garden.cell,
    timeInvestment: garden.investment,
    today: deviceDateOf(request.now),
  });
  return {
    kind: 'restored',
    wire: wireOf({ spaces: garden.spaces, crops: garden.crops, planned }),
    accountIds: garden.accountIds,
    measured: garden.cell,
  };
}

export async function restoreGarden(
  steps: GardenReadSteps,
  request: GardenRestoreRequest,
): Promise<GardenRestoreOutcome> {
  try {
    const garden = await readStoredGarden(steps, request.catalogue);
    if (garden === null) return { kind: 'no-garden' };
    return await plannedFrom(garden, request, steps);
  } catch (thrown) {
    return { kind: 'out-of-reach', ...faultOf(thrown) };
  }
}
