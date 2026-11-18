import { guardFrostDates } from '@trellis/climate/pure';
import { climateCellFrom, storedCellRowSchema } from '@trellis/db/garden-read';
import type { ClimateCell } from '@trellis/domain';
import { z } from 'zod';

import type { MovedPlace } from '../model/season-changes';
import type { ReadAnswer } from './replies';

const storedCellsSchema = z.array(storedCellRowSchema);

type StoredCellRow = z.infer<typeof storedCellRowSchema>;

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

export type StoredCellAnswer =
  | { readonly kind: 'unread' }
  | {
      readonly kind: 'read';
      readonly adopt: Pick<MovedPlace, 'climate' | 'climateWarning'> | null;
    };

function plannedFrom(cell: ClimateCell): string {
  return JSON.stringify([
    cell.hardiness_zone,
    cell.last_spring_frost,
    cell.first_autumn_frost,
    cell.growing_season_days,
    cell.soil_temp_10c_day_of_year,
    cell.warm_nights_day_of_year,
    cell.warm_soil_day_of_year,
    cell.warm_soil_never,
  ]);
}

function storedRowOf(answer: ReadAnswer | null): StoredCellRow | undefined {
  if (answer?.error !== null) return undefined;
  const parsed = storedCellsSchema.safeParse(answer.data);
  return parsed.success ? parsed.data[0] : undefined;
}

/**
 * Says whether the phone should plan against the climate cell the account stores for the garden's
 * place. Cells are shared rows a client never rewrites, so the stored one can differ from the cell
 * this phone measured, and planning against it dates a sowing from the day the engine does.
 */
export function storedCellAnswer(
  phoneCell: ClimateCell,
  answer: ReadAnswer | null,
): StoredCellAnswer {
  const stored = storedRowOf(answer);
  if (stored === undefined) return { kind: 'unread' };
  const { cell, warning } = guardFrostDates(climateCellFrom(stored));
  const adopt =
    plannedFrom(cell) === plannedFrom(phoneCell)
      ? null
      : { climate: cell, climateWarning: warning };
  return { kind: 'read', adopt };
}
