import { FROST_TOLERANCE_VALUES } from '@trellis/domain';

export function frostToleranceIndex(value: string): number {
  return FROST_TOLERANCE_VALUES.indexOf(value as (typeof FROST_TOLERANCE_VALUES)[number]);
}
