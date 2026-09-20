import type { CalendarDay } from '@trellis/domain';
import { useEffect } from 'react';

import type { Notice } from '../model/notice';
import { useSeasonStore } from '../store/season';

export function useRestOffered(notice: Notice | null, today: CalendarDay, showing: boolean): void {
  const { sayRestOffered } = useSeasonStore();
  const offered = showing && notice?.kind === 'offer' ? notice.offer.spaceId : null;

  useEffect(() => {
    if (offered === null) return;
    sayRestOffered(offered, today);
  }, [offered, today, sayRestOffered]);
}
