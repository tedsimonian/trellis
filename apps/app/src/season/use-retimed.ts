import type { TimeInvestment } from '@trellis/domain';
import { sameInvestment } from '@trellis/domain';
import { useEffect, useRef } from 'react';

import { useAccount } from '../account/account';
import { useClock } from '../device/use-clock';
import { deviceDateOf } from '../model/calendar';
import { useSeasonStore } from '../store/season';

export function useRetimedSeason(): void {
  const { saved } = useAccount().timeInvestment;
  const { setTimeInvestment } = useSeasonStore();
  const clock = useClock();
  const heard = useRef<TimeInvestment | null>(null);

  useEffect(() => {
    if (saved === null) return;
    const before = heard.current;
    heard.current = saved;
    if (before === null || sameInvestment(before, saved)) return;
    setTimeInvestment(saved, deviceDateOf(clock));
  }, [saved, clock, setTimeInvestment]);
}
