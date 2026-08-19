// First in the file, and the order is the whole of the mechanism. The visual
// harness's stand-ins ask device storage which state to draw while their own
// module bodies run, and a module body runs when it is imported, so the store
// they read has to be in place before anything else is imported. Off the
// harness flag this module is empty and this line costs nothing; see
// `src/harness-device-storage.ts`.
import './src/harness-device-storage';

import { registerRootComponent } from 'expo';

import App from './src/app';
import { configureGoogleSignIn } from './src/google-auth';

// Once per app load, before anything can press the button. Play Services has to
// know which OAuth audience to mint an ID token for, and this is the app's one
// initialisation point.
configureGoogleSignIn();

// Registers the root component under the name both a development build and a
// release build look for.
registerRootComponent(App);
