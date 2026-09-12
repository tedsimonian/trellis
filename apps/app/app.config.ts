import type { ConfigContext, ExpoConfig } from 'expo/config';

import { color } from '@trellis/design-tokens';

// The `.ts` extension is required here, because Expo transpiles this one file
// and then lets Node resolve whatever it imports. See build-env.ts.
import { resolveBuildCommit, resolveBuildEnv } from './build-env.ts';
import { BUILD_COMMIT_EXTRA_KEY } from './src/build-identity.ts';
import { PUBLIC_ENV_EXTRA_KEY } from './src/env-contract.ts';

/**
 * The application identifier, used for the Android package and the iOS bundle
 * identifier alike.
 *
 * Settled by the captain on 2026-08-08 and permanent. EAS stamps it into the
 * Android upload keystore on the first build, and the Google OAuth client that
 * authorises sign-in names this string together with that keystore's SHA-1
 * fingerprint. Changing it invalidates the key and the OAuth client together.
 */
const APP_ID = 'com.tedsimonian.trellis';

/** The Expo project slug. Part of the EAS project's identity, so it is as permanent as the app id. */
const SLUG = 'trellis';

/**
 * The Expo account that owns the EAS project, its builds and its Android
 * keystore.
 *
 * Named rather than inferred from whoever is logged in, so a build from a
 * second machine or from a token cannot quietly create a second project with a
 * second signing key.
 */
const EXPO_ACCOUNT = 'tedsimoniandev';

/**
 * The EAS project this app builds under, at
 * https://expo.dev/accounts/tedsimoniandev/projects/trellis.
 *
 * Written here rather than discovered, because it is what ties a build to the
 * Android keystore EAS generated on the first one. A different id means a
 * different key, and a different key means Google stops accepting the sign-in.
 * `eas init` cannot write it into a dynamic config, so it is set by hand.
 */
const EAS_PROJECT_ID = '61a93337-44d8-4bdd-8fc0-59f3444d23f8';

/**
 * The deep link scheme the development client uses to reopen the app.
 *
 * Distinct from the Google sign-in redirect, which native sign-in does not use
 * at all: Google Play Services returns the ID token in process rather than
 * through a browser redirect.
 */
const SCHEME = 'trellis';

/**
 * Where the drawn mark lives, relative to this file.
 *
 * Written once because six paths below share it and because
 * `tools/brand/src/assets.ts` is the only other place that names this
 * directory: those two files are the whole contract with Expo.
 */
const BRAND_DIRECTORY = 'assets/brand';

/**
 * How wide the mark is drawn on the splash, in dp.
 *
 * Android's rule for a splash icon without an icon background is that it "must
 * be 288x288 dp, and fit within a circle 192 dp in diameter". `splash-mark.png`
 * is cropped to exactly that safe circle, so naming 192 here puts the mark on
 * the circle Android reserves for it rather than near it. iOS has no such rule
 * and takes the same figure, so the two platforms open on the same picture.
 */
const SPLASH_MARK_DP = 192;

/** Marketing version. EAS owns the Android version code, per `appVersionSource: remote` in eas.json. */
const APP_VERSION = '0.1.0';

/**
 * Where `expo-updates` asks for a new JavaScript bundle.
 *
 * The address is the EAS project id, so it moves with the project rather than
 * being a second thing to keep in step. Which updates a given build is offered
 * is decided by the channel its build profile names in eas.json, not here.
 */
const EAS_UPDATE_URL = `https://u.expo.dev/${EAS_PROJECT_ID}`;

