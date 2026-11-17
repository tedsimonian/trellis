import { useEffect, useRef, useState } from 'react';

import { postGarden, postSpace } from '../writes/post-garden';
import { useClock } from '../../device/use-clock';
import { useSeasonStore } from '../../store/season';

import { catchUpGarden } from './catch-up';
import { readAccountNames, readAccountIds, rememberSpace } from './account-id-store';
import { readMeasuredCell } from './measured-cell-store';
import { readOwnSpaces } from '../read-own-spaces';
import { postPlanting } from '../writes/post-planting';

export function useGardenCatchUp(): number {
  const { season } = useSeasonStore();
  const clock = useClock();
  const acted = useRef<Date | null>(null);
  const [settled, setSettled] = useState(0);

  useEffect(() => {
    if (season === null || acted.current === clock) return;
    acted.current = clock;
    void readMeasuredCell(season.climate.cell_key)
      .then((cell) =>
        catchUpGarden(
          {
            readAccountIds,
            readAccountNames,
            readSpaces: readOwnSpaces,
            createGarden: postGarden,
            addSpace: postSpace,
            addPlanting: postPlanting,
            remember: rememberSpace,
          },
          {
            spaces: season.spaces,
            cell,
            crops: season.crops,
            timeInvestment: season.timeInvestment,
          },
        ),
      )
      .finally(() => {
        setSettled((count) => count + 1);
      });
  }, [season, clock]);

  return settled;
}
