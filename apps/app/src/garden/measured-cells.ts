import { climateCellSchema, type ClimateCell } from '@trellis/domain';
import { z } from 'zod';

const measuredCellsSchema = z.record(z.string().min(1), climateCellSchema);

export type MeasuredCells = z.infer<typeof measuredCellsSchema>;

export const NO_MEASURED_CELLS: MeasuredCells = {};

export const NO_MEASUREMENT = 'this handset holds no measured climate cell for that place';

export function measuredCellsFrom(stored: unknown): MeasuredCells {
  const parsed = measuredCellsSchema.safeParse(stored);
  return parsed.success ? parsed.data : NO_MEASURED_CELLS;
}

export function withMeasuredCell(current: MeasuredCells, cell: ClimateCell): MeasuredCells {
  return { ...current, [cell.cell_key]: cell };
}

export function measuredCellFor(measured: MeasuredCells, cellKey: string): ClimateCell | null {
  return measured[cellKey] ?? null;
}
