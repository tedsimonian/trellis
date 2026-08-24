import { useEffect } from 'react';

import type { Notice } from '../notice';
import { useSeasonStore } from '../use-season';

/**
 * The offer to rest a bed being written down as made, the first time it is seen.
 *
 * The same shape `use-plan-moved.ts` is, and for the same reason: deciding
 * whether the band is still owed and recording that it was drawn are two halves
 * of one thing, and only the surface can say the second half.
 *
 * `scenario-offer-to-pause.html` states the rule: "The band is drawn on the
 * first day the condition is met and then not again, in the same
 * one-value-moving-one-way shape the plan-moved line uses: the day it was said
 * is written down and never rewritten. A gardener who ignores it has answered
 * *not now*, and the offer comes back only if the bed goes another four weeks
 * unanswered from that day. Nothing repeats it daily, because a daily offer to
 * give up on a bed is nagging with extra steps."
 */

/**
 * Writes down that the day has made the offer, once, the first time it draws it.
 *
 * **Only while the day is the screen the gardener is looking at**, which is the
 * defect `usePlanMoved` exists to close and is worse here: a band written down
 * against a tab nobody was reading would silence the offer for four whole weeks
 * rather than for one morning.
 *
 * The day is taken rather than read, because the wall clock is read at the edge
 * and nowhere else, and it is the same day the offer was decided against.
 *
 * @param notice - What the day's quiet strip is saying, or null for nothing.
 * @param today - Today, as the phone's own calendar states it.
 * @param showing - Whether the day is the screen in front of the gardener.
 */
export function useRestOffered(notice: Notice | null, today: string, showing: boolean): void {
  const { sayRestOffered } = useSeasonStore();
  const offered = showing && notice?.kind === 'offer' ? notice.offer.spaceId : null;

  useEffect(() => {
    if (offered === null) return;
    sayRestOffered(offered, today);
  }, [offered, today, sayRestOffered]);
}
