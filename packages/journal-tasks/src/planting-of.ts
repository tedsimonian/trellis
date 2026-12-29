import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type ClimateCell,
  type GrowingPlace,
  parseIsoDate,
  type Planting,
  plantingSchema,
  SUPPLY_KIND_VALUES,
} from '@trellis/domain';
import {
  canBeBoughtAsPlants,
  plantingAfterAcquiring,
  type StartingRoutes,
  startingRoutesFor,
} from '@trellis/task-engine';

import type { StoredPlanting } from './stored-garden.js';

type PlantingSource = Planting['source'];

type RouteOffer = StartingRoutes['offers'][number];

export interface PlantingAsked {
  readonly stored: StoredPlanting;
  readonly crop: CropRecord;
  readonly place: GrowingPlace;
  readonly climate: ClimateCell;
}

/**
 * Reads how a planting began.
 *
 * @returns null when the gardener has not said and the crop can start either way, because a sowing
 * job for a plant already in the ground is wrong advice, and so is a frost job for a packet of seed
 */
function sourceOf({ stored, crop, place }: PlantingAsked): PlantingSource | null {
  if (stored.started_as === 'young_plant') return 'seedling';
  if (stored.started_as === 'seed') return 'seed';
  return canBeBoughtAsPlants(crop, place.exposure) ? null : 'seed';
}

function isOpenSeedRoute(offer: RouteOffer): boolean {
  return offer.route !== 'bought_plants' && offer.blocked === null;
}

/**
 * Settles where seed is raised when only one way is open for this crop here.
 *
 * @returns undefined when both ways are open, or neither, and nobody has said which
 */
function raisedUnderCoverOf(asked: PlantingAsked): boolean | undefined {
  const { crop, climate, place, stored } = asked;
  const at = parseIsoDate(stored.added_on);
  const { offers } = startingRoutesFor({ crop, climate, at, place, soilTemperatureC: null });
  const [only, another] = offers.filter(isOpenSeedRoute);
  return only === undefined || another !== undefined ? undefined : only.route === 'under_cover';
}

function plannedPlanting(asked: PlantingAsked, source: PlantingSource): Planting {
  const { stored, crop } = asked;
  const raisedUnderCover = source === 'seedling' ? true : raisedUnderCoverOf(asked);
  return plantingSchema.parse({
    id: stored.id,
    container_id: stored.container_id,
    crop_slug: crop.slug,
    quantity: 1,
    source,
    status: 'planned',
    current_stage_key: source === 'seed' ? 'sown' : 'seedling',
    stage_entered_on: stored.added_on,
    ...(raisedUnderCover === undefined ? {} : { raised_under_cover: raisedUnderCover }),
  });
}

/** Marks every supply as in hand, so no job sends the gardener to a shop. */
function withEverySupplyInHand(planting: Planting): Planting {
  return {
    ...planting,
    supply_marks: SUPPLY_KIND_VALUES.map((supply) => ({ supply, mark: 'have_it' })),
  };
}

function startedOn(crop: CropRecord, planting: Planting, on: CalendarDay): Planting {
  return planting.source === 'seedling'
    ? plantingAfterAcquiring(crop, planting, 'plant', on)
    : planting;
}

/**
 * Describes a stored planting to the task engine as it stood the day it was added, before any
 * answered job moved it on. A young plant is already growing that day; seed is still to be sown.
 *
 * @returns null when nobody has said how the planting began and the crop leaves it open
 */
export function plantingOf(asked: PlantingAsked): Planting | null {
  const source = sourceOf(asked);
  if (source === null) return null;
  const planned = plannedPlanting(asked, source);
  return withEverySupplyInHand(startedOn(asked.crop, planned, asked.stored.added_on));
}
