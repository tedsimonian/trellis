import { climateCellFrom, storedCellRowSchema } from '@trellis/db/garden-read';
import type { ClimateCell } from '@trellis/domain';
import { z } from 'zod';

const storedCellsSchema = z.array(storedCellRowSchema);

export function reusableCell(cellKey: string, rows: unknown): ClimateCell | null {
  const parsed = storedCellsSchema.safeParse(rows);
  if (!parsed.success) return null;
  const row = parsed.data.find((stored) => stored.cell_key === cellKey);
  if (row === undefined) return null;
  try {
    return climateCellFrom(row);
  } catch {
    return null;
  }
}
