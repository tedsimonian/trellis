import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ClimateCell } from '@trellis/domain';

import { MEASURED_CELLS_KEY } from '../device-keys';

import {
  measuredCellFor,
  measuredCellsFrom,
  withMeasuredCell,
  NO_MEASURED_CELLS,
  type MeasuredCells,
} from './measured-cells';

/**
 * Where the measured cells are kept, which is the only thing in this file.
 *
 * The rules are in `measured-cells.ts` and the device is here, which is the
 * split `identity-store.ts` keeps for the identity ledger.
 *
 * Nothing here is held in React state and nothing re-renders on it. No screen
 * draws a frost date off this: the season carries the guarded reading every
 * screen already reads, and this is the measurement behind it, wanted only by
 * the two writes that hand a garden to the account.
 *
 * **A refused read or write costs a write and never a garden.** A garden with
 * no measurement recorded stays whole on the phone and is not sent, which is
 * the same place it was before this store existed. Nothing is reported for it,
 * because there is no gardener-facing failure to state.
 */

/**
 * Every cell this phone has measured.
 *
 * @returns The measurements, or nothing where the device has never been told or
 *          cannot answer.
 */
async function read(): Promise<MeasuredCells> {
  try {
    const raw = await AsyncStorage.getItem(MEASURED_CELLS_KEY);
    return raw === null ? NO_MEASURED_CELLS : measuredCellsFrom(JSON.parse(raw));
  } catch {
    return NO_MEASURED_CELLS;
  }
}

/**
 * What this phone measured for one cell key, or null.
 *
 * @param cellKey - The cell key the garden's place sits in.
 * @returns The measured cell, before the terrain guard, or null.
 */
export async function readMeasuredCell(cellKey: string): Promise<ClimateCell | null> {
  return measuredCellFor(await read(), cellKey);
}

/**
 * Writes down a cell this phone measured.
 *
 * Read and written in one act rather than folded into held state, for the
 * reason the identity ledger is: no two callers can be in flight together. A
 * cell is measured once at the end of setting up and once more when a garden is
 * read back out of the account, and neither can happen while the other is.
 *
 * @param cell - The cell as the phone derived it, before the terrain guard.
 */
export async function rememberMeasuredCell(cell: ClimateCell): Promise<void> {
  try {
    const next = withMeasuredCell(await read(), cell);
    await AsyncStorage.setItem(MEASURED_CELLS_KEY, JSON.stringify(next));
  } catch {
    // Storage refused. The garden stays whole on the phone, and the write that
    // would hand it to the account waits for a measurement it can send.
  }
}
