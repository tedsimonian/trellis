import type { TimeInvestment } from '@trellis/domain';
import { sameInvestment } from '@trellis/domain';
import { useEffect, useRef } from 'react';

import { useAccount } from '../account/account';
import { useClock } from '../device/use-clock';
import { heldSpacesFrom } from '../garden/link-space';
import { readOwnSpaces } from '../garden/post-planting';
import { deviceDateOf } from '../model/calendar';
import { accountTimeToAdopt } from '../store/retimed';
import { useSeasonStore } from '../store/season';
import { readTimeInvestment } from '../you/time-investment-account';

async function accountHoldsGarden(): Promise<boolean> {
  const { data, error } = await readOwnSpaces();
  if (error !== null) throw new Error(error.message);
  return heldSpacesFrom(data).length > 0;
}

export function useRetimedSeason(): void {
  const { saved } = useAccount().timeInvestment;
  const { season, setTimeInvestment } = useSeasonStore();
  const clock = useClock();
  const loaded = season !== null;
  const launched = useRef(false);
  const heard = useRef<TimeInvestment | null>(null);

  useEffect(() => {
    if (!loaded || launched.current) return;
    launched.current = true;
    accountTimeToAdopt({ holdsGarden: accountHoldsGarden, readTime: readTimeInvestment }).then(
      (adopted) => {
        if (adopted !== null) setTimeInvestment(adopted, deviceDateOf(clock));
      },
      () => {
        // Deliberately empty.
      },
    );
  }, [loaded, clock, setTimeInvestment]);

  useEffect(() => {
    if (saved === null) return;
    const before = heard.current;
    heard.current = saved;
    if (before === null || sameInvestment(before, saved)) return;
    setTimeInvestment(saved, deviceDateOf(clock));
  }, [saved, clock, setTimeInvestment]);
}
