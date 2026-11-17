import { nativeApplicationVersion, nativeBuildVersion } from 'expo-application';
import Constants from 'expo-constants';

import { buildCommitIn, type BuildIdentity } from './build-identity';

/**
 * Reads the installed binary's version, version code and commit. With no binary, as on the web or
 * the development server, the version comes from the app config and the version code stays null,
 * because EAS owns the version code and the config never carries one.
 */
export function readBuildIdentity(): BuildIdentity {
  return {
    version: nativeApplicationVersion ?? Constants.expoConfig?.version ?? null,
    versionCode: nativeBuildVersion,
    commit: buildCommitIn(Constants.expoConfig?.extra),
  };
}
