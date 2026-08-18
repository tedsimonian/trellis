import { nativeBuildVersion } from 'expo-application';
import Constants from 'expo-constants';

import { buildCommitIn, type BuildIdentity } from './build-identity';

/**
 * Which build the phone is running, read off the phone.
 *
 * The edge, in the split `build-identity.ts` describes: this file names the two
 * Expo modules and decides nothing.
 *
 * `nativeBuildVersion` reads Android's own package information rather than the
 * app config, which matters here: `eas.json` sets `appVersionSource: remote`, so
 * EAS owns the version code and `app.config.ts` never sees one. Anything reading
 * the config would therefore answer nothing on every build there has ever been.
 * `expo-constants` states the same thing about its own deprecated
 * `platform.android.versionCode`, and points here.
 *
 * Both values are module constants on the Expo side, so this is a read rather
 * than a call to the device and can be taken once at module load.
 *
 * @returns The build drawing this screen. Either half may be null.
 */
export function readBuildIdentity(): BuildIdentity {
  return {
    versionCode: nativeBuildVersion,
    commit: buildCommitIn(Constants.expoConfig?.extra),
  };
}
