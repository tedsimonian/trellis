import type { ClimateCell } from '@trellis/domain';

import { MEASURED_CELLS_KEY } from '../../device/device-keys';
import { readStoredJson, writeStoredJson } from '../../device/stored-json';

import {
  measuredCellFor,
  measuredCellsFrom,
  withMeasuredCell,
  NO_MEASURED_CELLS,
  type MeasuredCells,
} from '../../model/measured-cells';

async function read(): Promise<MeasuredCells> {
  return readStoredJson(MEASURED_CELLS_KEY, measuredCellsFrom, NO_MEASURED_CELLS);
}

export async function readMeasuredCell(cellKey: string): Promise<ClimateCell | null> {
  return measuredCellFor(await read(), cellKey);
}

export async function rememberMeasuredCell(cell: ClimateCell): Promise<void> {
  await writeStoredJson(MEASURED_CELLS_KEY, withMeasuredCell(await read(), cell));
}
