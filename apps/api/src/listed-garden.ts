import { plantIn, type PlantRecord } from '@trellis/catalogue/pure';
import type { GardenWrite } from '@trellis/garden';

export interface CatalogueSplit {
  readonly listed: GardenWrite;
  readonly unknownPlantIds: readonly string[];
}

/**
 * Leaves out the plants the catalogue does not list, so one of them cannot hold back the garden.
 */
export function splitByCatalogue(
  catalogue: readonly PlantRecord[],
  garden: GardenWrite,
): CatalogueSplit {
  const isListed = (plantId: string) => plantIn(catalogue, plantId) !== undefined;
  const plantIds = garden.spaces
    .flatMap((space) => space.containers)
    .flatMap((container) => container.plantings)
    .map((planting) => planting.plant_id);
  return {
    listed: { ...garden, spaces: garden.spaces.map((space) => keepPlants(space, isListed)) },
    unknownPlantIds: [...new Set(plantIds.filter((plantId) => !isListed(plantId)))],
  };
}

function keepPlants(
  space: GardenWrite['spaces'][number],
  isListed: (plantId: string) => boolean,
): GardenWrite['spaces'][number] {
  return {
    ...space,
    containers: space.containers.map((container) => ({
      ...container,
      plantings: container.plantings.filter((planting) => isListed(planting.plant_id)),
    })),
  };
}
