import type { CalendarDay } from '@trellis/domain';

import { DAY_LIST_KEY } from '../device/device-keys';
import { readStoredJson, writeStoredJson } from '../device/stored-json';
import { listedDayFrom, type ListedDay } from './listing';

export async function readListedDay(today: CalendarDay): Promise<ListedDay | null> {
  return readStoredJson(DAY_LIST_KEY, (stored) => listedDayFrom(stored, today), null);
}

export async function writeListedDay(listed: ListedDay): Promise<void> {
  await writeStoredJson(DAY_LIST_KEY, listed);
}
