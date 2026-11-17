import { facesTheOutdoorNight, isResting, type GardenSpace } from '@trellis/domain';

import type { Away } from '../../model/away';

const AWAY_LONG_ENOUGH_TO_REST: Away['kind'] = 'season_turned';

function absenceRestsTheGarden(away: Away | null): boolean {
  return away?.kind === AWAY_LONG_ENOUGH_TO_REST;
}

export function spacesRestedWhileAway(
  away: Away | null,
  spaces: readonly GardenSpace[],
): readonly GardenSpace[] {
  if (!absenceRestsTheGarden(away)) return [];
  return spaces.filter((space) => !isResting(space) && facesTheOutdoorNight(space.exposure));
}
