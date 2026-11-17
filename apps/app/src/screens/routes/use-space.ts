import type { GardenSpace } from '@trellis/domain';

import { gardenOf } from '../../garden/garden';
import { useSeason } from '../../store/season';

export function useSpace(spaceId: string): GardenSpace | undefined {
  const season = useSeason();
  return gardenOf(season).spaces.find((space) => space.id === spaceId);
}
