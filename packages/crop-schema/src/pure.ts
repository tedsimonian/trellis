/**
 * Everything in this package that never touches a filesystem.
 *
 * The schema, the plausibility bounds and the cross-crop linter are arithmetic
 * over values that are already in memory. `load.ts` is the one module that
 * reads `data/crops`, and it is deliberately not re-exported here.
 *
 * The split exists because two module resolvers read this repository. Node
 * resolves the tools, the curator and the tests, and `node:fs/promises` is
 * ordinary there. Metro bundles the phone app, has no such module, and fails
 * the whole build rather than the one import. So anything the app may reach,
 * directly or through `@trellis/task-engine`, has to come through this entry
 * point. `@trellis/crop-schema` itself still exports both halves, so nothing
 * outside the app's dependency graph has to care.
 */

export * from './schema.js';
export * from './bounds.js';
export * from './lint.js';
export * from './folk-measures.js';
export * from './unit-tokens.js';
