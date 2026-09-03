import { type BuildIdentity } from '../build-identity';
// Type-only, so it is erased before the bundler sees this file and carries no
// `require` of its own; it is what types the deferred load below.
import type * as ReadBuildIdentityModule from '../read-build-identity';

/**
 * Which build the phone is running, read in a way that cannot itself throw.
 *
 * `read-build-identity.ts` is the ordinary reader and the account screen calls
 * it directly. This one exists because of when it is called: the app has just
 * failed to start, and a native module's own module body is one of the things
 * that could have stopped it. `read-build-identity.ts` imports
 * `expo-application` and `expo-constants` at the top of the file, so anything
 * that reaches it with a static `import` loads both of them before the entry's
 * `try` block is ever entered, and a throw from either would take the crash
 * screen down with the app it exists to report on.
 *
 * **So the module is loaded on demand rather than imported**, which is the same
 * measured reason the entry defers the app; `index.ts` carries the whole of that
 * reading. Where the load fails there is still a screen, just one that cannot
 * say which build drew it, which is what `buildLine` and `commitLine` in
 * `you/copy.ts` already have words for.
 */

/** What is stated where the build could not be read at all. */
const NOTHING_READ: BuildIdentity = { version: null, versionCode: null, commit: null };

/**
 * What the installed copy says about itself, or nulls throughout.
 *
 * @returns What the phone says about itself, and never a throw.
 */
export function buildOrNothing(): BuildIdentity {
  try {
    const read = require('../read-build-identity') as typeof ReadBuildIdentityModule;
    return read.readBuildIdentity();
  } catch {
    return NOTHING_READ;
  }
}
