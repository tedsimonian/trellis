import type { ConfigContext, ExpoConfig } from 'expo/config';

import { color } from '@trellis/design-tokens';

// The `.ts` extension is required: Node resolves these imports as written (decisions/0068).
import { resolveBuildCommit, resolveBuildEnv } from './build-env.ts';
import { BUILD_COMMIT_EXTRA_KEY } from './src/device/build-identity.ts';
import { PUBLIC_ENV_EXTRA_KEY } from './src/device/env-contract.ts';

// Permanent: the Android keystore and the Google OAuth client both name it (decisions/0068).
const KEYSTORE_BOUND_APP_ID = 'com.tedsimonian.trellis';

const SLUG = 'trellis';

// Named, not inferred from the logged-in account: decisions/0068.
const EXPO_ACCOUNT = 'tedsimoniandev';

// Permanent, and written by hand because `eas init` cannot write a dynamic config: decisions/0068.
const KEYSTORE_BOUND_EAS_PROJECT_ID = '61a93337-44d8-4bdd-8fc0-59f3444d23f8';

const SCHEME = 'trellis';

const BRAND_DIRECTORY = 'assets/brand';

// Android fits a splash icon inside a 192 dp circle: decisions/0068.
const ANDROID_SPLASH_CIRCLE_DP = 192;

const APP_VERSION = '0.1.0';

const EAS_UPDATE_URL = `https://u.expo.dev/${KEYSTORE_BOUND_EAS_PROJECT_ID}`;

export default ({ projectRoot }: ConfigContext): ExpoConfig => {
  // The schema strips undeclared keys, so only declared public values reach `extra`.
  const publicEnv = resolveBuildEnv(projectRoot, 'the build environment');

  return {
    name: 'Trellis',
    slug: SLUG,
    owner: EXPO_ACCOUNT,
    version: APP_VERSION,
    scheme: SCHEME,
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    platforms: ['android', 'ios'],
    updates: {
      url: EAS_UPDATE_URL,
    },
    // Fingerprint, not `appVersion`: decisions/0068.
    runtimeVersion: {
      policy: 'fingerprint',
    },
    // Each brand file is described in `assets/brand/README.md`.
    icon: `./${BRAND_DIRECTORY}/icon.png`,
    android: {
      package: KEYSTORE_BOUND_APP_ID,
      // Three layers, and `backgroundColor` as well as `backgroundImage`: decisions/0068.
      adaptiveIcon: {
        foregroundImage: `./${BRAND_DIRECTORY}/adaptive-foreground.png`,
        backgroundImage: `./${BRAND_DIRECTORY}/adaptive-background.png`,
        monochromeImage: `./${BRAND_DIRECTORY}/adaptive-monochrome.png`,
        backgroundColor: color('bg.canvas', 'light'),
      },
    },
    ios: {
      bundleIdentifier: KEYSTORE_BOUND_APP_ID,
      supportsTablet: false,
      usesAppleSignIn: true,
    },
    // google-signin and expo-brightness are deliberately not listed: decisions/0068.
    plugins: [
      // Hidden here as well as at run time: decisions/0068.
      ['expo-status-bar', { hidden: true }],
      ['expo-navigation-bar', { hidden: true }],
      ['expo-secure-store', { faceIDPermission: false }],
      'expo-apple-authentication',
      // No options, deliberately: decisions/0068.
      'expo-notifications',
      [
        'expo-splash-screen',
        {
          image: `./${BRAND_DIRECTORY}/splash-mark.png`,
          imageWidth: ANDROID_SPLASH_CIRCLE_DP,
          resizeMode: 'contain',
          backgroundColor: color('bg.canvas', 'light'),
          dark: {
            image: `./${BRAND_DIRECTORY}/splash-mark-dark.png`,
            backgroundColor: color('bg.canvas', 'dark'),
          },
        },
      ],
    ],
    // The whole React Compiler switch: decisions/0068.
    experiments: {
      reactCompiler: true,
    },
    extra: {
      eas: { projectId: KEYSTORE_BOUND_EAS_PROJECT_ID },
      [PUBLIC_ENV_EXTRA_KEY]: publicEnv,
      // The one field `fingerprint.config.js` takes out of the runtime version: decisions/0068.
      [BUILD_COMMIT_EXTRA_KEY]: resolveBuildCommit(),
    },
  };
};
