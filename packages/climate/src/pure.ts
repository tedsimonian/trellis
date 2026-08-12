/**
 * The half of this package that has no filesystem in it.
 *
 * The same split `@trellis/crop-schema/pure` makes, and for the same reason:
 * Metro bundles this code into the phone app now, because onboarding derives a
 * climate cell for the gardener's own coordinate rather than reading one off
 * disk. `store.ts` is the only module here that touches `node:fs`, and it is
 * the only one this entry point leaves out.
 *
 * The package root still exports everything, so nothing that runs in Node has
 * to change which specifier it writes.
 */

export * from './cell.js';
export * from './zone.js';
export * from './frost-confidence.js';
export * from './derive.js';
export * from './archive.js';
