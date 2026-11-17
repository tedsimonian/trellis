import { registerRootComponent } from 'expo';
import type { ComponentType } from 'react';
// Type-only, so neither puts a `require` above the deferred loads.
import type * as AppModule from './src/app';
import type * as GoogleAuthModule from './src/account/google-auth';

import { rootComponent } from './src/boot';

/**
 * Loads the app with `require` rather than `import`, because a bundler hoists every `import` above
 * the `try` in `rootComponent`, and a module that threw as it loaded would end the launch with no
 * screen at all.
 */
function loadTheApp(): ComponentType {
  const app = require('./src/app') as typeof AppModule;
  const googleAuth = require('./src/account/google-auth') as typeof GoogleAuthModule;
  googleAuth.configureGoogleSignIn();
  return app.default;
}

// Always registers something: the app, or the screen that says what stopped it.
registerRootComponent(rootComponent(loadTheApp));