export default ({ projectRoot }: ConfigContext): ExpoConfig => {
  // Zod strips what it does not declare, so this is both the validation and the
  // barrier: only the declared public values can reach `extra`, whatever else
  // happens to be in the environment.
  const publicEnv = resolveBuildEnv(projectRoot, 'the build environment');

  return {
    name: 'Trellis',
    slug: SLUG,
    owner: EXPO_ACCOUNT,
    version: APP_VERSION,
    scheme: SCHEME,
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    // Android and iOS are the product. Web is the visual harness and nothing
    // else: `tools/visual-harness` bundles this app with react-native-web so a
    // screen can be photographed and laid beside the prototype without a phone
    // in the room. Nothing is ever built or shipped for it, and the two
    // packages that make it possible, react-dom and react-native-web, are
    // devDependencies of the workspace root rather than of this app.
    //
    // Declaring it here is what makes `expo start --web` serve a page instead
    // of the manifest. It also moves this app's EAS fingerprint, so the first
    // merge after this lands builds a new APK rather than publishing an update
    // to the old one. See tools/visual-harness/README.md.
    platforms: ['android', 'ios', 'web'],
    updates: {
      url: EAS_UPDATE_URL,
    },
    // The fingerprint policy, not `appVersion`. This project uses continuous
    // native generation, so the native side is derived from this file and its
    // dependencies rather than checked in, and the fingerprint is the only
    // runtime version that notices when that derivation changes. An SDK bump or
    // a new native module then produces a runtime a stale build cannot claim,
    // which is what stops an update reaching a binary that cannot run it.
    runtimeVersion: {
      policy: 'fingerprint',
    },
    // The mark, drawn by `pnpm brand:generate` from `tools/brand`. See
    // `assets/brand/README.md` for what each file is and where it lands.
    icon: `./${BRAND_DIRECTORY}/icon.png`,
    android: {
      package: APP_ID,
      // Three layers rather than one, because a launcher masks an icon to
      // whatever shape it likes and animates the two colour layers against each
      // other. The trellis is the background, so it is the half that may be
      // clipped, and the leaf is the foreground, so it stands in the safe zone
      // and never is. `backgroundColor` is set as well as `backgroundImage`
      // because Expo writes an `iconBackground` colour into colours.xml either
      // way, and its default is white.
      adaptiveIcon: {
        foregroundImage: `./${BRAND_DIRECTORY}/adaptive-foreground.png`,
        backgroundImage: `./${BRAND_DIRECTORY}/adaptive-background.png`,
        monochromeImage: `./${BRAND_DIRECTORY}/adaptive-monochrome.png`,
        backgroundColor: color('bg.canvas', 'light'),
      },
    },
    ios: {
      bundleIdentifier: APP_ID,
      supportsTablet: false,
    },
    // `@react-native-google-signin/google-signin` is deliberately not listed.
    // Without Firebase its config plugin does one thing, append the iOS URL
    // scheme, and it refuses to run without an `iosUrlScheme` derived from an
    // iOS OAuth client. iOS is deferred (plan section 2.5) so no such client
    // exists, and Android needs nothing from the plugin: the native module
    // autolinks, and Google Play Services resolves its OAuth client from the
    // package name and signing certificate. Add the plugin with the iOS client.
    //
    // `expo-brightness` is deliberately not listed either. Its config plugin
    // does one thing, add the Android `WRITE_SETTINGS` permission, and this app
    // only ever reads a brightness and only on iOS: Android answers with a real
    // light sensor instead. Asking for the permission to change a phone's
    // brightness, in order to never change it, is a permission prompt the
    // product would have to explain and could not justify.
    //
    // `expo-secure-store` is listed, and its one job here is Android. The
    // plugin points the manifest's backup and data-extraction rules at the
    // module's own XML, which keeps the keystore-backed entries out of Android
    // Auto Backup and out of an ADB backup. That is the second half of what
    // finding 17 of the 2026-08-10 audit named, the first half being that the
    // session is encrypted at all; see `src/session/store.ts`. Face ID is
    // refused rather than left at its default, because the app never passes
    // `requireAuthentication` and an unused permission string still has to be
    // explained to a store reviewer.
    plugins: [
      // Both bars are asked for as hidden here as well as at run time, and the
      // two are not the same request. `src/system-bars.tsx` hides them once the
      // JavaScript has mounted; these two entries write the flag into the
      // Android theme, which each package's own activity lifecycle listener
      // reads before the engine starts. Without them the phone draws its
      // navigation over the splash and takes it away as the first screen
      // arrives, which is a flash the gardener has no reason to see.
      ['expo-status-bar', { hidden: true }],
      ['expo-navigation-bar', { hidden: true }],
      ['expo-secure-store', { faceIDPermission: false }],
      // No configuration at all, deliberately. The plugin's options are an
      // Android notification icon, a colour and a sound, and the design system
      // publishes none of the three: it draws the notification as the platform
      // draws it and settles only the channel, the words and the importance.
      // The three channels are created by the app at first launch rather than
      // declared here, because the phone and the server read one table for
      // them, `NOTIFICATION_CHANNELS` in `@trellis/domain`, and a second copy
      // in a build config could disagree with it silently.
      'expo-notifications',
      [
        'expo-splash-screen',
        {
          image: `./${BRAND_DIRECTORY}/splash-mark.png`,
          imageWidth: SPLASH_MARK_DP,
          resizeMode: 'contain',
          backgroundColor: color('bg.canvas', 'light'),
          dark: {
            image: `./${BRAND_DIRECTORY}/splash-mark-dark.png`,
            backgroundColor: color('bg.canvas', 'dark'),
          },
        },
      ],
    ],
    // The React Compiler memoises the app for us, so the drawing layer holds no
    // hand-written `useMemo`, `useCallback` or `React.memo` at all.
    //
    // This one flag is the whole switch on SDK 57. Expo passes it to Metro as a
    // transform option, `@expo/metro-config` turns it into the
    // `supportsReactCompiler` Babel caller flag, and `babel-preset-expo` then
    // adds `babel-plugin-react-compiler`, which it already depends on. So there
    // is no `babel.config.js` here and no dependency to add: writing either by
    // hand would be a second place for this to be wrong.
    //
    // The compiler skips `node_modules`, so this covers this app's source and
    // nothing else. It also honours the `use no memo` directive on a function
    // that must not be touched; nothing needs one today.
    experiments: {
      reactCompiler: true,
    },
    extra: {
      eas: { projectId: EAS_PROJECT_ID },
      [PUBLIC_ENV_EXTRA_KEY]: publicEnv,
      // Which commit this bundle was made from, so the Account screen can say
      // it. EAS sets the variable on its own build workers and nowhere else, so
      // a bundle from the development server publishes nothing here and the row
      // states that rather than a figure it made up. See `src/build-identity.ts`.
      //
      // It is also the one field `fingerprint.config.js` takes back out of the
      // EAS fingerprint, and the only one: a value only the worker knows puts a
      // different runtime version on each of the two machines that take one,
      // and EAS errors a build whose two answers disagree. Everything else in
      // this block is hashed, so a field added here is inside the runtime
      // version unless somebody says otherwise there.
      [BUILD_COMMIT_EXTRA_KEY]: resolveBuildCommit(),
    },
  };
};
