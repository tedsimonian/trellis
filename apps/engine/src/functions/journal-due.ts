import { climateCellKey } from '@trellis/climate/pure';
import { clockHour, type CalendarDay } from '@trellis/domain';

import { calendarDayIn, localHourIn } from '../timezone.js';
import type { JournalGarden } from './journal-store.js';

const LOCAL_CHECK_HOURS = [0, 5, 15].map(clockHour);

export interface DuePage {
  readonly personId: string;
  readonly today: CalendarDay;
}

function checksPassedBy(timeZone: string, at: Date): number {
  const hour = localHourIn(timeZone, at);
  return LOCAL_CHECK_HOURS.filter((checkHour) => checkHour <= hour).length;
}

function wasCheckedSinceTheLastCheckHour(checkedAt: Date, timeZone: string, at: Date): boolean {
  return (
    calendarDayIn(timeZone, checkedAt) === calendarDayIn(timeZone, at) &&
    checksPassedBy(timeZone, checkedAt) === checksPassedBy(timeZone, at)
  );
}

function isDue(garden: JournalGarden, at: Date): boolean {
  const { timezone, checked_at: checkedAt, changed_at: changedAt } = garden;
  if (garden.page_date !== calendarDayIn(timezone, at) || checkedAt === null) return true;
  if (garden.checked_place !== climateCellKey(garden.latitude, garden.longitude)) return true;
  if (changedAt !== null && changedAt > checkedAt) return true;
  return !wasCheckedSinceTheLastCheckHour(checkedAt, timezone, at);
}

/**
 * Names the pages to write this hour: a day with no page yet, a page whose forecast did not
 * answer last time, one whose garden, answers or place changed since, and every page once after
 * each local check hour, so a frost forecast in the afternoon still reaches the evening.
 */
export function pagesDueAt(gardens: readonly JournalGarden[], at: Date): readonly DuePage[] {
  return gardens
    .filter((garden) => isDue(garden, at))
    .map((garden) => ({
      personId: garden.person_id,
      today: calendarDayIn(garden.timezone, at),
    }));
}
