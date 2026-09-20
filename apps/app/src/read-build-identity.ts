import { nativeApplicationVersion, nativeBuildVersion } from 'expo-application';
import Constants from 'expo-constants';

import { buildCommitIn, type BuildIdentity } from './device/build-identity';

// `eas.json` sets `appVersionSource: remote`, so EAS owns the version code and `app.config.ts` never carries one.
// `expo-application` reads the installed binary, which the web bundle and the development server have none of, so `Constants.expoConfig` answers there.
export function readBuildIdentity(): BuildIdentity {
  return {
    version: nativeApplicationVersion ?? Constants.expoConfig?.version ?? null,
    versionCode: nativeBuildVersion,
    commit: buildCommitIn(Constants.expoConfig?.extra),
  };
}
