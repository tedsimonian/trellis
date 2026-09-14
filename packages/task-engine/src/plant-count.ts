import { capacityFor, type CapacityInput } from './capacity.js';

const FEWEST_PLANTS = 1;

export function plantCountFor(input: CapacityInput): number {
  return Math.max(FEWEST_PLANTS, capacityFor(input).count);
}
