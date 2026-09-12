import { useEffect, useRef } from 'react';

import { postGarden, postSpace } from '../onboarding/post-garden';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';

import { catchUpGarden } from './catch-up';
import { readAccountNames, readIdentities, rememberSpace } from './identity-store';
import { readMeasuredCell } from './measured-cell-store';
import { readOwnSpaces } from './post-planting';

/**
 * The catch-up wired to the app: the real device stores and the two real
 * account calls, with every rule in `garden/catch-up.ts`.
 *
 * The trigger is the app's own clock, which is the same wiring
 * `season/use-forecast-refresh.ts` is and for the same reason: the clock is
 * re-read when the day turns over and when the app comes back to the gardener's
 * hand, and coming back is when a phone that had no signal has one again. So a
 * garden built on a train reaches the account the next time the gardener opens
 * the app somewhere with a network, and nothing polls in between.
 *
 * The instant this hook has already acted on is held rather than counted,
 * exactly as the forecast refresh holds it: React hands the same clock back
 * until one of those two events, so every render in between finds its own
 * instant already spent. That is also what stops a run being made again on the
 * next render after one failed.
 *
 * It says nothing and draws nothing. What a gardener would be told about a
 * garden that is not in their account is the design system's to write and no
 * card draws it; see `onboarding/publish.ts` and the design request it names.
 */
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
          // The measurement behind the season's own cell, which is the guarded
          // reading and is not one. `garden/measured-cells.ts` says why the two
          // are not interchangeable.
          cell,
          crops: season.crops,
          timeInvestment: season.timeInvestment,
        },
      ),
    );
  }, [season, clock]);
}
