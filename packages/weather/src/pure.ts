/**
 * The half of this package that has no filesystem in it.
 *
 * The same split `@trellis/climate/pure` makes, and for the same reason: the
 * phone fetches its own forecast during onboarding, so the Open-Meteo client
 * and the frost-probability provider are bundled by Metro. `source.ts` reads
 * and writes the committed recordings and `observed.ts` replays them, and both
 * are a command line concern, so neither is here.
 */

export * from './frost.js';
export * from './open-meteo.js';
