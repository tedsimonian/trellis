import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, Exposure, GardenSpace, Planting, SpacePlacement } from '@trellis/domain';

import { containerOf } from './container-of.js';
import { plantingOf } from './planting-of.js';
import type { GardenPlace, StoredGarden, StoredPlanting, StoredSpace } from './stored-garden.js';

export type WithheldReason =
  | 'the_greenhouse_heating_is_not_known'
  | 'the_container_is_not_known'
  | 'the_plant_has_no_crop_record'
  | 'how_the_plant_started_is_not_known';

export interface WithheldPlanting {
  readonly planting_id: string;
  readonly plant_id: string;
  readonly because: WithheldReason;
}

export interface GardenToDescribe {
  readonly garden: StoredGarden;
  readonly place: GardenPlace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
}

export interface DescribedGarden {
  readonly spaces: readonly GardenSpace[];
  readonly withheld: readonly WithheldPlanting[];
}

interface KnownPlace {
  readonly exposure: Exclude<Exposure, 'greenhouse'>;
  readonly placement: SpacePlacement;
  readonly plainName: string;
}

const KNOWN_PLACE_BY_SETTING: Readonly<Record<StoredSpace['setting'], KnownPlace | null>> = {
  outdoors: { exposure: 'outdoor', placement: 'backyard', plainName: 'your garden' },
  indoors: { exposure: 'indoor', placement: 'room', plainName: 'your indoor space' },
  greenhouse: null,
};

/**
 * Gives a crop record under the name the gardener's country uses, where the record holds one.
 */
export function cropAsNamedIn(crop: CropRecord, country: string): CropRecord {
  const name = crop.regional_names?.[country.toUpperCase()];
  return name === undefined ? crop : { ...crop, common_name: name };
}

function describePlanting(
  asked: GardenToDescribe,
  stored: StoredPlanting,
  known: KnownPlace,
): Planting | WithheldReason {
  const crop = asked.crops.get(stored.plant_id);
  if (crop === undefined) return 'the_plant_has_no_crop_record';
  const planting = plantingOf({
    stored,
    crop,
    place: { exposure: known.exposure },
    climate: asked.climate,
  });
  return planting ?? 'how_the_plant_started_is_not_known';
}

function withheld(stored: StoredPlanting, because: WithheldReason): WithheldPlanting {
  return { planting_id: stored.id, plant_id: stored.plant_id, because };
}

function spaceShape(space: StoredSpace, known: KnownPlace, place: GardenPlace) {
  const name = space.name?.trim() ?? '';
  return {
    id: space.id,
    name: name === '' ? known.plainName : name,
    exposure: known.exposure,
    placement: known.placement,
    location: { ...place, source: 'manual' as const },
    shade_level: 'none' as const,
    grow_light: 'none' as const,
    greenhouse_readings: [],
  };
}

interface DescribedSpace {
  readonly space: GardenSpace | null;
  readonly withheld: readonly WithheldPlanting[];
}

function describeSpace(asked: GardenToDescribe, space: StoredSpace): DescribedSpace {
  const stored = asked.garden.plantings.filter((planting) => planting.space_id === space.id);
  const known = KNOWN_PLACE_BY_SETTING[space.setting];
  if (known === null) {
    const because = 'the_greenhouse_heating_is_not_known';
    return { space: null, withheld: stored.map((planting) => withheld(planting, because)) };
  }
  const all = asked.garden.containers;
  const containers = all
    .filter((container) => container.space_id === space.id)
    .flatMap((container) => containerOf(container, all) ?? []);
  const standing = new Set(containers.map((container) => container.id));
  const plantings: Planting[] = [];
  const heldBack: WithheldPlanting[] = [];
  for (const planting of stored) {
    const described = standing.has(planting.container_id)
      ? describePlanting(asked, planting, known)
      : 'the_container_is_not_known';
    if (typeof described === 'string') heldBack.push(withheld(planting, described));
    else plantings.push(described);
  }
  return {
    space: { ...spaceShape(space, known, asked.place), containers, plantings },
    withheld: heldBack,
  };
}

/**
 * Describes a stored garden to the task engine. A planting the engine cannot be told the truth
 * about is left out with the missing fact named, so it gets no job rather than a guessed one.
 */
export function describeGarden(asked: GardenToDescribe): DescribedGarden {
  const described = asked.garden.spaces.map((space) => describeSpace(asked, space));
  return {
    spaces: described.flatMap(({ space }) => space ?? []),
    withheld: described.flatMap((one) => one.withheld),
  };
}
