// First in the file, and the order is the whole of the mechanism. The visual
// harness's stand-ins ask device storage which state to draw while their own
// module bodies run, and a module body runs when it is imported, so the store
// they read has to be in place before anything else is imported. Off the
// harness flag this module is empty and this line costs nothing; see
// `src/harness-device-storage.ts`.
import './src/harness-device-storage';

import { registerRootComponent } from 'expo';
import type { ComponentType } from 'react';
// Type-only, so both are erased before the bundler sees this file and neither
// puts a `require` above the `try` the way a value import would. They are what
// keeps the deferred loads below typed without an inline `import()` type.
import type * as AppModule from './src/app';
import type * as GoogleAuthModule from './src/google-auth';

import { rootComponent } from './src/boot';

// **The app is loaded on demand, and that is measured rather than stylistic.**
//
// The whole of this file used to run before React existed: `./src/app` and
// `./src/google-auth` were static imports and `configureGoogleSignIn()` was a
// bare call, so every module body under the app evaluated, and any one of them
// throwing killed the launch with no screen and nothing said. That is what
// happened on the captain's handset on 29 August 2026, and it is why an error
// boundary on its own would not have been enough: a boundary needs React, and
// React is not running yet at the point this file does its work.
//
// A `try` around static imports does not close it. ECMAScript hoists every
// `import` above the first statement in the module, and both bundlers this app
// passes through keep that hoisting rather than losing it. Measured on
// 1 September 2026, against a source that wrapped the two imports' own calls in
// a `try`:
//
//   - `expo/internal/babel-preset` with Metro's caller emitted
//     `var _app=_interopRequireDefault(require("./app"));` before the `try`.
//   - Expo resolves Metro's transform options to `experimentalImportSupport:
//     true` and `inlineRequires: false`, so Metro's own `import-export-plugin`
//     runs; fed the same source it emitted `var App = _$_IMPORT_DEFAULT('./app')`
//     before the `try` as well.
//
// So the load has to be a `require`, which is a statement and stays where it is
// written. `apps/app/entry-defers-the-app.test.ts` puts this file through that
// same plugin and fails the day the load moves back above the `try`.
//
// `./src/boot` and everything under it is imported the ordinary way, on purpose:
// it is the thing that has to be standing before the app is loaded, and it
// reaches nothing that talks to the phone. `crash/build.ts` is the one exception
// under it and defers its own read for this same reason.

/**
 * Loads the app and does the one thing that must happen before the first frame.
 *
 * Play Services has to know which OAuth audience to mint an ID token for, and
 * this is the app's one initialisation point.
 *
 * @returns The root component.
 */
function loadTheApp(): ComponentType {
  const app = require('./src/app') as typeof AppModule;
  const googleAuth = require('./src/google-auth') as typeof GoogleAuthModule;
  googleAuth.configureGoogleSignIn();
  return app.default;
}

// Registers the root component under the name both a development build and a
// release build look for. It is the app where the load worked and the screen
// that says what stopped it where it did not, and one of the two is always
// registered: a launch that registers nothing is a splash screen and then
// silence.
registerRootComponent(rootComponent(loadTheApp));
