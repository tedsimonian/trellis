import { formatMeasurement, type UnitPreferences } from '@trellis/domain';

export {
  bandById,
  bandLabel,
  bandsFor,
  depthBands,
  figureInUnit,
  figureOf,
  lengthBands,
  middleOf,
  sizeAnswerFor,
  unitOfAnswer,
  type SizeAnswer,
  type SizeDimension,
} from '@trellis/domain';

const CENTIMETRES = 'cm' as const;

export function lengthIn(centimetres: number, units: UnitPreferences): string {
  return formatMeasurement({ value: centimetres, unit: CENTIMETRES }, units);
}

export { bedVolumeLitres } from '@trellis/domain';
