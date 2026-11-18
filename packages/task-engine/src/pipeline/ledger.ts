import { addDays, type Task, WEEKLY_RELEASE_WINDOW_DAYS } from '@trellis/domain';

import { type GenerationContext, RECENT_RELEASE_DAYS } from '../context.js';
import { releasedAgainstTheWeek } from '../supply.js';
import { plantingsToldTooLate } from '../too-late-notice.js';

export type LedgerStanding = 'open' | 'closed' | 'taken_back';

export interface LedgerCard {
  readonly task: Task;
  readonly standing: LedgerStanding;
}

function releasedAfter(tasks: readonly Task[], from: Date): readonly Task[] {
  const after = from.getTime();
  return tasks.filter((task) => task.created_at.getTime() > after);
}

/**
 * Reads the cards released so far as one space's day sees them. A closed card was answered or
 * expired: it still counts as recently released, but it is no longer open. A card taken back
 * counts only against the week.
 */
export function contextFromLedger(
  cards: readonly LedgerCard[],
  spaceId: string,
  at: Date,
): Pick<
  GenerationContext,
  'openTasks' | 'recentlyReleased' | 'toldTooLate' | 'releasedThisWeek' | 'cardsThisWeek'
> {
  const released = cards.map((card) => card.task);
  const here = cards.filter((card) => card.task.garden_space_id === spaceId);
  const open = here.filter((card) => card.standing === 'open').map((card) => card.task);
  const kept = here.filter((card) => card.standing !== 'taken_back').map((card) => card.task);
  const weekStart = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS);
  return {
    openTasks: open.filter((task) => task.window_end.getTime() >= at.getTime()),
    recentlyReleased: releasedAfter(kept, addDays(at, -RECENT_RELEASE_DAYS)),
    toldTooLate: plantingsToldTooLate(released),
    releasedThisWeek: releasedAgainstTheWeek(releasedAfter(released, weekStart)),
    cardsThisWeek: releasedAfter(
      here.map((card) => card.task),
      weekStart,
    ),
  };
}
