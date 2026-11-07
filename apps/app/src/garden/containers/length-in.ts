import { formatMeasurement, type UnitPreferences } from '@trellis/domain';

const CENTIMETRES = 'cm' as const;

export function lengthIn(centimetres: number, units: UnitPreferences): string {
  return formatMeasurement({ value: centimetres, unit: CENTIMETRES }, units);
}
