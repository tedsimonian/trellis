import { guardFrostDates } from '@trellis/climate/pure';
import { climateCellFrom, storedCellRowSchema } from '@trellis/db/garden-read';
import type { ClimateCell } from '@trellis/domain';
import { z } from 'zod';

import type { MovedPlace } from '../../model/season';

import type { ReadAnswer } from './restore';

const storedCellsSchema = z.array(storedCellRowSchema);

type StoredCellRow = z.infer<typeof storedCellRowSchema>;

export type StoredCellAnswer =
  | { readonly kind: 'unread' }
  | {
      readonly kind: 'held';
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

// decisions/0105: which cell the phone plans against once the account holds the garden's place
export function storedCellAnswer(held: ClimateCell, answer: ReadAnswer | null): StoredCellAnswer {
  const stored = storedRowOf(answer);
  if (stored === undefined) return { kind: 'unread' };
  const { cell, warning } = guardFrostDates(climateCellFrom(stored));
  const adopt =
    plannedFrom(cell) === plannedFrom(held) ? null : { climate: cell, climateWarning: warning };
  return { kind: 'held', adopt };
}
