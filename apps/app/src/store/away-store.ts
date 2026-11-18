import type { CalendarDay } from '@trellis/domain';

import { AWAY_KEY } from '../device/device-keys';
import { readStoredJson, writeStoredJson } from '../device/stored-json';
import { awayRecordFrom, openingRecord, type AwayRecord } from './away-record';

export async function readAwayRecord(): Promise<AwayRecord | null> {
  return readStoredJson(AWAY_KEY, awayRecordFrom, null);
}

export async function writeAwayRecord(record: AwayRecord): Promise<void> {
  await writeStoredJson(AWAY_KEY, record);
}

export async function readAwaySince(today: CalendarDay): Promise<CalendarDay | null> {
  const { reported } = openingRecord(await readAwayRecord(), today);
  return reported?.on === today ? reported.from : null;
}
