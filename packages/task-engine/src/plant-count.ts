import { capacityFor, type CapacityInput } from './capacity.js';

/**
 * How many plants of one crop a planting in this container is created with.
 *
 * The count was the constant 1 on every planting this product created, on both
 * flows that create one, which is why a raised bed with room for a hundred
 * radishes was handed one seed job reading "Enough for 1 plant". The captain
 * settled it on 24 August 2026: "Plant count. Today it is the constant 1, which
 * is why a bed holding about a hundred and four plants is offered seed for one.
 * It is computed from the container's own dimensions and the crop's published
 * spacing. Nothing here is typed in by hand."
 *
 * **What it is derived from is `capacity.ts` and is not restated here.** That
 * module is the one judgement about what a container can hold of a crop, read by
 * the crop shortlist, by the flow that adds a plant, by the card that moves one
 * and by the catalogue's own condition matrix, and it says in full where the
 * container's ground comes from, why the crop's own spacing is read at its `max`
 * end, and what a container holding more than one crop does. What is left here
 * is the one thing a planting needs that a capacity does not have: a floor.
 */

/**
 * The fewest plants any planting is ever created with.
 *
 * A planting exists because the gardener chose to grow the crop, so nought is
 * never the answer, and `plantingSchema` refuses it in any case. It is a floor
 * under a derived figure rather than a value anything starts from: it bites only
 * where the room in the container is smaller than one plant of that crop needs,
 * which is a bed the gardener has over-subscribed rather than a count nobody
 * computed.
 *
 * It is here and not on the capacity because the two answer different questions.
 * A capacity says how much room there is, and nought is a true answer to that; a
 * planting says how many plants the gardener is growing, and the gardener has
 * already said at least one.
 */
const FEWEST_PLANTS = 1;

/**
 * How many plants of this crop the planting holds.
 *
 * @param input - The container, the crop and how many crops share the container.
 * @returns The count, never below one.
 */
export function plantCountFor(input: CapacityInput): number {
  return Math.max(FEWEST_PLANTS, capacityFor(input).count);
}
