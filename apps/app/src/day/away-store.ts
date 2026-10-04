import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CalendarDay } from '@trellis/domain';

import { AWAY_KEY } from '../device/device-keys';
import { awayRecordFrom, openingRecord, type AwayRecord } from './away';

export async function readAwayRecord(): Promise<AwayRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(AWAY_KEY);
    return raw === null ? null : awayRecordFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function writeAwayRecord(record: AwayRecord): Promise<void> {
  try {
    await AsyncStorage.setItem(AWAY_KEY, JSON.stringify(record));
  } catch {
    // Ignored.
  }
}

export async function readAwaySince(today: CalendarDay): Promise<CalendarDay | null> {
  const { reported } = openingRecord(await readAwayRecord(), today);
  return reported?.on === today ? reported.from : null;
}
