import { Platform, type PlatformOSType } from 'react-native';

import type { BuildIdentity } from './build-identity';
import { readBuildIdentity as realReadBuildIdentity } from './read-build-identity.ts';

/**
 * A build identity for a browser, which is running no build and so has none.
 *
 * `metro.config.js` resolves this file in place of `read-build-identity.ts` when
 * the harness asks it to, and never otherwise. Without it the Account screen's
 * three web pictures all draw the block's absent state, because
 * `expo-application` answers null on the web and nothing published a commit into
 * a bundle the development server made. That is a real state and it is not the
 * one a reviewer holding the card is judging.
 *
 * The figures are the harness's own, and they are deliberately not plausible as
 * a real build: a picture of this screen is a picture of the block's shape, and
 * a reviewer must not read any of them as a fact about anything.
 *
 * **On a phone it delegates, and it did not until 19 August 2026.** This file
 * carried no condition of any kind, so a device build made under the harness
 * flag drew version zero at a commit of forty zeros while `expo-application` sat
 * beside it holding the true answer. Replacing a true reading with a false one
 * is the opposite of what a stand-in is for, and the whole reason the block
 * exists is to say which build a picture came from.
 *
 * The drawing is untouched on either platform. Only what the reader answers
 * changes.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/** Where a real version would be. All zeroes, because no release has ever carried it. */
const HARNESS_VERSION = '0.0.0';

/** Where a real version code would be. Zero, because no build has ever carried it. */
const HARNESS_VERSION_CODE = '0';

/** Where a real commit would be, at the full length the reader hands on. */
const HARNESS_COMMIT = '0000000000000000000000000000000000000000';

/** What the harness draws where there is no build to read. */
const HARNESS_IDENTITY: BuildIdentity = {
  version: HARNESS_VERSION,
  versionCode: HARNESS_VERSION_CODE,
  commit: HARNESS_COMMIT,
};

/**
 * Which build a picture came from, given the platform.
 *
 * @param os - The platform the app is running on.
 * @returns The stand-in figures in a browser, and the phone's own everywhere else.
 */
export function buildIdentityOn(os: PlatformOSType): BuildIdentity {
  return os === 'web' ? HARNESS_IDENTITY : realReadBuildIdentity();
}

/**
 * Which build the app is running.
 *
 * @returns The build identity to draw.
 */
export function readBuildIdentity(): BuildIdentity {
  return buildIdentityOn(Platform.OS);
}
