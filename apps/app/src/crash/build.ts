import { type BuildIdentity } from '../device/build-identity';
import type * as ReadBuildIdentityModule from '../device/read-build-identity';

const NOTHING_READ: BuildIdentity = { version: null, versionCode: null, commit: null };

/**
 * Reads the build identity, or nothing when the read throws. The module is loaded with `require`,
 * because a bundler hoists an `import` above this `try`, where its throw could not be caught.
 */
export function buildOrNothing(): BuildIdentity {
  try {
    const read = require('../device/read-build-identity') as typeof ReadBuildIdentityModule;
    return read.readBuildIdentity();
  } catch {
    return NOTHING_READ;
  }
}
