import { useEffect, useRef, useState } from 'react';

import { postGarden, postSpace } from '../writes/post-garden';
import { useClock } from '../../device/use-clock';
import { useSeasonStore } from '../../store/season';

import { catchUpGarden, type CatchUpSteps } from './catch-up';
import { SPACE_ACCOUNT_ID_STEPS } from '../../account/account-id-store';
import { readMeasuredCell } from '../../store/measured-cell-store';
import { postPlanting } from '../writes/post-planting';

const CATCH_UP_STEPS: CatchUpSteps = {
  ...SPACE_ACCOUNT_ID_STEPS,
  createGarden: postGarden,
  addSpace: postSpace,
  addPlanting: postPlanting,
};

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
        catchUpGarden(CATCH_UP_STEPS, {
          spaces: season.spaces,
          cell,
          crops: season.crops,
          timeInvestment: season.timeInvestment,
        }),
      )
      .finally(() => {
        setSettled((count) => count + 1);
      });
  }, [season, clock]);

  return settled;
}
