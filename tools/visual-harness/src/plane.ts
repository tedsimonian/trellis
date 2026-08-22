/**
 * Reading and writing a plane of numbers, one pixel at a time.
 *
 * A `Float64Array` index is `number | undefined` under this repository's
 * TypeScript settings, and correctly so: nothing in the type system knows the
 * index is inside the array. Every read of a plane therefore needs a fallback,
 * and written inline that fallback is a branch in the middle of a loop that had
 * no branch in it. Four of them turn a straight-line convolution into a function
 * the complexity gate refuses.
 *
 * So the fallback lives here, once, in a function whose whole body is that one
 * branch. The loops that call it read as the arithmetic they are.
 */

/**
 * One value of a plane.
 *
 * @param values - The plane.
 * @param index - Where in it.
 * @returns The value, or zero where the index is outside the plane.
 */
export function at(values: Float64Array, index: number): number {
  return values[index] ?? 0;
}

/**
 * Adds one value into a plane.
 *
 * @param into - The plane.
 * @param index - Where in it.
 * @param value - What to add.
 */
export function add(into: Float64Array, index: number, value: number): void {
  into[index] = at(into, index) + value;
}
