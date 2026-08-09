/**
 * The one place this app reads the wall clock.
 *
 * Plan section 16.2: nothing inside the engine may read a clock, because a
 * season that reads its own clock cannot be replayed and a seasonal product can
 * only be tested by replaying a season. The rule is enforced by ESLint, and the
 * carve-out is the edge: `tools/simulate/src/cli.ts` is the command line's edge
 * and this is the phone's. Everything past it takes the instant as an argument.
 *
 * It is a function rather than a constant so that a screen decides when to read
 * it, and it returns an instant rather than a date so that the one conversion
 * into the gardener's calendar day happens where that conversion is explained.
 */

/**
 * The current instant.
 *
 * @returns Now, from the device's own clock.
 */
export function now(): Date {
  return new Date();
}
