import type { BuildIdentity } from './build-identity';

/**
 * A build identity for the visual harness, which is running in a browser and so
 * has none.
 *
 * `metro.config.js` resolves this file in place of `read-build-identity.ts` when
 * the harness asks it to, and never otherwise. Without it the Account screen's
 * three pictures all draw the block's absent state, because `expo-application`
 * answers null on the web and nothing published a commit into a bundle the
 * development server made. That is a real state and it is not the one a
 * reviewer holding the card is judging.
 *
 * The figures are the harness's own, and they are deliberately not plausible as
 * a real build: a picture of this screen is a picture of the block's shape, and
 * a reviewer must not read either number as a fact about anything.
 *
 * The drawing is untouched. Only what the reader answers changes.
 */

/** Where a real version code would be. Zero, because no build has ever carried it. */
const HARNESS_VERSION_CODE = '0';

/** Where a real commit would be, at the full length the reader hands on. */
const HARNESS_COMMIT = '0000000000000000000000000000000000000000';

/**
 * What the harness draws in place of a build.
 *
 * @returns The stand-in build identity.
 */
export function readBuildIdentity(): BuildIdentity {
  return { versionCode: HARNESS_VERSION_CODE, commit: HARNESS_COMMIT };
}
