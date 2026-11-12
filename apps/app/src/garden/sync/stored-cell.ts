import { climateCellFrom, storedCellRowSchema } from '@trellis/db/garden-read';
import type { ClimateCell } from '@trellis/domain';
import { z } from 'zod';

import type { ReadAnswer } from './restore';

const storedCellsSchema = z.array(storedCellRowSchema);

export type ReadStoredCell = (cellKey: string) => PromiseLike<ReadAnswer>;

// decisions/0105: which cell a place is planned against when the account already holds one
export async function cellAsStored(
  measured: ClimateCell,
  readCell: ReadStoredCell,
): Promise<ClimateCell> {
  const answer = await Promise.resolve(readCell(measured.cell_key)).catch(() => null);
  if (answer?.error !== null) return measured;
  const parsed = storedCellsSchema.safeParse(answer.data);
  const [stored] = parsed.success ? parsed.data : [];
  return stored === undefined ? measured : climateCellFrom(stored);
}
