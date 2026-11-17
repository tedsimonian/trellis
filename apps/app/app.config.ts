import type { ConfigContext, ExpoConfig } from 'expo/config';

import { color } from '@trellis/design-tokens';

import { resolveBuildCommit, resolveBuildEnv } from './build-env.ts';
import { BUILD_COMMIT_EXTRA_KEY } from './src/device/build-identity.ts';
import { PUBLIC_ENV_EXTRA_KEY } from './src/device/env-contract.ts';

const KEYSTORE_BOUND_APP_ID = 'com.tedsimonian.trellis';

const SLUG = 'trellis';

const EXPO_ACCOUNT = 'tedsimoniandev';

const KEYSTORE_BOUND_EAS_PROJECT_ID = '61a93337-44d8-4bdd-8fc0-59f3444d23f8';

const SCHEME = 'trellis';

const BRAND_DIRECTORY = 'assets/brand';

const ANDROID_SPLASH_CIRCLE_DP = 192;

const APP_VERSION = '0.1.0';

const EAS_UPDATE_URL = `https://u.expo.dev/${KEYSTORE_BOUND_EAS_PROJECT_ID}`;

export default ({ projectRoot }: ConfigContext): ExpoConfig => {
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
    runtimeVersion: {
      policy: 'fingerprint',
    },
    icon: `./${BRAND_DIRECTORY}/icon.png`,
    android: {
      package: KEYSTORE_BOUND_APP_ID,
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
    plugins: [
      ['expo-status-bar', { hidden: true }],
      ['expo-navigation-bar', { hidden: true }],
      ['expo-secure-store', { faceIDPermission: false }],
      'expo-apple-authentication',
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
    experiments: {
      reactCompiler: true,
    },
    extra: {
      eas: { projectId: KEYSTORE_BOUND_EAS_PROJECT_ID },
      [PUBLIC_ENV_EXTRA_KEY]: publicEnv,
      [BUILD_COMMIT_EXTRA_KEY]: resolveBuildCommit(),
    },
  };
};
