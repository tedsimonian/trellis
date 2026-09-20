import { useEffect, useRef } from 'react';

import { postGarden, postSpace } from '../onboarding/post-garden';
import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../use-season';

import { catchUpGarden } from './catch-up';
import { readAccountNames, readIdentities, rememberSpace } from './identity-store';
import { readMeasuredCell } from './measured-cell-store';
import { readOwnSpaces } from './post-planting';

export function useGardenCatchUp(): void {
  const { season } = useSeasonStore();
  const clock = useClock();
  const acted = useRef<Date | null>(null);

  useEffect(() => {
    if (season === null || acted.current === clock) return;
    acted.current = clock;
    void readMeasuredCell(season.climate.cell_key).then((cell) =>
      catchUpGarden(
        {
          readIdentities,
          readAccountNames,
          readSpaces: readOwnSpaces,
          createGarden: postGarden,
          addSpace: postSpace,
          remember: rememberSpace,
        },
        {
          spaces: season.spaces,
          cell,
          crops: season.crops,
          timeInvestment: season.timeInvestment,
        },
      ),
    );
  }, [season, clock]);
}
