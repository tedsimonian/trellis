import { positiveInt, type PositiveInt } from '@trellis/domain';

import { capacityFor, type CapacityInput } from './capacity.js';

const FEWEST_PLANTS = 1;

export function plantCountFor(input: CapacityInput): PositiveInt {
  return positiveInt(Math.max(FEWEST_PLANTS, capacityFor(input).count));
}
