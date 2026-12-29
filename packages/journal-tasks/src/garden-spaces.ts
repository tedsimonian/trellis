import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  ClimateCell,
  Container,
  Exposure,
  GardenSpace,
  Planting,
  SpacePlacement,
} from '@trellis/domain';

import { containerOf } from './container-of.js';
import { plantingOf } from './planting-of.js';
import {
  type GardenPlace,
  givenName,
  type StoredGarden,
  type StoredPlanting,
  type StoredSpace,
} from './stored-garden.js';

export type WithheldReason =
  | 'the_greenhouse_heating_is_not_known'
  | 'the_container_is_not_known'
  | 'the_plant_has_no_crop_record'
  | 'how_the_plant_started_is_not_known'
  | 'a_hard_frost_came';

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

export function withheld(stored: StoredPlanting, because: WithheldReason): WithheldPlanting {
  return { planting_id: stored.id, plant_id: stored.plant_id, because };
}

function spaceShape(space: StoredSpace, known: KnownPlace, place: GardenPlace) {
  return {
    id: space.id,
    name: givenName(space.name) ?? known.plainName,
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

function containersOf(asked: GardenToDescribe, space: StoredSpace): Container[] {
  const all = asked.garden.containers;
  return all
    .filter((container) => container.space_id === space.id)
    .flatMap((container) => containerOf(container, all) ?? []);
}

function describeKnownSpace(
  asked: GardenToDescribe,
  space: StoredSpace,
  known: KnownPlace,
): DescribedSpace {
  const containers = containersOf(asked, space);
  const standing = new Set(containers.map((container) => container.id));
  const plantings: Planting[] = [];
  const heldBack: WithheldPlanting[] = [];
  for (const planting of plantingsIn(asked, space)) {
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

function plantingsIn(asked: GardenToDescribe, space: StoredSpace): readonly StoredPlanting[] {
  return asked.garden.plantings.filter((planting) => planting.space_id === space.id);
}

function describeSpace(asked: GardenToDescribe, space: StoredSpace): DescribedSpace {
  const known = KNOWN_PLACE_BY_SETTING[space.setting];
  if (known !== null) return describeKnownSpace(asked, space, known);
  return {
    space: null,
    withheld: plantingsIn(asked, space).map((planting) =>
      withheld(planting, 'the_greenhouse_heating_is_not_known'),
    ),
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
