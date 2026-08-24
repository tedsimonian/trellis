import AsyncStorage from '@react-native-async-storage/async-storage';

import { AWAY_KEY } from '../device-keys';
import { awayRecordFrom, type AwayRecord } from './away';

/**
 * Where the record of the gardener's last visit is kept, which is the only thing
 * in this file.
 *
 * The rules are in `away.ts` and the device is here, which is the split
 * `measured-cell-store.ts` keeps for the measured cells.
 *
 * **A refused read or write costs one sentence and never anything else.** A
 * read that fails is read as no record, so the app says nothing and the visit
 * being made now becomes what the next absence is measured from; a write that
 * fails leaves the previous visit standing, so the next opening counts from
 * further back than it should. Neither is a failure a gardener can act on and
 * neither is reported, which is what the design system asks for: the band is a
 * fact that asks nothing, and its absence asks nothing either.
 */

/**
 * What the device remembers about the last visit.
 *
 * @returns The record, or null where the device has never been told or cannot
 *          answer.
 */
export async function readAwayRecord(): Promise<AwayRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(AWAY_KEY);
    return raw === null ? null : awayRecordFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Writes down the visit being made now.
 *
 * @param record - The record `openingRecord` settled on.
 */
export async function writeAwayRecord(record: AwayRecord): Promise<void> {
  try {
    await AsyncStorage.setItem(AWAY_KEY, JSON.stringify(record));
  } catch {
    // The device refused. The previous visit stands, so the next opening counts
    // from further back than it should and nothing else is affected.
  }
}
