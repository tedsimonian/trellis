import { registerRootComponent } from 'expo';
import type { ComponentType } from 'react';
// Type-only, so neither puts a `require` above the deferred loads.
import type * as AppModule from './src/app';
import type * as GoogleAuthModule from './src/account/google-auth';

import { rootComponent } from './src/boot';

// A `require`, not an `import`, which a bundler hoists above any `try`: decisions/0068.
function loadTheApp(): ComponentType {
  const app = require('./src/app') as typeof AppModule;
  const googleAuth = require('./src/account/google-auth') as typeof GoogleAuthModule;
  googleAuth.configureGoogleSignIn();
  return app.default;
}

// Always registers something: the app, or the screen that says what stopped it.
registerRootComponent(rootComponent(loadTheApp));
