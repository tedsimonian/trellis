import type { CalendarDay } from '@trellis/domain';
import { useEffect } from 'react';

import type { Notice } from '../notice';
import { useSeasonStore } from '../use-season';

export function usePlanMoved(notice: Notice | null, today: CalendarDay, showing: boolean): void {
  const { sayPlanMoved } = useSeasonStore();
  const drawn = showing && notice?.kind === 'replanned';

  useEffect(() => {
    if (!drawn) return;
    sayPlanMoved(today);
  }, [drawn, today, sayPlanMoved]);
}
