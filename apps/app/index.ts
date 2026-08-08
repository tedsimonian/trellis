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
