import type { CalendarDay } from '@trellis/domain';
import { useEffect } from 'react';

import type { RestAsk } from '../model/notice';
import { useSeasonStore } from '../store/season';

export function useRestOffered(ask: RestAsk | null, today: CalendarDay, showing: boolean): void {
  const { sayRestOffered } = useSeasonStore();
  const offered = showing && ask?.kind === 'offer' ? ask.offer.spaceId : null;

  useEffect(() => {
    if (offered === null) return;
    sayRestOffered(offered, today);
  }, [offered, today, sayRestOffered]);
}
