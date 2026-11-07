import type { CropRecord } from '../schema.js';

export type CitedGroup = Pick<
  CropRecord['suitability'],
  'confidence' | 'field_confidence' | 'sources' | 'conflicts'
>;

export function citedGroups(record: CropRecord): readonly CitedGroup[] {
  return [
    record.suitability,
    record.medium,
    record.sowing,
    record.water,
    record.harvest,
    ...(record.training === null ? [] : [record.training]),
    ...(record.heat === null ? [] : [record.heat]),
  ];
}
