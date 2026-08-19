import { useEffect } from 'react';

import type { Notice } from '../notice';
import { useSeasonStore } from '../use-season';

/**
 * The plan-moved line being written down as said, the first time it is seen.
 *
 * The edge, in the same shape `season/use-forecast-refresh.ts` is the edge for
 * the forecast: the real store, with the rule in `notice.ts`, which answers
 * whether the line is still owed, and the write in `withPlanMovedSaid`. Nothing
 * is decided here.
 *
 * `scenario-add-space.html` states the whole of it on 17 August 2026, taking the
 * rule from `foundations-dark-theme.html`'s own band: the line is drawn while
 * the stored date is today, the date is written the first time it is drawn, and
 * a rebuild that has been reported cannot report itself again. So it is said on
 * the first day the day screen is opened after the rebuild, whichever day that
 * is, it stands for the rest of that day, and it is gone by the morning after.
 */

/**
 * Writes down that the day has drawn the line, once, the first time it does.
 *
 * **Only while the day is the screen the gardener is looking at.** Adding a
 * space leaves them on the Garden tab, and the tab they came from stays mounted
 * behind it, so a rebuild at ten at night would otherwise be written down
 * against a screen nobody was reading and be gone by eight the next morning.
 * That is the defect this exists to close, so the answer matters as much as the
 * notice does. It arrives as an argument because the navigator is
 * `navigation.tsx`'s alone: no screen in this app knows it is in one, and this
 * is a rule about a screen rather than about a route.
 *
 * The day is taken rather than read, because the wall clock is read at the edge
 * and nowhere else. It is the same day the notice was decided against, so the
 * line cannot be said on one day and written down against another.
 *
 * @param notice - What the day's quiet strip is saying, or null for nothing.
 * @param today - Today, as the phone's own calendar states it.
 * @param showing - Whether the day is the screen in front of the gardener.
 */
export function usePlanMoved(notice: Notice | null, today: string, showing: boolean): void {
  const { sayPlanMoved } = useSeasonStore();
  const drawn = showing && notice?.kind === 'replanned';

  useEffect(() => {
    if (!drawn) return;
    sayPlanMoved(today);
  }, [drawn, today, sayPlanMoved]);
}
