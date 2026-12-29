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

type CheckedGarden = JournalGarden & { readonly checked_at: Date };

function hasBeenChecked(garden: JournalGarden, today: CalendarDay): garden is CheckedGarden {
  return garden.page_date === today && garden.checked_at !== null;
}

function hasMoved(garden: JournalGarden): boolean {
  return garden.checked_place !== climateCellKey(garden.latitude, garden.longitude);
}

function hasChangedSinceItsCheck(garden: CheckedGarden): boolean {
  return garden.changed_at !== null && garden.changed_at > garden.checked_at;
}

function isDue(garden: JournalGarden, at: Date): boolean {
  if (!hasBeenChecked(garden, calendarDayIn(garden.timezone, at))) return true;
  if (hasMoved(garden) || hasChangedSinceItsCheck(garden)) return true;
  return !wasCheckedSinceTheLastCheckHour(garden.checked_at, garden.timezone, at);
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
