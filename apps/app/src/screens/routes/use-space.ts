import type { GardenSpace } from '@trellis/domain';

import { useSeason } from '../../store/season';

export function useSpace(spaceId: string): GardenSpace | undefined {
  return useSeason().spaces.find((space) => space.id === spaceId);
}
