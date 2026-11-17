import { registerRootComponent } from 'expo';
import type { ComponentType } from 'react';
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

registerRootComponent(rootComponent(loadTheApp));
