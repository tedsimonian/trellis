import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ClimateCell } from '@trellis/domain';

import { MEASURED_CELLS_KEY } from '../device/device-keys';

import {
  measuredCellFor,
  measuredCellsFrom,
  withMeasuredCell,
  NO_MEASURED_CELLS,
  type MeasuredCells,
} from '../model/measured-cells';

async function read(): Promise<MeasuredCells> {
  try {
    const raw = await AsyncStorage.getItem(MEASURED_CELLS_KEY);
    return raw === null ? NO_MEASURED_CELLS : measuredCellsFrom(JSON.parse(raw));
  } catch {
    return NO_MEASURED_CELLS;
  }
}

export async function readMeasuredCell(cellKey: string): Promise<ClimateCell | null> {
  return measuredCellFor(await read(), cellKey);
}

export async function rememberMeasuredCell(cell: ClimateCell): Promise<void> {
  try {
    const next = withMeasuredCell(await read(), cell);
    await AsyncStorage.setItem(MEASURED_CELLS_KEY, JSON.stringify(next));
  } catch {
    // Storage refused.
  }
}
