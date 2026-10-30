import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CalendarDay } from '@trellis/domain';

import { DAY_LIST_KEY } from '../device/device-keys';
import { listedDayFrom, type ListedDay } from './listing';

export async function readListedDay(today: CalendarDay): Promise<ListedDay | null> {
  try {
    const raw = await AsyncStorage.getItem(DAY_LIST_KEY);
    return raw === null ? null : listedDayFrom(JSON.parse(raw), today);
  } catch {
    return null;
  }
}

export async function writeListedDay(listed: ListedDay): Promise<void> {
  try {
    await AsyncStorage.setItem(DAY_LIST_KEY, JSON.stringify(listed));
  } catch {
    // Ignored.
  }
}
